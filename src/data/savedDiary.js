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

function toReview([title, year, rating, watchedDate, text]) {
  const valid = typeof title === 'string' && typeof text === 'string' && text !== '' && parseDay(watchedDate) !== null
  if (!valid) throw new Error('Damaged review')
  return { title, year, rating, watchedDate, text }
}

/**
 * Remembers the diary in this browser, with its reviews if they fit too.
 * If storage is full or blocked, nothing is saved.
 */
export function saveDiary(entries, reviews = []) {
  try {
    const rows = entries.map((entry) => [
      entry.title, entry.year, entry.rating, entry.markedRewatch, entry.watchedDate,
    ])
    const save = (extra) => localStorage.setItem(KEY, JSON.stringify({ version: VERSION, rows, ...extra }))
    if (!reviews.length) return save()
    try {
      save({ reviews: reviews.map((review) => [review.title, review.year, review.rating, review.watchedDate, review.text]) })
    } catch {
      save()
    }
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

/** The remembered reviews. A diary saved without any, or with damaged ones, has none. */
export function loadReviews() {
  try {
    return JSON.parse(localStorage.getItem(KEY)).reviews.map(toReview)
  } catch {
    return []
  }
}

export function clearDiary() {
  try {
    localStorage.removeItem(KEY)
  } catch {
    // Storage is blocked, so there is nothing saved to remove.
  }
}
