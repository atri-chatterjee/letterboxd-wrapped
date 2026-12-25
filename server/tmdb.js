import { filmKey } from '../src/data/parseDiary.js'
import { genreNames } from './genres.js'
import { isSpecial } from './specials.js'
import { countryOf } from './country.js'

const API_URL = 'https://api.themoviedb.org/3'
const IMAGE_URL = 'https://image.tmdb.org/t/p/w342'
const PHOTO_URL = 'https://image.tmdb.org/t/p/h632' // a person's photo, on the same host
const PER_SECOND = 35 // requests to TMDB from one server. Its limit is "somewhere in the 40 requests per second range".
const MAX_OPEN = 20 // of them at the same time
const BURST = 3 // turns that may be made up at once after a late timer
const ATTEMPTS = 5 // for a request TMDB answers with 429
const BACKOFF_MS = 500 // the first wait when it names none; each one after is twice as long
const LONGEST_BACKOFF_MS = 8000
const TIMEOUT_MS = 8000
const MAIN_CAST = 5 // people kept from the top of a film's cast
const MOST_COUNTRIES = 10
// Answers kept in memory. A film is one, its details another: room for some 25 people with 1,000 films each.
const MAX_SAVED = 50_000
const KNOWN_VOTES = 50 // a film with a poster and this many votes is taken without looking further
const FAMOUS_VOTES = 100 // what a namesake needs to beat one with the right year, or a show one with its name
const FAMOUS_TIMES = 10 // and this many times the other's votes

/**
 * Starts tasks at most `perSecond` a second and `maxOpen` at once. The rest wait, and the owners waiting
 * take turns, so one page's films don't all go ahead of another's. A task whose `signal` aborts while it
 * waits gives up its place. A `low` task starts only when no other is waiting.
 */
function createLimiter({ perSecond, maxOpen }) {
  const gap = 1000 / perSecond
  const first = new Map() // the waiting starts of each owner, in the order the owners get a turn
  const later = new Map() // the same for `low` tasks
  let open = 0
  let due = 0 // when the next one may start
  let timer = null

  function pump() {
    while (timer === null && open < maxOpen && (first.size || later.size)) {
      const wait = due - Date.now()
      if (wait > 0) {
        timer = setTimeout(() => { timer = null; pump() }, wait)
        return
      }
      const queues = first.size ? first : later
      const [owner, queue] = queues.entries().next().value
      queues.delete(owner)
      const start = queue.shift()
      if (queue.length) queues.set(owner, queue) // to the back of the line
      open += 1
      due = Math.max(due, Date.now() - gap * BURST) + gap
      start()
    }
  }

  async function run(task, owner, signal, low = false) {
    signal.throwIfAborted()
    const queues = low ? later : first
    await new Promise((resolve, reject) => {
      const start = () => { signal.removeEventListener('abort', leave); resolve() }
      const leave = () => {
        const queue = queues.get(owner)
        queue.splice(queue.indexOf(start), 1)
        if (!queue.length) queues.delete(owner)
        reject(signal.reason)
      }
      signal.addEventListener('abort', leave, { once: true })
      if (!queues.has(owner)) queues.set(owner, [])
      queues.get(owner).push(start)
      pump()
    })
    try {
      return await task()
    } finally {
      open -= 1
      pump()
    }
  }

  /** Starts nothing for `ms`: TMDB has said this server asks too often. */
  run.hold = (ms) => {
    due = Math.max(due, Date.now() + ms)
    clearTimeout(timer)
    timer = null
    pump()
  }
  return run
}

/**
 * How long to wait after a 429: what TMDB says, or longer each time. The random part keeps servers that
 * were refused together from coming back together.
 */
function waitFor(response, attempt) {
  const after = Number.parseFloat(response.headers?.get('retry-after'))
  if (after >= 0) return after * 1000 + Math.random() * BACKOFF_MS
  return Math.min(BACKOFF_MS * 2 ** (attempt - 1), LONGEST_BACKOFF_MS) * (0.5 + Math.random())
}

/** "WALL·E" and "Wall-E" compare as equal. */
const plain = (text) =>
  (text ?? '').normalize('NFKD').toLowerCase().replaceAll('&', 'and').replace(/[^\p{L}\p{N}]/gu, '')

const yearOf = (date) => Number(date?.slice(0, 4)) || null

/** The result closest to `year`, at most one off, as { item, off }, or undefined. The first one wins a tie. */
function closest(results, year, dateOf) {
  return results
    .map((item) => ({ item, off: Math.abs(yearOf(dateOf(item)) - year) }))
    .filter(({ off }) => off <= 1)
    .sort((a, b) => a.off - b.off)[0]
}

