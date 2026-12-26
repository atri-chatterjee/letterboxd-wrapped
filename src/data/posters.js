import { pickCinema } from '../stats/cinema.js'
import { getTakes, pickHotTake } from '../stats/hotTake.js'
import { releasedIn, TOP_FILM_COUNT } from '../stats/getStats.js'
import { getCards } from '../story/cards.js'
import { filmKey } from './parseDiary.js'
import { reviewOfTop } from './reviews.js'

// The films each card names. These are looked up first.
const CARD_FILMS = {
  'top-films': (stats) => stats.topReleases,
  rewatches: (stats) => [stats.rewatches.mostRewatched],
  'year-reviews': (stats) => [stats.reviews.shortest, stats.reviews.longest],
  oldest: (stats) => [stats.oldestFilm],
  'first-last': (stats) => [stats.firstFilm, stats.lastFilm],
  // A year with no releases shows its best films of any year there.
  summary: (stats) => (stats.topReleases.length ? stats.topReleases : stats.rankedFilms.slice(0, TOP_FILM_COUNT)),
}

const BATCH = 5 // small, because a batch is only answered when its slowest film is
const BATCHES_AT_ONCE = 4 // the server has its own limit on requests to TMDB
const MAX_FAILURES = 3 // in a row, before the rest isn't tried
const RETRY_PAUSE_MS = 1000 // long enough for most restarts of the dev server
const RETRY_PAUSES = [1, 3, 9] // the wait before each further try, in pauses, give or take a third
const LIMITED_PAUSES = 60 // after a 429: the live site counts requests by the minute
const MAX_RETRY_REQUESTS = 40 // in all further tries. The live site allows 300 a minute from one address, shared by all on it.

const keyOf = ({ title, year }) => filmKey(title, year)

const byKey = (films) => new Map(films.map(({ title, year }) => [keyOf({ title, year }), { title, year }]))

/** The best ones dated a year off: TMDB may say they came out in this one, which puts them in the top 10. */
export const nearbyFilms = (stats) =>
  stats.rankedFilms.filter((film) => Math.abs(film.year - stats.year) === 1).slice(0, TOP_FILM_COUNT)

/**
 * Every film of the year, once each, as { title, year } and nothing else: first the
 * ones cards name, then the rest in the order they were watched.
 */
export function getPosterFilms(stats) {
  const named = getCards(stats).flatMap(({ id }) => CARD_FILMS[id]?.(stats) ?? []).filter(Boolean)
  return [...byKey([...named, ...nearbyFilms(stats), ...stats.credits]).values()]
}

/** One { poster, genres } per film, or null where the lookup failed. A status instead of a list if the whole batch failed. */
async function askServer(films, { signal, fetch }) {
  try {
    const response = await fetch('/api/posters', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(films),
      signal,
    })
    return response.ok ? await response.json() : response.status
  } catch {
    return null
  }
}

/**
 * Looks films up in small batches, a few side by side, calling onFound({ filmKey: { poster, genres } })
 * after each one, and onFail() when a whole batch comes to nothing. Films without an answer, as when the server ran out of time, are asked for again after
 * growing pauses; those still unanswered at the end are reported as null. Once `signal` aborts, nothing
 * more is sent or reported. Never rejects.
 */
export async function fetchPosters(films, { onFound, signal, fetch = globalThis.fetch, pause = RETRY_PAUSE_MS, size = BATCH, key = keyOf, onFail }) {
  let limited = false // the live site has said to slow down
  /** Sends at most `requests` batches, reports what they find and returns { missing, sent }. */
  const lookUp = async (wanted, requests) => {
    const missing = new Set(wanted)
    let next = 0
    let sent = 0
    let failures = 0
    const work = async () => {
      while (next < wanted.length && sent < requests && failures < MAX_FAILURES && !signal?.aborted) {
        const batch = wanted.slice(next, (next += size))
        sent += 1
        const found = await askServer(batch, { signal, fetch })
        if (signal?.aborted) return
        limited ||= found === 429
        const answers = Array.isArray(found) ? found : null
        failures = answers ? 0 : failures + 1
        if (!answers) onFail?.() // nothing came of it, for now
        const answered = batch.flatMap((film, i) => (answers?.[i] ? [[film, answers[i]]] : []))
        for (const [film] of answered) missing.delete(film)
        if (answered.length) onFound(Object.fromEntries(answered.map(([film, details]) => [key(film), details])))
      }
    }
    await Promise.all(Array.from({ length: BATCHES_AT_ONCE }, work))
    return { missing: [...missing], sent }
  }

  let { missing } = await lookUp(films, Infinity)
  let requests = MAX_RETRY_REQUESTS
  for (const pauses of RETRY_PAUSES) {
    if (!missing.length || !requests || signal?.aborted) break
    const wait = limited ? LIMITED_PAUSES : pauses
    limited = false
    await new Promise((resolve) => setTimeout(resolve, pause * wait * (0.67 + Math.random() * 0.66)))
    if (signal?.aborted) return
    const again = await lookUp(missing, requests)
    missing = again.missing
    requests -= again.sent
  }
  if (missing.length && !signal?.aborted) onFound(Object.fromEntries(missing.map((film) => [key(film), null])))
}

