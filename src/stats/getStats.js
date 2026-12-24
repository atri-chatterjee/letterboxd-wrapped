import { filmKey } from '../data/parseDiary.js'
import { getMoviegoerType } from './moviegoerType.js'
import { getReviewStats, reviewOfTop } from '../data/reviews.js'

export const TOP_FILM_COUNT = 10

/** Out in `year` by the diary's date, or by TMDB's where a lookup found another one. */
export const releasedIn = (film, year) => film.year === year || film.released === year
const OLDER_FILM_AGE = 20
const RATING_STEPS = Array.from({ length: 10 }, (_, i) => (i + 1) / 2)

/** Years that have diary entries, newest first. */
export function getYears(entries) {
  return [...new Set(entries.map((entry) => entry.watched.year))].sort((a, b) => b - a)
}

/** Index of the largest count, plus every index that shares it. Null when all are 0. */
function peak(counts) {
  const count = Math.max(...counts)
  if (count === 0) return null
  const tied = counts.flatMap((value, index) => (value === count ? [index] : []))
  return { index: tied[0], count, tied }
}

function countBy(entries, size, indexOf) {
  const counts = Array(size).fill(0)
  for (const entry of entries) counts[indexOf(entry)] += 1
  return counts
}

function uniqueFilms(entries) {
  return [...new Map(entries.map((entry) => [entry.filmKey, entry])).values()]
}

/** Each day from `start` to `end` with its films, once each, in the order watched. */
function getStreakDays(entries, start, end) {
  const days = new Map()
  for (const entry of entries) {
    const { watchedDate } = entry
    if (watchedDate < start || watchedDate > end) continue
    days.set(watchedDate, [...(days.get(watchedDate) ?? []), entry])
  }
  return [...days].map(([date, watched]) => ({
    date,
    films: uniqueFilms(watched).map(({ title, year }) => ({ title, year })),
  }))
}

function getLongestStreak(entries) {
  let best = null
  let current = null
  for (const { watchedDate, watched } of entries) {
    if (current && watched.dayNumber === current.lastDay) continue
    if (current && watched.dayNumber === current.lastDay + 1) {
      current = { ...current, length: current.length + 1, end: watchedDate }
    } else {
      current = { length: 1, start: watchedDate, end: watchedDate }
    }
    current.lastDay = watched.dayNumber
    if (!best || current.length > best.length) best = current
  }
  if (!best) return { length: 0, start: null, end: null, days: [] }
  const { length, start, end } = best
  return { length, start, end, days: getStreakDays(entries, start, end) }
}

function getRatings(entries) {
  const rated = entries.filter((entry) => entry.rating !== null)
  const total = rated.reduce((sum, entry) => sum + entry.rating, 0)
  return {
    count: rated.length,
    average: rated.length ? total / rated.length : null,
    distribution: RATING_STEPS.map((rating) => ({
      rating,
      count: rated.filter((entry) => entry.rating === rating).length,
    })),
  }
}

/** Every rated film, best first. Ties go to rewatched films, then the most recently watched. */
function rankFilms(entries, isRewatch) {
  const films = new Map()
  for (const entry of entries) {
    if (entry.rating === null) continue
    const seen = films.get(entry.filmKey)
    films.set(entry.filmKey, {
      title: entry.title,
      year: entry.year,
      rating: Math.max(entry.rating, seen?.rating ?? 0),
      rewatched: isRewatch(entry) || (seen?.rewatched ?? false),
      watchedDate: entry.watchedDate,
      order: entry.watched.dayNumber,
    })
  }
  return [...films.values()]
    .sort((a, b) => b.rating - a.rating || b.rewatched - a.rewatched || b.order - a.order)
    .map(({ order, ...film }) => film)
}

/** Every film rewatched this year, once each, in the order first rewatched, with how many times. */
function getRewatchedFilms(rewatches) {
  return uniqueFilms(rewatches).map(({ filmKey, title, year }) => ({
    title,
    year,
    times: rewatches.filter((entry) => entry.filmKey === filmKey).length,
  }))
}

/**
 * The film rewatched this year with the most diary entries up to the end of the
 * year. Null when nothing has two entries, or when the top spot is tied.
 */
