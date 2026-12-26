// npm run test:load — many pretend users looking up posters at once, against a pretend TMDB.
// Everything stays on this computer and no key is needed. Time runs SCALE times faster than real,
// and the figures are given back in real seconds.
import { createServer } from 'node:http'

const SCALE = Number(process.env.LOAD_SCALE) || 20
const SIZES = process.env.LOAD_SIZES?.split(',').map(Number) ?? [10, 50, 100]
const FILMS_PER_USER = 120
const LATENCY = [100, 200] // ms a TMDB answer takes
// https://developer.themoviedb.org/docs/rate-limiting (read December 2026): "somewhere in the 40 requests per second range"
const TMDB_LIMIT = 40
const FUNCTION_LIMIT = 60_000 // ms: maxDuration in vercel.json

/* The app's waits and limits run on the same fast clock: its timers, Date.now and AbortSignal.timeout. */
const realTimeout = globalThis.setTimeout
const realNow = Date.now
const began = realNow()
globalThis.setTimeout = (fn, ms = 0, ...args) => realTimeout(fn, ms / SCALE, ...args)
Date.now = () => began + (realNow() - began) * SCALE
const signalAfter = AbortSignal.timeout.bind(AbortSignal)
AbortSignal.timeout = (ms) => signalAfter(Math.ceil(ms / SCALE))
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)) // ms of the app's time
const realFetch = globalThis.fetch

/* The pretend TMDB takes the place of fetch before any app code is loaded. It never passes a request on. */
const tmdb = { calls: 0, refused: 0, limit: Infinity, recent: [] }
const kindOf = (title) => title.split(' ')[0] // 'Known', 'Obscure' (little-known: three requests) or 'Unlisted' (no match)
const posterOf = (title) => `/${title.replaceAll(' ', '_')}.jpg`
const idOf = (title) => Number(title.split(' ').at(-1)) + 1

async function fakeTmdb(input, { signal } = {}) {
  const url = new URL(input)
  if (url.host !== 'api.themoviedb.org') throw new Error(`Refusing to reach ${url.host}`)
  tmdb.calls += 1
  const now = Date.now()
  tmdb.recent = tmdb.recent.filter((at) => now - at < 1000)
  const limited = tmdb.recent.length >= tmdb.limit
  if (!limited) tmdb.recent.push(now)
  await sleep(LATENCY[0] + Math.random() * (LATENCY[1] - LATENCY[0]))
  signal?.throwIfAborted()
  if (limited) {
    tmdb.refused += 1
    return { ok: false, status: 429, headers: new Headers() } // no Retry-After: the harder case
  }
  if (url.pathname.startsWith('/3/movie/')) { // details and credits; one director for every five films
    const id = Number(url.pathname.split('/').at(-1))
    const director = { job: 'Director', id: 1 + Math.floor(id / 5), name: `Director ${id}`, profile_path: '/face.jpg' }
    // Names and photo names as long as TMDB's usually are, so what is saved has a real size.
    const cast = Array.from({ length: 20 }, (_, order) =>
      ({ id: id * 20 + order, order, name: `Made Up Actor ${order}`, profile_path: '/aB3dE5gH7jK9mN1pQ3sT5vW7yZ9.jpg' }))
    const movie = { runtime: 80 + (id % 90), production_countries: [{ iso_3166_1: 'US' }], credits: { crew: [director], cast } }
    return { ok: true, status: 200, json: async () => movie }
  }
  const title = url.searchParams.get('query')
  const year = Number(url.searchParams.get('primary_release_year')) || 2020
  const found = url.pathname.endsWith('/search/movie') && kindOf(title) !== 'Unlisted'
  const movie = {
    id: idOf(title), title, original_title: title, release_date: `${year}-05-01`, poster_path: posterOf(title),
    genre_ids: [18], original_language: 'en', vote_average: 7, vote_count: kindOf(title) === 'Known' ? 500 : 5,
  }
  return { ok: true, status: 200, json: async () => ({ results: found ? [movie] : [] }) }
}
globalThis.fetch = fakeTmdb
process.env.TMDB_API_KEY = 'pretend-key' // whatever the shell holds, the app code only sees this
console.warn = () => {} // the app warns for every batch with a failure

