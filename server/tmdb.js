import { filmKey } from '../src/data/parseDiary.js'
import { genreNames } from './genres.js'

const SEARCH_URL = 'https://api.themoviedb.org/3/search'
const IMAGE_URL = 'https://image.tmdb.org/t/p/w342'
const MAX_REQUESTS = 4 // to TMDB at the same time
const TIMEOUT_MS = 8000

/** Lets at most `max` tasks run at once; the rest wait their turn. */
function createLimiter(max) {
  let running = 0
  const waiting = []
  return async (task) => {
    if (running >= max) await new Promise((resolve) => waiting.push(resolve))
    else running += 1
    try {
      return await task()
    } finally {
      const next = waiting.shift()
      if (next) next() // hands its place straight to the next task
      else running -= 1
    }
  }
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

function posterUrl(movie) {
  return /^\/[\w-]+\.\w+$/.test(movie?.poster_path ?? '') ? IMAGE_URL + movie.poster_path : null
}

/** What the app needs from a search result. Without one there is no poster, there are no genres, and the rest is null. */
const pickDetails = (movie) => ({
  poster: posterUrl(movie),
  genres: genreNames(movie?.genre_ids),
  language: movie?.original_language ?? null,
  average: movie?.vote_average ?? null, // out of 10
  votes: movie?.vote_count ?? null,
})

const TV_SHOW = { poster: null, genres: [], isShow: true }

/**
 * Returns findFilm({ title, year }, signal), which resolves to { poster, genres, language, average, votes }, plus `isShow: true` for a TV show.
 * `poster` is an image URL, or null when TMDB has no poster or no match. It rejects if TMDB can't be reached. Results are kept
 * in memory only, because a saved cache would reveal what is in the diary. Once every `signal` that asked for a film
 * has aborted, its lookup is dropped, so it doesn't hold up the others.
 */
export function createFilmFinder({ apiKey, fetch = globalThis.fetch }) {
  const limit = createLimiter(MAX_REQUESTS)
  const cache = new Map() // { result, needed: how many still want it, cancel } by filmKey

  const search = (kind, params, cancelled) =>
    limit(async () => {
      cancelled.throwIfAborted() // it may have waited a while for its turn
      const query = new URLSearchParams({ ...params, api_key: apiKey })
      const response = await fetch(`${SEARCH_URL}/${kind}?${query}`, {
        signal: AbortSignal.any([cancelled, AbortSignal.timeout(TIMEOUT_MS)]),
      })
      if (!response.ok) throw new Error(`TMDB answered ${response.status}`)
      return (await response.json()).results ?? []
    })

  async function lookUp({ title, year }, cancelled) {
    const isSame = (...names) => names.some((name) => plain(name) === plain(title))
    const sameMovie = (movie) => isSame(movie.title, movie.original_title)
    if (year === null) return pickDetails((await search('movie', { query: title }, cancelled)).find(sameMovie))

    const inYear = await search('movie', { query: title, primary_release_year: year }, cancelled)
    const exact = inYear.find(sameMovie)
    if (exact) return pickDetails(exact)

    // Letterboxd lists some TV shows as films. Years can also differ by one between the two sites; beyond that it's a guess.
    const [movies, shows] = await Promise.all([
      search('movie', { query: title }, cancelled),
      search('tv', { query: title }, cancelled),
    ])
    const movie = closest(movies.filter(sameMovie), year, (item) => item.release_date)
    const sameShow = (item) => plain(title) !== '' && isSame(item.name, item.original_name)
    const show = closest(shows.filter(sameShow), year, (item) => item.first_air_date)
    // The closer year decides. A tie stays a film.
    if (show && !(movie && movie.off <= show.off)) return TV_SHOW
    // TMDB also searches other titles, so "Ringu" finds "Ring".
    return pickDetails(inYear[0] ?? movie?.item)
  }

  function begin(key, film) {
    const controller = new AbortController()
    const lookup = { needed: 0, finished: false, result: lookUp(film, controller.signal) }
    const forget = () => cache.get(key) === lookup && cache.delete(key)
    lookup.cancel = () => {
      if (lookup.finished) return
      forget() // so a new request starts over
      controller.abort()
    }
    lookup.result.then(() => { lookup.finished = true }, forget) // a failure can be tried again
    cache.set(key, lookup)
    return lookup
  }

  return function findFilm(film, signal) {
    const key = filmKey(film.title, film.year)
    const lookup = cache.get(key) ?? begin(key, film)
    lookup.needed += 1
    signal?.addEventListener('abort', () => {
      lookup.needed -= 1
      if (lookup.needed === 0) lookup.cancel()
    }, { once: true })
    return lookup.result
  }
}