function getMostRewatched(rewatches, history) {
  const films = uniqueFilms(rewatches)
    .map(({ filmKey, title, year }) => ({
      title,
      year,
      views: history.filter((entry) => entry.filmKey === filmKey).length,
    }))
    .filter((film) => film.views >= 2)
    .sort((a, b) => b.views - a.views)
  if (!films.length || films[1]?.views === films[0].views) return null
  return films[0]
}

function getDecades(films) {
  const counts = new Map()
  for (const { year } of films) {
    if (year === null) continue
    const decade = Math.floor(year / 10) * 10
    counts.set(decade, (counts.get(decade) ?? 0) + 1)
  }
  return [...counts]
    .map(([decade, count]) => ({ decade, count }))
    .sort((a, b) => a.decade - b.decade)
}

/** Most films wins; a tie goes to the more recent decade. */
function getFavoriteDecade(decades) {
  return decades.reduce((best, item) => (!best || item.count >= best.count ? item : best), null)
}

const pickFilm = (entry) =>
  entry && {
    title: entry.title,
    year: entry.year,
    rating: entry.rating,
    watchedDate: entry.watchedDate,
  }

/**
 * Pure: turns the full diary (sorted, from parseDiary) into one year's stats.
 * Pass every entry, not just that year's: spotting rewatches needs the history.
 * `details`, looked up by filmKey, lets the moviegoer type use genres and the like.
 */
export function getStats(entries, year, details = null, reviews = []) {
  const history = entries.filter((entry) => entry.watched.year <= year)
  const inYear = history.filter((entry) => entry.watched.year === year)

  // A film counts as a rewatch if marked as one, or if it is already in the diary.
  const seen = new Set()
  const rewatchIds = new Set()
  for (const entry of history) {
    if (entry.markedRewatch || seen.has(entry.filmKey)) rewatchIds.add(entry.id)
    seen.add(entry.filmKey)
  }
  const isRewatch = (entry) => rewatchIds.has(entry.id)
  const rewatches = inYear.filter(isRewatch)

  const films = uniqueFilms(inYear)
  const datedFilms = films.filter((film) => film.year !== null)
  const months = countBy(inYear, 12, (entry) => entry.watched.month)
  const weekdays = countBy(inYear, 7, (entry) => entry.watched.weekday)
  const decades = getDecades(films)

  const ranked = rankFilms(inYear, isRewatch).map((film) => {
    const released = details?.[filmKey(film.title, film.year)]?.released
    return released ? { ...film, released } : film
  })
  const stats = {
    year,
    totalEntries: inYear.length,
    uniqueFilms: films.length,
    months,
    busiestMonth: peak(months),
    weekdays,
    favoriteWeekday: peak(weekdays),
    weekendShare: inYear.length ? (weekdays[5] + weekdays[6] + weekdays[0]) / inYear.length : 0,
    longestStreak: getLongestStreak(inYear),
    ratings: getRatings(inYear),
    rankedFilms: ranked,
    topReleases: ranked.filter((film) => releasedIn(film, year)).slice(0, TOP_FILM_COUNT),
    rewatches: {
      count: rewatches.length,
      films: getRewatchedFilms(rewatches),
      mostRewatched: getMostRewatched(rewatches, history),
    },
    decades,
    favoriteDecade: getFavoriteDecade(decades),
    olderFilmShare: datedFilms.length
      ? datedFilms.filter((film) => year - film.year >= OLDER_FILM_AGE).length / datedFilms.length
      : null,
    oldestFilm: pickFilm(
      datedFilms.reduce((oldest, film) => (!oldest || film.year < oldest.year ? film : oldest), null),
    ),
    firstFilm: pickFilm(inYear[0]) ?? null,
    lastFilm: pickFilm(inYear.at(-1)) ?? null,
    credits: inYear.map((entry) => ({ id: entry.id, ...pickFilm(entry) })),
  }
  const reviewStats = getReviewStats(reviews, year, details)
  return {
    ...stats,
    reviews: { ...reviewStats, ofTopFilm: reviewOfTop(reviewStats.byFilm, stats.topReleases) },
    moviegoerType: getMoviegoerType(stats, details),
  }
}
