import { parseDay } from '../../data/dates.js'
import { filmKey } from '../../data/parseDiary.js'

const MIN_LOOKED_UP = 0.9 // of the films, before anything is said about genres and the like

const countBy = (items, keyOf) => {
  const counts = new Map()
  for (const item of items) counts.set(keyOf(item), (counts.get(keyOf(item)) ?? 0) + 1)
  return counts
}

const mean = (numbers) => (numbers.length ? numbers.reduce((sum, number) => sum + number, 0) / numbers.length : null)

/**
 * What the moviegoer types are judged on, from one year's stats
 * and, when there was a lookup, `details`: { genres, language, average, votes } by filmKey.
 * `lookedUp` is false when too few films were found, and then no type may use the details.
 */
export function getFacts({ year, credits, rewatches }, details) {
  const entries = credits.map(({ title, year: released, rating, watchedDate }) => {
    const { month, day, weekday, dayNumber } = parseDay(watchedDate)
    const key = filmKey(title, released)
    const found = details?.[key]
    return {
      key, title, released, rating, month, day, weekday, dayNumber,
      genres: found?.genres ?? [],
      language: found?.language ?? null,
      votes: found?.votes ?? null,
      crowd: found?.votes >= 50 ? found.average / 2 : null, // in stars; a few votes say little
    }
  })
  const films = [...new Map(entries.map((entry) => [entry.key, entry])).values()]
  const perDay = [...countBy(entries, (entry) => entry.dayNumber)].map(([dayNumber, count]) => ({ dayNumber, count }))
  const gaps = perDay.slice(1).map(({ dayNumber }, i) => dayNumber - perDay[i].dayNumber)
  const streaks = [1]
  for (const gap of gaps) {
    if (gap === 1) streaks[streaks.length - 1] += 1
    else streaks.push(1)
  }
  const rated = entries.filter((entry) => entry.rating !== null)
  const first = entries[0]
  const last = entries.at(-1)
  return {
    year,
    entries, // every diary entry, oldest first
    rewatches: rewatches.count,
    films,
    dated: films.filter((film) => film.released !== null),
    rated,
    average: mean(rated.map((entry) => entry.rating)),
    perDay, // days with a film: { dayNumber, count }
    gaps, // days from each of those to the next
    streaks, // lengths of every run of days in a row, 1 for a day on its own
    monthSpan: first ? last.month - first.month + 1 : 0,
    daySpan: first ? last.dayNumber - first.dayNumber + 1 : 0,
    lookedUp: films.length > 0 && films.filter((film) => film.language !== null).length / films.length >= MIN_LOOKED_UP,
  }
}

export { countBy, mean }
