import { monthName, weekdayName } from '../../story/format.js'
import { amount, share } from './define.js'
import { countBy } from './facts.js'

const entries = (f) => f.entries
const onWeekday = (...days) => (entry) => days.includes(entry.weekday)
const inMonth = (...months) => (entry) => months.includes(entry.month)
const onDate = (month, ...days) => (entry) => entry.month === month && days.includes(entry.day)
// Shares of a month or season mean little in a diary that covers only part of the year.
const mostOfYear = (f) => f.monthSpan >= 9

const oneDay = (id, name, day, from) =>
  share({ id, name, of: entries, is: onWeekday(day), from, min: 5, size: 15, rule: (p) => `${p} of your films were on a ${weekdayName(day)}` })
const season = (id, name, months, from, words) =>
  share({ id, name, when: mostOfYear, of: entries, is: inMonth(...months), from, min: 5, size: 15, rule: (p) => `${p} of your films were ${words}` })
const holiday = (id, name, is, from, words) =>
  amount({ id, name, value: (f) => f.entries.filter(is).length, from, rule: (n) => `You watched ${n} films ${words}` })

/** How many entries fall in each of the 7 weekdays or 12 months. */
const spread = (f, key, size) => {
  const counts = countBy(f.entries, (entry) => entry[key])
  return Array.from({ length: size }, (_, i) => counts.get(i) ?? 0)
}

/** The most films in any `days` days in a row, as [count, first entry, last entry]. */
function busiest(f, days) {
  let best = [0]
  f.entries.forEach((start, i) => {
    let end = i
    while (f.entries[end + 1]?.dayNumber < start.dayNumber + days) end += 1
    if (end - i + 1 > best[0]) best = [end - i + 1, [start, f.entries[end]]]
  })
  return best
}

const dateText = ({ month, day }) => `${monthName(month)} ${day}`

export const CALENDAR_TYPES = [
  // Weekdays
  share({ id: 'weekend-regular', name: 'The Weekend Regular', of: entries, is: onWeekday(5, 6, 0), from: 0.6, size: 5, rule: (p) => `${p} of your films were on a Friday, Saturday or Sunday` }),
  share({ id: 'school-night-rebel', name: 'The School Night Rebel', of: entries, is: onWeekday(1, 2, 3, 4), from: 0.62, min: 7, rule: (p) => `${p} of your films were on a Monday to Thursday` }),
  oneDay('monday-defender', 'The Monday Defender', 1, 0.24),
  oneDay('friday-fixture', 'The Friday Night Fixture', 5, 0.32),
  oneDay('sunday-closer', 'The Sunday Closer', 0, 0.32),
  amount({
    id: 'day-off', name: 'The Scheduled Day Off',
    value: (f) => { const days = spread(f, 'weekday', 7); return days.filter((n) => n === 0).length === 1 ? [f.entries.length, days.indexOf(0)] : null },
    from: 30, rule: (n, day) => `You logged ${n} films and not one was on a ${weekdayName(day)}`,
  }),

  // Months and seasons
  season('awards-sprinter', 'The Awards Season Sprinter', [0, 1, 2], 0.42, 'between January and March'),
  season('summer-blockbuster', 'The Summer Blockbuster', [5, 6, 7], 0.42, 'between June and August'),
  season('fall-festival', 'The Fall Festival', [8, 9, 10], 0.42, 'between September and November'),
  season('october-surprise', 'The October Surprise', [9], 0.2, 'in October'),
  season('year-end-crammer', 'The Year-End Crammer', [11], 0.2, 'in December'),

  // Dates
  holiday('valentine-feature', 'The February 14th Feature', onDate(1, 14), 2, 'on February 14'),
  holiday('holiday-special', 'The Holiday Special', onDate(11, 24, 25, 26), 4, 'from December 24 to 26'),
  holiday('friday-the-13th', 'The Friday the 13th Regular', (entry) => entry.weekday === 5 && entry.day === 13, 2, 'on a Friday the 13th'),

  // Streaks and gaps
  amount({ id: 'marathoner', name: 'The Marathoner', value: (f) => Math.max(...f.streaks), from: 5, rule: (n) => `You watched films ${n} days in a row` }),
  amount({
    id: 'long-intermission', name: 'The Long Intermission', when: (f) => f.entries.length >= 15, value: (f) => Math.max(...f.gaps), from: 50,
    rule: (n) => `You went ${n} days between films, then came back for more`,
  }),
  amount({
    id: 'never-dark', name: 'The House That Never Goes Dark', when: (f) => f.monthSpan >= 6, value: (f) => Math.max(...f.gaps), upTo: 6,
    rule: (n) => (n === 1 ? 'You never went a day without a film' : `You never went more than ${n} days from one film to the next`),
  }),
  amount({
    id: 'perfect-attendance', name: 'The Perfect Attendance', when: (f) => f.daySpan >= 90, value: (f) => [f.perDay.length / f.daySpan, f.perDay.length], from: 0.5,
    rule: (_, n) => `You watched a film on ${n} different days`,
  }),

  // Films per day
  amount({
    id: 'lock-in', name: 'The Lock-In', value: (f) => busiest(f, 3), from: 8,
    rule: (n, [first, last]) => `You watched ${n} films ${first.dayNumber === last.dayNumber ? 'on' : 'between'} ${dateText(first)}${first.dayNumber === last.dayNumber ? '' : ` and ${dateText(last)}`}`,
  }),
]
