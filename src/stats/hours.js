import { detailsOf, yearFilms } from '../data/directors.js'
import { filmKey } from '../data/parseDiary.js'

const AT_LEAST = 5 // diary entries
const ENOUGH = 0.9 // of the entries need a running time

/** 192 → "3 h 12 min". */
export const lengthText = (minutes) =>
  [minutes >= 60 && `${Math.floor(minutes / 60)} h`, minutes % 60 > 0 && `${minutes % 60} min`].filter(Boolean).join(' ')

/**
 * The year's hours as { total, counted, entries, longest }, or null. Every diary entry counts, rewatches
 * included. `total` is in whole hours, rounded down; `counted` is how many of the `entries` it covers.
 * Null when too few entries have a running time, or there are too few entries or less than an hour.
 * Ask only once every film is answered (see isPending).
 */
export function getHours(credits, posters, found = {}) {
  if (credits.length < AT_LEAST) return null
  const runtimes = new Map(yearFilms(credits).map(({ key }) => [key, detailsOf(key, posters, found)?.runtime ?? null]))
  let minutes = 0
  let counted = 0
  let longest = null
  for (const { title, year } of credits) {
    const key = filmKey(title, year)
    const runtime = posters[key]?.isShow ? null : runtimes.get(key)
    if (!runtime) continue
    minutes += runtime
    counted += 1
    if (!longest || runtime > longest.runtime) longest = { title, year, runtime, poster: posters[key]?.poster ?? null }
  }
  const total = Math.floor(minutes / 60)
  return counted / credits.length < ENOUGH || total < 1 ? null : { total, counted, entries: credits.length, longest }
}