const votes = (item) => item?.vote_count ?? 0
const farBetterKnown = (a, b) => votes(a) >= FAMOUS_VOTES && votes(a) >= FAMOUS_TIMES * votes(b)
/** Sorts one with a poster first, then the one with more votes. */
const better = (a, b) => Boolean(b.poster_path) - Boolean(a.poster_path) || votes(b) - votes(a)

/** Only a plain file name, so no image can come from anywhere else. */
const imageUrl = (base, path) => (/^\/[\w-]+\.\w+$/.test(path ?? '') ? base + path : null)
const posterUrl = (movie) => imageUrl(IMAGE_URL, movie?.poster_path)

/** What the app needs from a search result. Without one there is no poster, there are no genres, and the rest is null. */
const pickDetails = (movie) => ({
  ...(movie?.id && { id: movie.id }), // for its directors
  poster: posterUrl(movie),
  genres: genreNames(movie?.genre_ids),
  language: movie?.original_language ?? null,
  average: movie?.vote_average ?? null, // out of 10
  votes: movie?.vote_count ?? null,
})

const TV_SHOW = { poster: null, genres: [], isShow: true }

/**
 * Details of a film with this very title, at most a year off. Its release year is added as `released`
 * when TMDB's differs from the diary's, so the film counts as out in either.
 */
function matched(movie, year) {
  const released = yearOf(movie.release_date)
  return { ...pickDetails(movie), ...(released && released !== year && { released }) }
}

/**
 * Returns findFilm({ title, year }, signal), which resolves to { poster, genres, language, average, votes }, plus `isShow: true` for a TV show,
 * or `released` for a film TMDB dates to another year.
 * `poster` is an image URL, or null when TMDB has no poster or no match. It rejects if TMDB can't be reached. Results are kept
 * in memory only, because a saved cache would reveal what is in the diary. Once every `signal` that asked for a film
 * has aborted, its lookup is dropped, so it doesn't hold up the others. A matched film's `id` is TMDB's.
 *
 * Past `maxSaved` answers the oldest are dropped. A lookup still running never is.
 *
 * findFilm.details(id, signal) resolves to { directors, runtime, cast, countries } for that id, in one request,
 * plus `special: true` for a comedy or TV special (see specials.js) and `country`, the one code it counts for on the
 * countries slide (see country.js).
 * `directors` and `cast` are [{ id, name, photo }], photo being an image URL or null; `cast` is the first five,
 * in TMDB's billing order. `runtime` is in minutes, or null. `countries` are two-letter codes of where it was
 * made. These requests wait while any film is waiting to be searched.
 */
