import { getCards } from './cards.js'
import { averageText, monthName, weekdayName } from './format.js'

const FILM_COUNT = 5 // as many as stay readable on a phone-sized picture

/** What the summary image says. Facts a year can't support are left out. */
export function getSummary(stats) {
  const shown = new Set(getCards(stats).map((card) => card.id))
  const only = (id, peak) => (shown.has(id) && peak?.tied.length === 1 ? peak.tied[0] : null) // no films, no peak
  const day = only('weekday', stats.favoriteWeekday)
  const month = only('busiest-month', stats.busiestMonth)
  // The first of the top 10. With no film released in the year, its best films from any year stand in.
  const anyYear = stats.topReleases.length === 0 && stats.rankedFilms.length > 0
  return {
    year: stats.year,
    films: (anyYear ? stats.bestFilms ?? stats.rankedFilms : stats.topReleases).slice(0, FILM_COUNT),
    ...(anyYear && { anyYear }),
    facts: [
      { value: String(stats.totalEntries), label: stats.totalEntries === 1 ? 'film' : 'films' },
      stats.ratings.count > 0 && { value: averageText(stats.ratings.average), label: 'average rating' },
      day !== null && { value: weekdayName(day), label: 'favorite day' },
      month !== null && { value: monthName(month), label: 'busiest month' },
    ].filter(Boolean),
    type: stats.moviegoerType?.name ?? null,
  }
}

/** The same in words, for people who can't see the image. */
export function describeSummary({ year, films, anyYear, facts, type }) {
  return [
    `My ${year} in film.`,
    films.length > 0 && `${anyYear ? `Top films I watched in ${year}` : `Top films released in ${year}`}: ${films.map((film) => film.title).join(', ')}.`,
    `${facts.map(({ value, label }) => `${value} ${label}`).join(', ')}.`,
    type && `${type}.`,
    'Letterboxd Wrapped.',
  ].filter(Boolean).join(' ')
}
