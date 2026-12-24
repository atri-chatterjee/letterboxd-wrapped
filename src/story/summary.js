import { getCards } from './cards.js'
import { averageText, monthName, weekdayName } from './format.js'

const FILM_COUNT = 5 // as many as stay readable on a phone-sized picture

/** What the summary image says. Facts a year can't support are left out. */
export function getSummary(stats) {
  const shown = new Set(getCards(stats).map((card) => card.id))
  const only = (id, peak) => (shown.has(id) && peak?.tied.length === 1 ? peak.tied[0] : null) // no films, no peak
  const day = only('weekday', stats.favoriteWeekday)
  const month = only('busiest-month', stats.busiestMonth)
  return {
    year: stats.year,
    // The best of everything watched in the year, whenever it was released.
    films: (stats.bestFilms ?? stats.rankedFilms).slice(0, FILM_COUNT),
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
export function describeSummary({ year, films, facts, type }) {
  return [
    `My ${year} in film.`,
    films.length > 0 && `Top films I watched in ${year}: ${films.map((film) => film.title).join(', ')}.`,
    `${facts.map(({ value, label }) => `${value} ${label}`).join(', ')}.`,
    type && `${type}.`,
    'Letterboxd Wrapped.',
  ].filter(Boolean).join(' ')
}