const { fetchPosters } = await import('../src/data/posters.js')
const { saveFilms, saveDetails } = await import('../src/data/savedFilms.js')
const { fetchDetails } = await import('../src/data/directors.js')
const { filmKey } = await import('../src/data/parseDiary.js')

/* Made-up films: 8% little-known, 3% that TMDB doesn't list. */
const film = (id) => {
  const kind = id % 100 < 3 ? 'Unlisted' : id % 100 < 11 ? 'Obscure' : 'Known'
  return { title: `${kind} Film ${id}`, year: 2020 }
}
/** `shared` is the part of each year taken from the same 200 films; the rest are the user's own. */
function yearOf(user, shared) {
  const common = Math.round(FILMS_PER_USER * shared)
  return Array.from({ length: FILMS_PER_USER }, (_, i) => film(i < common ? (user * 7 + i) % 200 : 1000 + user * FILMS_PER_USER + i))
}

/** A server like Vercel's: each instance has its own copy of api/posters.js, and a request that runs too long is ended. */
async function startServer(instances, run) {
  const posts = []
  for (let i = 0; i < instances; i++) posts.push((await import(`../api/posters.js?run=${run}-${i}`)).POST)
  const counts = { requests: 0, timedOut: 0, failed: 0, partial: 0 }
  const server = createServer(async (request, response) => {
    const chunks = []
    for await (const chunk of request) chunks.push(chunk)
    const post = posts[counts.requests++ % posts.length]
    const gone = new AbortController()
    response.on('close', () => gone.abort())
    let timer
    const late = new Promise((resolve) => {
      timer = setTimeout(() => {
        counts.timedOut += 1
        gone.abort()
        resolve(new Response('{}', { status: 504 }))
      }, FUNCTION_LIMIT)
    })
    const web = new Request('http://localhost/api/posters', { method: request.method, headers: request.headers, body: Buffer.concat(chunks) })
    Object.defineProperty(web, 'signal', { value: gone.signal })
    const answer = await Promise.race([post(web), late])
    clearTimeout(timer)
    if (answer.status !== 200) counts.failed += 1
    if (answer.headers.get('X-Posters-Partial')) counts.partial += 1
    response.writeHead(answer.status, { 'Content-Type': 'application/json' })
    response.end(await answer.text())
  })
  server.keepAliveTimeout = 60_000 // or it closes connections the pretend browsers are about to reuse
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  return { server, counts, url: `http://127.0.0.1:${server.address().port}/api/posters` }
}

/** A connection this computer drops (macOS queues only 128 new ones) is made again: it says nothing about the app. */
async function send(url, options) {
  for (let tries = 1; ; tries++) {
    try {
      return await realFetch(url, options)
    } catch (error) {
      if (tries === 20) throw error
      reconnects += 1
      await sleep(100 + Math.random() * 400)
    }
  }
}

/** One user opens a year, asking the way the browser does, and saves answers the way it does. */
async function openYear(films, url) {
  const storage = new Map()
  const answers = {}
  const asked = new Map()
  const started = performance.now()
  await fetchPosters(films, {
    fetch: (_, options) => {
      for (const { title, year } of JSON.parse(options.body)) asked.set(filmKey(title, year), (asked.get(filmKey(title, year)) ?? 0) + 1)
      return send(url, options)
    },
    onFound: (found) => {
      Object.assign(answers, found)
      globalThis.localStorage = {
        getItem: (key) => storage.get(key) ?? null,
        setItem: (key, value) => storage.set(key, value),
        removeItem: (key) => storage.delete(key),
      }
      saveFilms(found)
    },
  })
  const seconds = ((performance.now() - started) * SCALE) / 1000
  // Then their directors, as the app does once the posters are in.
  const posters = { ...answers }
  const directed = {}
  await fetchDetails(films.map((f) => ({ ...f, rating: null, watchedDate: '' })), posters, {
    fetch: (_, options) => send(url, options),
    onFound: (found) => {
      Object.assign(directed, found)
      saveDetails(found)
    },
  })
  const directorSeconds = ((performance.now() - started) * SCALE) / 1000 - seconds
  const directorless = Object.values(posters).filter((a) => a?.id).length - Object.values(directed).filter(Boolean).length
  const saved = JSON.parse(storage.get('letterboxd-wrapped-films') ?? '{"films":{}}').films
  const listed = films.filter(({ title }) => kindOf(title) !== 'Unlisted')
  const found = listed.filter(({ title, year }) => answers[filmKey(title, year)]?.poster).length
  // A film TMDB has must never be remembered as having no poster.
  const wronglySaved = listed.filter(({ title, year }) => saved[filmKey(title, year)] && !saved[filmKey(title, year)][1]).length
  const again = [...asked].filter(([, times]) => times > 1).map(([key]) => key)
  const recovered = again.filter((key) => answers[key]).length
  return { seconds, directorSeconds, directorless, found, missing: listed.length - found, wronglySaved, again: again.length, recovered }
}

