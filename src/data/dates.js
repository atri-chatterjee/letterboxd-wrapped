// Diary dates are plain calendar days ("2026-03-14"). They stay strings, and
// all arithmetic goes through UTC day numbers, so no time zone can shift them.

const ISO_DAY = /^(\d{4})-(\d{2})-(\d{2})$/
const MS_PER_DAY = 86_400_000

/** Returns { year, month (0-11), day, weekday (0 = Sunday), dayNumber }, or null if invalid. */
export function parseDay(text) {
  const match = ISO_DAY.exec((text ?? '').trim())
  if (!match) return null
  const [year, month, day] = [Number(match[1]), Number(match[2]) - 1, Number(match[3])]
  const utc = new Date(Date.UTC(year, month, day))
  // Date.UTC rolls 2026-02-30 over into March; reject it instead.
  if (utc.getUTCMonth() !== month || utc.getUTCDate() !== day) return null
  return { year, month, day, weekday: utc.getUTCDay(), dayNumber: utc.getTime() / MS_PER_DAY }
}
