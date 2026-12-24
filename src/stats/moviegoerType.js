import { CALENDAR_TYPES } from './types/calendar.js'
import { getFacts } from './types/facts.js'
import { FILM_TYPES } from './types/films.js'
import { GENRE_TYPES } from './types/genres.js'
import { RARITY } from './types/rarity.js'
import { RATING_TYPES } from './types/ratings.js'

export const MIN_ENTRIES_FOR_TYPE = 5

/** For a year where nothing stands out. Every year qualifies, so it only wins alone. */
const STEADY = {
  id: 'steady-regular', name: 'The Steady Regular', needsLookup: false,
  measure: (f) => ({ excess: 0, rule: `You logged ${f.entries.length} films, and no single habit took over` }),
}

export const TYPES = [...CALENDAR_TYPES, ...RATING_TYPES, ...FILM_TYPES, ...GENRE_TYPES, STEADY]

/**
 * How surprising it is to go this far past a type's limit. RARITY says how many typical
 * diaries reach the limit at all, and how far past it they go on average. Going further gets
 * less likely at a slowing pace (a Pareto tail), so one wild number can't drown out the rest.
 */
function getSurprise(id, excess) {
  if (!RARITY[id]) return 0
  const [reached, usualExcess] = RARITY[id]
  return -Math.log(reached) + 3 * Math.log(1 + excess / (2 * usualExcess))
}

/** Every type this year qualifies for, the most unusual first. */
export function rankTypes(stats, details = null) {
  const facts = getFacts(stats, details)
  return TYPES.filter((type) => !type.needsLookup || facts.lookedUp)
    .map((type, order) => ({ type, order, result: type.measure(facts) }))
    .filter(({ result }) => result)
    .map(({ type, order, result }) => ({
      id: type.id, name: type.name, rule: result.rule, excess: result.excess, surprise: getSurprise(type.id, result.excess), order,
    }))
    .sort((a, b) => b.surprise - a.surprise || a.order - b.order)
}

/**
 * Returns { id, name, rule } for the habit that stands out most in a year's diary, or null
 * when there are too few entries to say. `taken` holds the ids other years already have; those are
 * passed over, except the fallback. The same diary and `taken` always get the same type.
 */
export function getMoviegoerType(stats, details = null, taken = new Set()) {
  if (stats.totalEntries < MIN_ENTRIES_FOR_TYPE) return null
  const { id, name, rule } = rankTypes(stats, details).find((type) => type.id === STEADY.id || !taken.has(type.id))
  return { id, name, rule }
}