/** The entries that aren't known to be TV shows. An unanswered or failed lookup keeps its film. */
export const withoutShows = (entries, posters) => entries.filter((entry) => !posters[entry.filmKey]?.isShow)

/** The films still to be looked up: never answered, or their lookup failed. */
export const withoutAnswer = (films, posters) => films.filter((film) => !posters[keyOf(film)])

/** The known answers for these films, by filmKey. */
export const answersFor = (films, posters) =>
  Object.fromEntries(films.map((film) => [keyOf(film), posters[keyOf(film)]]).filter(([, answer]) => answer))

/**
 * The best of these films, given in ranked order. If a lookup failed, its film stays. Films known to have no poster make way for the
 * next best, unless that leaves too few for the card. Then all stay, and none has a
 * poster: the card shows them as text. A poster still being looked up is undefined.
 */
function pickBest(ranked, posters) {
  const films = ranked.map((film) => ({ ...film, details: posters[keyOf(film)] }))
  const kept = films.filter(({ details }) => !details || details.poster)
  if (kept.length < Math.min(3, films.length)) return films.slice(0, TOP_FILM_COUNT).map(({ details, ...film }) => ({ ...film, poster: null }))
  return kept.slice(0, TOP_FILM_COUNT).map(({ details, ...film }) => ({ ...film, poster: details && details.poster }))
}

/** The top 10 and the best films of any year, out of these ranked ones, with the number 1 film's review. */
function topFilms(stats, ranked, posters) {
  const topReleases = pickBest(ranked.filter((film) => releasedIn(film, stats.year)), posters)
  return {
    topReleases,
    bestFilms: pickBest(ranked, posters), // from any release year
    // The number 1 film can change when one without a poster, or a special, makes way.
    reviews: { ...stats.reviews, ofTopFilm: reviewOfTop(stats.reviews.byFilm, topReleases) },
  }
}

/**
 * Pure: leaves comedy and TV specials out of the top 10 and the best films, so the next films move up.
 * They still count everywhere else. A film's details say `special`, in its answer or as `found` since;
 * one without them counts as a film.
 */
export function withoutSpecials(stats, posters, found = {}) {
  const isFilm = (film) => !posters[keyOf(film)]?.special && !found[keyOf(film)]?.special
  const films = stats.rankedFilms.filter(isFilm)
  return films.length === stats.rankedFilms.length ? stats : { ...stats, ...topFilms(stats, films, posters) }
}

/**
 * Pure: copies stats, giving each film a card shows a `poster`: an image URL or null.
 * Adds `posterWall`, every film of the year in the order they were watched. There, a
 * poster that is still being looked up is undefined. Also adds the hottest take and the
 * ratings it is picked from; `ratedPending` says whether more may follow.
 */
export function withPosters(stats, posters) {
  const add = (film) => film && { ...film, poster: posters[keyOf(film)]?.poster ?? null }
  const addOrPending = (film) => film && { ...add(film), poster: posters[keyOf(film)] && posters[keyOf(film)].poster }
  return {
    ...stats,
    ...topFilms(stats, stats.rankedFilms, posters),
    posterWall: [...byKey(stats.credits)].map(([key, film]) =>
      ({ ...film, poster: posters[key] && posters[key].poster, ...(posters[key]?.isShow && { isShow: true }) })),
    hotTake: pickHotTake(stats.rankedFilms, posters), // ratedPending says whether it may still be found
    takes: getTakes(stats.rankedFilms, posters),
    ratedPending: stats.rankedFilms.some((film) => posters[keyOf(film)] === undefined),
    cinema: pickCinema(stats.credits, posters),
    cinemaPending: stats.credits.some((film) => posters[keyOf(film)] === undefined),
    rewatches: {
      ...stats.rewatches,
      films: stats.rewatches.films.map(addOrPending),
      mostRewatched: addOrPending(stats.rewatches.mostRewatched),
    },
    longestStreak: {
      ...stats.longestStreak,
      days: stats.longestStreak.days.map((day) => ({ ...day, films: day.films.map(add) })),
    },
    oldestFilm: add(stats.oldestFilm),
    firstFilm: add(stats.firstFilm),
    lastFilm: add(stats.lastFilm),
  }
}
