import { createFilmFinder } from './tmdb.js'

export const POSTERS_PATH = '/api/posters'
const MAX_FILMS = 20
const MAX_BODY = 20_000

const isFilm = (film) =>
  typeof film?.title === 'string' &&
  film.title.length > 0 &&
  film.title.length <= 300 &&
  (film.year === null || Number.isInteger(film.year))

async function readFilms(request) {
  const chunks = []
  let size = 0
  for await (const chunk of request) {
    size += chunk.length
    if (size > MAX_BODY) return null
    chunks.push(chunk)
  }
  try {
    const films = JSON.parse(Buffer.concat(chunks).toString())
    return Array.isArray(films) && films.length <= MAX_FILMS && films.every(isFilm) ? films : null
  } catch {
    return null
  }
}

/**
 * Handles POST [{ title, year }] and answers per film with { poster, genres }, plus isShow for a TV show, or null if its lookup failed.
 * If every lookup failed it answers 502, so the app knows not to send the rest. If the page goes away, its lookups are dropped.
 */
export function createPostersHandler({ findFilm, warn }) {
  return async (request, response) => {
    const send = (status, body) => {
      response.statusCode = status
      response.setHeader('Content-Type', 'application/json')
      response.end(JSON.stringify(body))
    }
    if (request.method !== 'POST') return send(405, { error: 'Use POST.' })
    // Browsers won't let another website send JSON here without permission.
    if (!request.headers['content-type']?.startsWith('application/json')) return send(415, { error: 'Send JSON.' })
    const gone = new AbortController()
    response.on('close', () => gone.abort())
    const films = await readFilms(request).catch(() => null)
    if (gone.signal.aborted) return
    if (!films) return send(400, { error: 'Send a list of films.' })

    const results = await Promise.allSettled(films.map(({ title, year }) => findFilm({ title, year }, gone.signal)))
    if (gone.signal.aborted) return
    const failed = results.filter((result) => result.status === 'rejected')
    if (failed.length) {
      // Only a count and a status: titles and the request URL, which holds the key, stay out of the log.
      const status = failed.map(({ reason }) => /^TMDB answered \d+$/.exec(reason?.message)?.[0]).find(Boolean)
      warn(`Posters: ${failed.length} of ${films.length} lookups failed. ${status ?? "TMDB couldn't be reached"}.`)
    }
    if (failed.length && failed.length === films.length) return send(502, { error: "TMDB didn't answer." })
    send(200, results.map((result) => (result.status === 'fulfilled' ? result.value : null)))
  }
}

/**
 * Looks up posters inside the dev server, so the TMDB key never reaches the browser.
 * The app only learns whether posters are available. Builds have no server: always false.
 */
export function postersPlugin({ apiKey }) {
  return {
    name: 'posters',
    config: (_, { command }) => ({
      define: { 'import.meta.env.HAS_POSTERS': JSON.stringify(command === 'serve' && Boolean(apiKey)) },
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
