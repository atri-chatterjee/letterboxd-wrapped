import { parseDay } from './dates.js'
import { filmKey } from './parseDiary.js'

const KEY = 'letterboxd-wrapped-diary'
const VERSION = 1 // raise this when the saved format changes; older saves are then dropped

const isRating = (rating) => rating === null || (rating >= 0.5 && rating <= 5 && Number.isInteger(rating * 2))

/** One saved row back to an entry like parseDiary's. Throws if anything is off. */
function toEntry([title, year, rating, markedRewatch, watchedDate], id) {
  const watched = parseDay(watchedDate)
  const valid =
    typeof title === 'string' && title !== '' &&
    (year === null || Number.isInteger(year)) &&
    isRating(rating) &&
    typeof markedRewatch === 'boolean' &&
    watched !== null
  if (!valid) throw new Error('Damaged row')
  return { id, filmKey: filmKey(title, year), title, year, uri: null, rating, markedRewatch, watchedDate, watched }
}

/** Remembers the diary in this browser. If storage is full or blocked, nothing is saved. */
export function saveDiary(entries) {
  try {
    const rows = entries.map((entry) => [
      entry.title, entry.year, entry.rating, entry.markedRewatch, entry.watchedDate,
    ])
    localStorage.setItem(KEY, JSON.stringify({ version: VERSION, rows }))
  } catch {
    clearDiary() // so an older diary can't come back in its place
  }
}

/** The remembered entries, oldest first, or null. A save that can't be used is deleted. */
export function loadDiary() {
  try {
    const text = localStorage.getItem(KEY)
    if (text === null) return null
    const { version, rows } = JSON.parse(text)
    if (version !== VERSION || !rows.length) throw new Error('Unusable save')
    return rows.map(toEntry)
  } catch {
    clearDiary()
    return null
  }
}

export function clearDiary() {
  try {
    localStorage.removeItem(KEY)
  } catch {
    // Storage is blocked, so there is nothing saved to remove.
  }
}