let run = 0
let reconnects = 0
async function measure(label, users, shared, { instances = 1, limit = Infinity } = {}) {
  const { server, counts, url } = await startServer(instances, ++run)
  Object.assign(tmdb, { calls: 0, refused: 0, limit, recent: [] })
  let peakMemory = 0
  reconnects = 0
  const perSecond = []
  let last = 0
  const sampler = setInterval(() => (peakMemory = Math.max(peakMemory, process.memoryUsage().rss)), 50)
  const counter = setInterval(() => { perSecond.push(tmdb.calls - last); last = tmdb.calls }, 1000 / SCALE)
  const started = performance.now()
  const results = await Promise.all(Array.from({ length: users }, (_, user) => openYear(yearOf(user, shared), url)))
  const took = ((performance.now() - started) * SCALE) / 1000
  clearInterval(sampler)
  clearInterval(counter)
  server.closeAllConnections()
  server.close()
  await sleep(5000) // lookups dropped by the last requests end before the next run
  const times = results.map((r) => r.seconds).sort((a, b) => a - b)
  const sum = (name) => results.reduce((total, r) => total + r[name], 0)
  return {
    run: label,
    users,
    found: sum('found'),
    missing: sum('missing'),
    'users short': results.filter((r) => r.missing).length,
    'films asked again': sum('again'),
    'then answered': sum('recovered'),
    'failed requests': `${counts.failed}/${counts.requests}`,
    timeouts: counts.timedOut,
    'partial answers': counts.partial,
    '429s': tmdb.refused,
    'typical s': +times[Math.floor(times.length / 2)].toFixed(1),
    'slowest s': +times.at(-1).toFixed(1),
    'directors slowest +s': +Math.max(...results.map((r) => r.directorSeconds)).toFixed(1),
    'films without directors': sum('directorless'),
    'TMDB/s avg': Math.round(tmdb.calls / took),
    'TMDB/s peak': Math.max(0, ...perSecond),
    'peak MB': Math.round(peakMemory / 1e6),
    'saved as no poster': sum('wronglySaved'),
    reconnects,
  }
}

const rows = []
const add = async (...args) => {
  const row = await measure(...args)
  rows.push(row)
  console.log(`done: ${row.run}, ${row.users} users`)
}
for (const users of SIZES) await add('mostly shared', users, 0.9)
for (const users of SIZES) await add('mostly different', users, 0.1)
await add('429 limit, 1 instance', SIZES.at(-1), 0.1, { limit: TMDB_LIMIT }) // one instance stays under the limit, so once is enough
for (const users of SIZES) await add('429 limit, 4 instances', users, 0.1, { limit: TMDB_LIMIT, instances: 4 })
console.log(`\n${FILMS_PER_USER} films each, TMDB answers in ${LATENCY.join('-')} ms, function limit ${FUNCTION_LIMIT / 1000} s, 429 above ${TMDB_LIMIT}/s where marked.`)
console.table(rows)
const broken = rows.some((row) => row['saved as no poster'])
if (broken) console.error('FAIL: a failed lookup was saved as "no poster".')
process.exit(broken ? 1 : 0)
