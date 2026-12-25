import { createFilmFinder } from './tmdb.js'

export const POSTERS_PATH = '/api/posters'
const MAX_FILMS = 20
const MAX_BODY = 20_000
const MAX_ID = 1_000_000_000 // far above TMDB's ids, which are in the millions
const WORK_MS = 50_000 // then what is found is answered, ahead of Vercel's limit of 60 s (vercel.json)

/** { id }, TMDB's, asks for a film's directors, cast, running time and countries. */
const isId = (film) => film?.title === undefined && Number.isSafeInteger(film?.id) && film.id > 0 && film.id <= MAX_ID

const isFilm = (film) =>
  typeof film?.title === 'string' &&
  film.title.length > 0 &&
  film.title.length <= 300 &&
  (film.year === null || Number.isInteger(film.year))

async function readFilms(body) {
  const chunks = []
  let size = 0
  for await (const chunk of body) {
    size += chunk.length
    if (size > MAX_BODY) return null
    chunks.push(chunk)
  }
  try {
    const films = JSON.parse(Buffer.concat(chunks).toString())
    return Array.isArray(films) && films.length <= MAX_FILMS && films.every((film) => isId(film) || isFilm(film)) ? films : null
  } catch {
    return null
  }
}

/**
 * Answers POST [{ title, year }] per film with { poster, genres }, plus isShow for a TV show and the film's TMDB id,
 * or null if its lookup failed. An item { id } is answered with { directors, runtime, cast, countries }, plus special and country.
 * If every lookup failed the status is 502, so the app knows not to send the rest. After `workMs` the answer is
 * sent as it stands, marked `partial`, with null for each film still being looked up. Resolves to
 * { status, body, partial }, or to null once `signal` aborts because the page has gone: its lookups are dropped.
 */
async function answerPosters({ method, type, body, signal }, { findFilm, warn, workMs = WORK_MS }) {
  if (method !== 'POST') return { status: 405, body: { error: 'Use POST.' } }
  // Browsers won't let another website send JSON here without permission.
  if (!type?.startsWith('application/json')) return { status: 415, body: { error: 'Send JSON.' } }
  const films = await readFilms(body ?? []).catch(() => null)
  if (signal.aborted) return null
  if (!films) return { status: 400, body: { error: 'Send a list of films.' } }

  const late = AbortSignal.timeout(workMs)
  const stop = AbortSignal.any([signal, late])
  const stopped = new Promise((_, reject) => stop.addEventListener('abort', () => reject(stop.reason), { once: true }))
  stopped.catch(() => {})
  // Another page may still want a lookup this one gives up on, so each is raced against the clock.
  const results = await Promise.allSettled(films.map((film) => Promise.race([
    isId(film) ? findFilm.details(film.id, stop) : findFilm({ title: film.title, year: film.year }, stop),
    stopped,
  ])))
  if (signal.aborted) return null
  const failed = results.filter((result) => result.status === 'rejected')
  const found = results.map((result) => (result.status === 'fulfilled' ? result.value : null))
  if (failed.length && late.aborted) {
    warn(`Posters: ran out of time with ${failed.length} of ${films.length} lookups unanswered.`)
    return { status: 200, body: found, partial: true }
  }
  if (failed.length) {
    // Only a count and a status: titles and the request URL, which holds the key, stay out of the log.
    const status = failed.map(({ reason }) => /^TMDB answered \d+$/.exec(reason?.message)?.[0]).find(Boolean)
    warn(`Posters: ${failed.length} of ${films.length} lookups failed. ${status ?? "TMDB couldn't be reached"}.`)
  }
  if (failed.length && failed.length === films.length) return { status: 502, body: { error: "TMDB didn't answer." } }
  return { status: 200, body: found }
}

const PARTIAL = 'X-Posters-Partial'

/** For the dev server: Node's (request, response). */
export function createPostersHandler(options) {
  return async (request, response) => {
    const gone = new AbortController()
    response.on('close', () => gone.abort())
    const { method, headers } = request
    const answer = await answerPosters({ method, type: headers['content-type'], body: request, signal: gone.signal }, options)
    if (!answer) return
    response.statusCode = answer.status
    response.setHeader('Content-Type', 'application/json')
    if (answer.partial) response.setHeader(PARTIAL, '1')
    response.end(JSON.stringify(answer.body))
  }
}

/** For Vercel: a web Request in, a web Response out. */
export function createPostersEndpoint(options) {
  return async ({ method, headers, body, signal }) => {
    const answer = await answerPosters({ method, type: headers.get('content-type'), body, signal }, options)
    if (!answer) return new Response(null, { status: 499 }) // nobody is left to read it
    return Response.json(answer.body, { status: answer.status, headers: answer.partial ? { [PARTIAL]: '1' } : {} })
  }
}

/**
 * Looks up posters inside the dev server, so the TMDB key never reaches the browser.
 * The app only learns whether posters are available. A build has them only on Vercel (`hosted`, set by
 * the build command in vercel.json), where api/posters.js answers. Any other build has no server.
 */
export function postersPlugin({ apiKey, hosted = false }) {
  return {
    name: 'posters',
    config: (_, { command }) => ({
      define: { 'import.meta.env.HAS_POSTERS': JSON.stringify(Boolean(apiKey) && (command === 'serve' || hosted)) },
    }),
    configureServer(server) {
      if (!apiKey) return
      const handler = createPostersHandler({
        findFilm: createFilmFinder({ apiKey }),
        warn: (message) => server.config.logger.warn(message),
      })
      server.middlewares.use(POSTERS_PATH, handler)
    },
  }
}
