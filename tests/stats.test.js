import { describe, expect, it } from 'vitest'
import { getStats, getYears } from '../src/stats/getStats.js'
import { diary } from './helpers.js'

const stats = (rows, year = 2026) => getStats(diary(rows), year)

describe('years and totals', () => {
  it('lists years newest first', () => {
    expect(getYears(diary([['2024-01-01', 'A'], ['2026-01-01', 'B'], ['2024-05-01', 'C']]))).toEqual([2026, 2024])
  })
  it('counts New Year entries in the right year', () => {
    const rows = [['2025-12-31', 'A'], ['2026-01-01', 'B'], ['2026-12-31', 'C'], ['2027-01-01', 'D']]
    expect(stats(rows).credits.map((e) => e.title)).toEqual(['B', 'C'])
  })
  it('separates entries from unique films, and remakes from each other', () => {
    const s = stats([['2026-01-01', 'Dune', '1984'], ['2026-01-02', 'Dune', '2021'], ['2026-01-03', 'Dune', '2021']])
    expect([s.totalEntries, s.uniqueFilms]).toEqual([3, 2])
  })
})

describe('calendar stats', () => {
  it('counts months and finds the busiest, reporting ties', () => {
    const s = stats([['2026-03-01', 'A'], ['2026-03-09', 'B'], ['2026-07-01', 'C'], ['2026-07-02', 'D'], ['2026-12-01', 'E']])
    expect(s.months).toEqual([0, 0, 2, 0, 0, 0, 2, 0, 0, 0, 0, 1])
    expect(s.busiestMonth).toEqual({ index: 2, count: 2, tied: [2, 6] })
  })
  it('finds the favorite weekday', () => {
    // 2026-01-02 and 2026-01-09 are Fridays.
    const s = stats([['2026-01-02', 'A'], ['2026-01-09', 'B'], ['2026-01-05', 'C']])
    expect(s.favoriteWeekday).toEqual({ index: 5, count: 2, tied: [5] })
  })
  it('finds the longest streak across months, ignoring same-day repeats', () => {
    const s = stats([
      ['2026-01-01', 'A'],
      ['2026-02-27', 'B'], ['2026-02-28', 'C'], ['2026-02-28', 'D'], ['2026-03-01', 'E'],
      ['2026-05-01', 'F'], ['2026-05-02', 'G'],
    ])
    expect(s.longestStreak).toMatchObject({ length: 3, start: '2026-02-27', end: '2026-03-01' })
  })
  it('lists the films of each day of the streak, once each, in the order watched', () => {
    const { days } = stats([
      ['2026-01-01', 'Before'], ['2026-01-05', 'B'], ['2026-01-05', 'A'], ['2026-01-05', 'B'],
      ['2026-01-06', 'A'], ['2026-01-08', 'After'],
    ]).longestStreak
    expect(days).toEqual([
      { date: '2026-01-05', films: [{ title: 'B', year: 2020 }, { title: 'A', year: 2020 }] },
      { date: '2026-01-06', films: [{ title: 'A', year: 2020 }] },
    ])
  })
  it('does not carry a streak in from the previous year', () => {
    expect(stats([['2025-12-31', 'A'], ['2026-01-01', 'B']]).longestStreak.length).toBe(1)
  })
  it('finds the first and last film', () => {
    const s = stats([['2026-06-01', 'Mid'], ['2026-11-01', 'Last'], ['2026-01-05', 'First']])
    expect([s.firstFilm.title, s.lastFilm.title]).toEqual(['First', 'Last'])
  })
})

