import { describe, expect, it } from 'vitest'
import { askedInMemory } from '../src/data/savedGuess.js'
import { demoDiary } from '../src/demo/demoDiary.js'
import { getStats } from '../src/stats/getStats.js'

describe('the example diary', () => {
  const { year, entries, reviews } = demoDiary()
  const stats = getStats(entries, year, null, reviews)

  it('is one year, with every row read', () => {
    expect(year).toBe(2026)
    expect(entries).toHaveLength(53)
    expect(new Set(entries.map((entry) => entry.watched.year))).toEqual(new Set([2026]))
  })
  it('has what the slides ask for', () => {
    expect(stats.longestStreak).toMatchObject({ length: 7, start: '2026-07-13', end: '2026-07-19' })
    expect(stats.busiestMonth.tied).toEqual([6])
    expect(stats.favoriteWeekday.tied).toEqual([6])
    expect(stats.rewatches.mostRewatched).toMatchObject({ title: 'Paddington 2', views: 3 })
    expect(stats.topReleases).toHaveLength(10)
    expect(stats.reviews.count).toBe(10)
    expect(stats.reviews.ofTopFilm.title).toBe(stats.topReleases[0].title)
  })
  it('gives each review the film watched that day', () => {
    for (const review of reviews) {
      expect(entries.find((entry) => entry.watchedDate === review.watchedDate).title).toBe(review.title)
    }
  })
  it('keeps its own guess order, saving nothing', () => {
    const asked = askedInMemory()
    expect(asked.load()).toEqual({ kind: null, date: null })
    asked.save({ kind: 'date', date: '2026-01-03' })
    asked.save({ kind: 'director' })
    expect(asked.load()).toEqual({ kind: 'director', date: '2026-01-03' })
  })
})
