import { parseDay } from '../data/dates.js'
import { averageText, joinAnd, monthName, weekdayName } from './format.js'

const FILM_COUNT = 5 // as many as stay readable on a phone-sized picture
const AT_LEAST = 5 // diary entries, before a month or a day is worth naming

const MONTHS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]
const WEEK = [1, 2, 3, 4, 5, 6, 0] // Monday first, as the week is drawn elsewhere, so the weekend stays together

const mean = (values) => (values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : -1) // no ratings last

/**
 * The busiest month or favorite day as a fact: the one on top, or two that tie, in calendar order. Of three or
 * more, the one whose films were rated highest on average; then the latest `recency`.
 */
function peakFact(label, { tied }, { order, name, partOf, recency }, credits) {
  if (tied.length === 1) return { value: name(tied[0]), label }
  if (tied.length === 2) {
    const both = order.filter((part) => tied.includes(part)).map(name)
    return { value: both.map((full) => full.slice(0, 3)).join(' & '), spoken: joinAnd(both), label }
  }
  const [best] = tied.map((part) => {
    const entries = credits.filter((entry) => partOf(parseDay(entry.watchedDate)) === part)
    const average = mean(entries.flatMap(({ rating }) => (rating === null ? [] : [rating])))
    return { part, average, latest: recency(part, entries) }
  }).sort((a, b) => b.average - a.average || (a.latest < b.latest ? 1 : -1))
  return { value: name(best.part), label }
}

const MONTH = { order: MONTHS, name: monthName, partOf: (day) => day.month, recency: (month) => month }
const DAY = {
  order: WEEK,
  name: weekdayName,
  partOf: (day) => day.weekday,
  recency: (_, entries) => entries.map(({ watchedDate }) => watchedDate).sort().at(-1), // watched most recently
}

/** What the summary image says. Facts a year can't support are left out. */
export function getSummary(stats) {
  const enough = stats.totalEntries >= AT_LEAST
  // The first of the top 10. With no film released in the year, its best films from any year stand in.
  const anyYear = stats.topReleases.length === 0 && stats.rankedFilms.length > 0
  return {
    year: stats.year,
    films: (anyYear ? stats.bestFilms ?? stats.rankedFilms : stats.topReleases).slice(0, FILM_COUNT),
    ...(anyYear && { anyYear }),
    facts: [
      { value: String(stats.totalEntries), label: stats.totalEntries === 1 ? 'film' : 'films' },
      stats.ratings.count > 0 && { value: averageText(stats.ratings.average), label: 'average rating' },
      enough && peakFact('favorite day', stats.favoriteWeekday, DAY, stats.credits),
      enough && peakFact('busiest month', stats.busiestMonth, MONTH, stats.credits),
    ].filter(Boolean),
    type: stats.moviegoerType?.name ?? null,
  }
}

/** The same in words, for people who can't see the image. */
export function describeSummary({ year, films, anyYear, facts, type }) {
  return [
    `My ${year} in film.`,
    films.length > 0 && `${anyYear ? `Top films I watched in ${year}` : `Top films released in ${year}`}: ${films.map((film) => film.title).join(', ')}.`,
    `${facts.map(({ value, spoken = value, label }) => `${spoken} ${label}`).join(', ')}.`,
    type && `${type}.`,
    'Letterboxd Wrapped.',
  ].filter(Boolean).join(' ')
}