describe('ratings', () => {
  it('averages rated entries only and fills all ten steps', () => {
    const s = stats([['2026-01-01', 'A', '2020', '4'], ['2026-01-02', 'B', '2020', '3'], ['2026-01-03', 'C']])
    expect(s.ratings.average).toBe(3.5)
    expect(s.ratings.count).toBe(2)
    expect(s.ratings.distribution.map((d) => d.count)).toEqual([0, 0, 0, 0, 0, 1, 0, 1, 0, 0])
  })
  it('ranks top films by rating, then rewatched, then most recent', () => {
    const s = stats([
      ['2026-01-01', 'Old five', '2020', '5'],
      ['2026-01-02', 'Rewatched five', '2020', '5', 'Yes'],
      ['2026-01-03', 'New five', '2020', '5'],
      ['2026-01-04', 'Four', '2020', '4'],
      ['2026-01-05', 'Unrated'],
    ])
    expect(s.rankedFilms.map((f) => f.title)).toEqual(['Rewatched five', 'New five', 'Old five', 'Four'])
  })
  it('ranks films released that year on their own', () => {
    const s = stats([
      ['2026-01-01', 'Older', '2025', '5'],
      ['2026-01-02', 'Good', '2026', '4'],
      ['2026-01-03', 'Best', '2026', '4.5'],
      ['2026-01-04', 'Unrated', '2026'],
      ['2025-12-31', 'Festival', '2026', '5'],
    ])
    expect(s.topReleases.map((f) => f.title)).toEqual(['Best', 'Good'])
    expect(s.rankedFilms[0].title).toBe('Older')
    expect(stats(Array.from({ length: 12 }, (_, i) => [`2026-01-${10 + i}`, `F${i}`, '2026', '4'])).topReleases).toHaveLength(10)
  })
  it('lists a film once, at its best rating', () => {
    const rows = [...'ABCDEFGHIJKL'].map((t, i) => [`2026-01-${i + 10}`, t, '2020', '3'])
    const s = stats([...rows, ['2026-02-01', 'A', '2020', '4.5']])
    expect(s.rankedFilms).toHaveLength(12)
    expect(s.rankedFilms[0]).toMatchObject({ title: 'A', rating: 4.5 })
    expect(s.rankedFilms.filter((f) => f.title === 'A')).toHaveLength(1)
  })
})

describe('rewatches', () => {
  it('counts marked rewatches and films already in the diary', () => {
    const s = stats([['2024-01-01', 'A'], ['2026-01-01', 'A'], ['2026-01-02', 'B', '2020', '', 'Yes'], ['2026-01-03', 'C']])
    expect(s.rewatches.count).toBe(2)
  })
  it('uses the whole diary, but not later years, for the most-rewatched film', () => {
    const rows = [
      ['2024-01-01', 'A'], ['2025-01-01', 'A'], ['2026-01-01', 'A', '2020', '', 'Yes'],
      ['2025-02-01', 'B'], ['2026-02-01', 'B', '2020', '', 'Yes'],
      ['2027-01-01', 'B'], ['2027-01-02', 'B'],
    ]
    expect(stats(rows).rewatches.mostRewatched).toEqual({ title: 'A', year: 2020, views: 3 })
  })
  it('lists each film rewatched that year once, with how many times', () => {
    const rows = [
      ['2025-01-01', 'A'], ['2025-01-02', 'Only last year'], ['2025-01-03', 'Only last year'],
      ['2026-01-01', 'B', '2020', '', 'Yes'], ['2026-01-02', 'A'], ['2026-01-03', 'New'], ['2026-01-04', 'A'],
      ['2027-01-01', 'B'],
    ]
    const { count, films } = stats(rows).rewatches
    expect(films).toEqual([{ title: 'B', year: 2020, times: 1 }, { title: 'A', year: 2020, times: 2 }])
    expect(films.reduce((sum, film) => sum + film.times, 0)).toBe(count)
  })
  it('gives no most-rewatched film when it is tied or was only logged once', () => {
    const tie = [['2025-01-01', 'A'], ['2025-01-02', 'B'], ['2026-01-01', 'A'], ['2026-01-02', 'B']]
    expect(stats(tie).rewatches).toMatchObject({ count: 2, mostRewatched: null })
    expect(stats([['2026-01-01', 'A', '2020', '', 'Yes']]).rewatches.mostRewatched).toBeNull()
  })
})

describe('release years', () => {
  it('counts decades by unique film, skipping missing years', () => {
    const s = stats([
      ['2026-01-01', 'A', '1994'], ['2026-01-02', 'A', '1994'], ['2026-01-03', 'B', '1999'],
      ['2026-01-04', 'C', '2003'], ['2026-01-05', 'D', ''],
    ])
    expect(s.decades).toEqual([{ decade: 1990, count: 2 }, { decade: 2000, count: 1 }])
    expect(s.favoriteDecade.decade).toBe(1990)
    expect(s.oldestFilm.title).toBe('A')
  })
  it('gives a tied decade to the more recent one', () => {
    expect(stats([['2026-01-01', 'A', '1994'], ['2026-01-02', 'B', '2003']]).favoriteDecade.decade).toBe(2000)
  })
})

describe('empty year', () => {
  it('returns empty values instead of failing', () => {
    expect(stats([['2025-01-01', 'A']])).toMatchObject({
      totalEntries: 0, busiestMonth: null, favoriteWeekday: null, rankedFilms: [], favoriteDecade: null,
      oldestFilm: null, firstFilm: null, lastFilm: null, moviegoerType: null,
      longestStreak: { length: 0 }, ratings: { average: null },
    })
  })
})
