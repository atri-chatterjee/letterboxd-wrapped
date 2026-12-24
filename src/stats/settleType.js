import { getFacts } from './types/facts.js'
import { getMoviegoerType, MIN_ENTRIES_FOR_TYPE } from './moviegoerType.js'

/**
 * The persona for a story, from that year's stats and `saved`, the personas remembered by year.
 * Returns { type, remember }. A remembered year keeps its persona; another year's is not repeated.
 * A new one is only worth remembering once the lookup has finished and found the films.
 */
export function settleType(stats, details, saved, { finished, hasLookup }) {
  if (stats.totalEntries < MIN_ENTRIES_FOR_TYPE) return { type: null, remember: false }
  if (saved[stats.year]) return { type: saved[stats.year], remember: false }
  const taken = new Set(Object.values(saved).map(({ id }) => id))
  const type = getMoviegoerType(stats, details, taken)
  return { type, remember: finished && (!hasLookup || getFacts(stats, details).lookedUp) }
}
