import { TYPES } from '../stats/moviegoerType.js'

const KEY = 'letterboxd-wrapped-types'
const VERSION = 1

/**
 * The persona each year was given, as { year: { id, name, rule } }, so a year keeps it and other
 * years don't repeat it. Damaged entries and personas that no longer exist are left out.
 */
export function loadTypes() {
  try {
    const { version, years } = JSON.parse(localStorage.getItem(KEY))
    if (version !== VERSION) return {}
    return Object.fromEntries(Object.entries(years).flatMap(([year, saved]) => {
      const type = TYPES.find(({ id }) => id === saved?.id)
      return type && typeof saved.rule === 'string' ? [[year, { id: type.id, name: type.name, rule: saved.rule }]] : []
    }))
  } catch {
    return {} // nothing saved, or nothing usable
  }
}

export function saveType(year, { id, rule }) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ version: VERSION, years: { ...loadTypes(), [year]: { id, rule } } }))
  } catch {
    // It is worked out again next time.
  }
}

export function clearTypes() {
  try {
    localStorage.removeItem(KEY)
  } catch {
    // Storage is blocked, so there is nothing saved to remove.
  }
}
