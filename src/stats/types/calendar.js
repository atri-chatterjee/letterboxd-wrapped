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
  oneDay('discount-tuesday', 'The Discount Tuesday', 2, 0.24),
  oneDay('hump-day-hero', 'The Hump-Day Hero', 3, 0.24),
  oneDay('thursday-previewer', 'The Thursday Previewer', 4, 0.24),
  oneDay('friday-fixture', 'The Friday Night Fixture', 5, 0.32),
  oneDay('saturday-special', 'The Saturday Special', 6, 0.35),
  oneDay('sunday-closer', 'The Sunday Closer', 0, 0.32),
  amount({
    id: 'day-off', name: 'The Scheduled Day Off',
    value: (f) => { const days = spread(f, 'weekday', 7); return days.filter((n) => n === 0).length === 1 ? [f.entries.length, days.indexOf(0)] : null },
    from: 30, rule: (n, day) => `You logged ${n} films and not one was on a ${weekdayName(day)}`,
  }),
  amount({
    id: 'seven-day-spread', name: 'The Seven-Day Spread', when: (f) => f.entries.length >= 35,
    value: (f) => { const days = spread(f, 'weekday', 7); return [Math.max(...days) / Math.max(1, Math.min(...days)), days] },
    upTo: 1.75, rule: (_, days) => `Every day of the week got between ${Math.min(...days)} and ${Math.max(...days)} films`,
  }),

  // Months and seasons
  amount({
    id: 'binge-and-vanish', name: 'The Binge and Vanish', when: (f) => mostOfYear(f) && f.entries.length >= 12,
    value: (f) => { const months = spread(f, 'month', 12); const top = Math.max(...months); return [top / f.entries.length, months.indexOf(top)] },
    from: 0.3, rule: (n, month) => `${Math.round(n * 100)}% of your films were in ${monthName(month)}`,
  }),
  season('awards-sprinter', 'The Awards Season Sprinter', [0, 1, 2], 0.42, 'between January and March'),
  season('summer-blockbuster', 'The Summer Blockbuster', [5, 6, 7], 0.42, 'between June and August'),
  season('fall-festival', 'The Fall Festival', [8, 9, 10], 0.42, 'between September and November'),
  season('october-surprise', 'The October Surprise', [9], 0.2, 'in October'),
  season('year-end-crammer', 'The Year-End Crammer', [11], 0.2, 'in December'),
  amount({
    id: 'metronome', name: 'The Metronome', when: (f) => f.monthSpan === 12 && f.entries.length >= 36,
    value: (f) => { const months = spread(f, 'month', 12); return [Math.max(...months) / Math.max(1, Math.min(...months)), months] },
    upTo: 2.2, rule: (_, months) => `Every month got between ${Math.min(...months)} and ${Math.max(...months)} films`,
  }),

  // Dates
  holiday('new-years-premiere', "The New Year's Premiere", onDate(0, 1), 2, 'on January 1'),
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
    id: 'grand-reopening', name: 'The Grand Reopening', when: (f) => f.entries.length >= 15,
    value: (f) => f.perDay.slice(1).reduce((best, { dayNumber }, i) => {
      const count = f.entries.filter((entry) => entry.dayNumber >= dayNumber && entry.dayNumber < dayNumber + 3).length
      return f.gaps[i] >= 21 && count > best[0] ? [count, f.gaps[i]] : best
    }, [0]),
    from: 4, rule: (n, gap) => `After ${gap} days between films, you watched ${n} in three days`,
  }),
  share({
    id: 'weekly-appointment', name: 'The Weekly Appointment', of: (f) => f.gaps, is: (gap) => gap === 7, from: 0.2, min: 4, size: 12,
    rule: (_, n) => `${n} times, your next film came exactly a week later`,
  }),
  amount({
    id: 'perfect-attendance', name: 'The Perfect Attendance', when: (f) => f.daySpan >= 90, value: (f) => [f.perDay.length / f.daySpan, f.perDay.length], from: 0.5,
    rule: (_, n) => `You watched a film on ${n} different days`,
  }),

  // Films per day
  share({ id: 'double-feature', name: 'The Double Feature', of: (f) => f.perDay, is: (day) => day.count >= 2, from: 0.28, min: 4, rule: (p) => `${p} of your film days had two films or more` }),
  amount({
    id: 'one-day-festival', name: 'The One-Day Film Festival', value: (f) => busiest(f, 1), from: 5,
    rule: (n, [first]) => `You watched ${n} films on ${dateText(first)}`,
  }),
  amount({
    id: 'lock-in', name: 'The Lock-In', value: (f) => busiest(f, 3), from: 8,
    rule: (n, [first, last]) => `You watched ${n} films ${first.dayNumber === last.dayNumber ? 'on' : 'between'} ${dateText(first)}${first.dayNumber === last.dayNumber ? '' : ` and ${dateText(last)}`}`,
  }),
  amount({
    id: 'one-and-done', name: 'The One and Done', value: (f) => (f.perDay.every((day) => day.count === 1) ? f.entries.length : null), from: 30,
    rule: (n) => `All ${n} of your films got a day to themselves`,
  }),

  // How many
  amount({ id: 'projectionist', name: 'The Projectionist', value: (f) => f.entries.length, from: 220, rule: (n, _, f) => `You logged ${n} films in ${f.year}` }),
  amount({ id: 'short-program', name: 'The Short Program', value: (f) => f.entries.length, upTo: 12, rule: (n) => `You kept it to ${n} films` }),
]
