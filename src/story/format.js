import { parseDay } from '../data/dates.js'

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August',
  'September', 'October', 'November', 'December']
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

export const monthName = (index) => MONTHS[index]
export const weekdayName = (index) => WEEKDAYS[index]
export const plural = (count, one, many = `${one}s`) => `${count} ${count === 1 ? one : many}`
export const joinAnd = (items) => items.join(' and ')

/** "2026-01-15" becomes "January 15". */
export function dayName(text) {
  const { month, day } = parseDay(text)
  return `${MONTHS[month]} ${day}`
}

export const starsText = (rating) => (rating === 1 ? '1 star' : `${rating} stars`)
/** At most two decimals, without trailing zeros. */
export const averageText = (average) => String(Math.round(average * 100) / 100)