export function createFilmFinder({ apiKey, fetch = globalThis.fetch, perSecond = PER_SECOND, maxOpen = MAX_OPEN, maxSaved = MAX_SAVED }) {
  const limit = createLimiter({ perSecond, maxOpen })
  const cache = new Map() // { result, needed: how many still want it, cancel } by filmKey

  async function get(path, params, { cancelled, owner, low }) {
    const query = new URLSearchParams({ ...params, api_key: apiKey })
    for (let attempt = 1; ; attempt += 1) {
      const response = await limit(async () => {
        const answer = await fetch(`${API_URL}/${path}?${query}`, {
          signal: AbortSignal.any([cancelled, AbortSignal.timeout(TIMEOUT_MS)]),
        })
        return answer.ok ? { ok: true, body: await answer.json() } : answer
      }, owner, cancelled, low)
      if (response.ok) return response.body
      if (response.status !== 429 || attempt === ATTEMPTS) throw new Error(`TMDB answered ${response.status}`)
      limit.hold(waitFor(response, attempt)) // every request from this server waits, this one with them
    }
  }
  const search = async (kind, params, turn) => (await get(`search/${kind}`, params, turn)).results ?? []

  /**
   * For a title like "Series: Episode", which Letterboxd lists as a film and TMDB only as part of a show:
   * the episode's season poster, as details, or null if the show has no episode of that name around `year`.
   */
  async function findEpisode({ title, year }, turn) {
    const [, series, episode] = /^(.+?):\s+(.+)$/.exec(title) ?? []
    if (!plain(series) || !plain(episode)) return null
    const near = (date) => Math.abs(yearOf(date) - year) <= 1
    const shows = await search('tv', { query: series }, turn)
    const show = shows.filter((item) => [item.name, item.original_name].some((name) => plain(name) === plain(series))).sort(better)[0]
    if (!show) return null
    const { seasons = [] } = await get(`tv/${show.id}`, {}, turn)
    // A season can run into the next year, so one that began up to two years before still counts.
    for (const season of seasons.filter(({ air_date: date }) => yearOf(date) >= year - 2 && yearOf(date) <= year + 1)) {
      const { episodes = [] } = await get(`tv/${show.id}/season/${season.season_number}`, {}, turn)
      if (episodes.some((item) => plain(item.name) === plain(episode) && near(item.air_date))) {
        const poster = posterUrl(season) ?? posterUrl(show)
        // The show's votes aren't this episode's, so it has no rating of its own.
        return { ...pickDetails(null), poster, genres: genreNames(show.genre_ids), language: show.original_language ?? null }
      }
    }
    return null
  }

  async function lookUp({ title, year }, turn) {
    const isSame = (...names) => names.some((name) => plain(name) === plain(title))
    const sameMovie = (movie) => isSame(movie.title, movie.original_title)
    if (year === null) return pickDetails((await search('movie', { query: title }, turn)).find(sameMovie))

    const inYear = await search('movie', { query: title, primary_release_year: year }, turn)
    const exact = inYear.filter(sameMovie).sort(better)[0]
    if (exact?.poster_path && votes(exact) >= KNOWN_VOTES) return matched(exact, year)

    // Letterboxd lists some TV shows as films. Years can also differ by one between the two sites; beyond that it's a guess.
    const [movies, shows] = await Promise.all([
      search('movie', { query: title }, turn),
      search('tv', { query: title }, turn),
    ])
    const off = (movie) => Math.abs(yearOf(movie.release_date) - year)
    const near = movies.filter((movie) => sameMovie(movie) && off(movie) <= 1).sort(better)
    // An obscure film with the right year can give way to a famous namesake a year off.
    const famous = near.find((movie) => off(movie) === 1 && farBetterKnown(movie, exact))
    const movie = exact ? famous ?? exact : near.find((item) => off(item) === 0) ?? near[0]
    const sameShow = (item) => plain(title) !== '' && isSame(item.name, item.original_name)
    const show = closest(shows.filter(sameShow), year, (item) => item.first_air_date)
    // The closer year decides, unless the show is far better known. A tie otherwise stays a film.
    if (show && (!movie || show.off < off(movie) || farBetterKnown(show.item, movie))) return TV_SHOW
    if (movie) return matched(movie, year)
    // TMDB also searches other titles, so "Ringu" finds "Ring".
    return (await findEpisode({ title, year }, turn)) ?? pickDetails(inYear[0])
  }

  /** Each person once, as { id, name, photo }. */
  const people = (list) => [...new Map(list.filter((person) => Number.isInteger(person.id) && person.name).map((person) =>
    [person.id, { id: person.id, name: person.name, photo: imageUrl(PHOTO_URL, person.profile_path) }])).values()]

  async function lookUpDetails(id, turn) {
    // One request: the film, with its credits, keywords and release dates added to the answer.
    const movie = await get(`movie/${id}`, { append_to_response: 'credits,keywords,release_dates' }, { ...turn, low: true })
    const { crew = [], cast = [] } = movie.credits ?? {}
    const countries = (movie.production_countries ?? []).map((country) => country.iso_3166_1)
    const country = countryOf(movie)
    return {
      directors: people(crew.filter((person) => person.job === 'Director')),
      runtime: Number.isInteger(movie.runtime) && movie.runtime > 0 ? movie.runtime : null, // TMDB says 0 for unknown
      cast: people(cast.toSorted((a, b) => a.order - b.order)).slice(0, MAIN_CAST),
      countries: countries.filter((code) => /^[A-Z]{2}$/.test(code)).slice(0, MOST_COUNTRIES),
      ...(isSpecial(movie) && { special: true }),
      ...(country && { country }),
    }
  }

  /** Drops the oldest finished lookups until `maxSaved` are left, or only running ones are over it. */
  function trim() {
    for (const [key, { finished }] of cache) {
      if (cache.size <= maxSaved) return
      if (finished) cache.delete(key)
    }
  }

  function begin(key, start, owner) {
    const controller = new AbortController()
    const turn = { cancelled: controller.signal, owner: owner ?? controller } // the page that asked first
    const lookup = { needed: 0, finished: false, result: start(turn) }
    const forget = () => cache.get(key) === lookup && cache.delete(key)
    lookup.cancel = () => {
      if (lookup.finished) return
      forget() // so a new request starts over
      controller.abort()
    }
    lookup.result.then(() => { lookup.finished = true; trim() }, forget) // a failure can be tried again
    cache.set(key, lookup)
    return lookup
  }

  /** The lookup under `key`, shared by all who ask while it runs or once it has succeeded. */
  function shared(key, start, signal) {
    const lookup = cache.get(key) ?? begin(key, start, signal)
    lookup.needed += 1
    signal?.addEventListener('abort', () => {
      lookup.needed -= 1
      if (lookup.needed === 0) lookup.cancel()
    }, { once: true })
    return lookup.result
  }

  const findFilm = (film, signal) => shared(filmKey(film.title, film.year), (turn) => lookUp(film, turn), signal)
  // A film's key always has a "|", so these can't meet one.
  findFilm.details = (id, signal) => shared(`details of ${id}`, (turn) => lookUpDetails(id, turn), signal)
  return findFilm
}
