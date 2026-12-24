import { describe, expect, it } from 'vitest'
import { getStats } from '../src/stats/getStats.js'
import { getMoviegoerType, rankTypes, TYPES } from '../src/stats/moviegoerType.js'
import { RARITY } from '../src/stats/types/rarity.js'
import { diary } from './helpers.js'
import { makeFilms, makeViewer, toEntries } from './madeUpDiaries.js'
import { TYPE_HABITS } from './typeHabits.js'

const YEAR = 2025
const FILMS = makeFilms(YEAR)
const TRIES = 60

function viewer(seed, habit) {
  const { rows, details } = makeViewer(seed, FILMS, YEAR, habit)
  return { stats: getStats(toEntries(rows), YEAR), details }
}
const statsOf = (rows, year = YEAR) => getStats(diary(rows), year)
const ruleOf = (id, stats, details) => rankTypes(stats, details).find((type) => type.id === id)?.rule
/** Days of a year, as dates: counted from January 1, which is 0. */
const date = (day) => new Date(Date.UTC(YEAR, 0, 1 + day)).toISOString().slice(0, 10)

describe('moviegoer types', () => {
  it('have unique names and ids, a measured rarity, and a made-up viewer each', () => {
    for (const key of ['id', 'name']) expect(new Set(TYPES.map((type) => type[key])).size).toBe(TYPES.length)
    const ids = TYPES.map((type) => type.id).sort()
    expect(Object.keys(TYPE_HABITS).sort()).toEqual(ids)
    expect([...Object.keys(RARITY), 'steady-regular'].sort()).toEqual(ids)
  })

  it.each(TYPES.map(({ id }) => [id]))('can be reached: %s', (id) => {
    const seeds = Array.from({ length: TRIES }, (_, seed) => seed)
    expect(seeds.some((seed) => {
      const { stats, details } = viewer(seed, TYPE_HABITS[id])
      return getMoviegoerType(stats, details).id === id
    })).toBe(true)
  })

  it('spread out: none gets more than 5% of 1,000 varied viewers, with or without a lookup', { timeout: 20_000 }, () => {
    const viewers = 1000
    const [found, plain] = [new Map(), new Map()]
    const add = (counts, { id }) => counts.set(id, (counts.get(id) ?? 0) + 1)
    for (let seed = 0; seed < viewers; seed += 1) {
      const { stats, details } = viewer(100_000 + seed) // not the ones the rarity was measured on
      add(found, getMoviegoerType(stats, details))
      add(plain, getMoviegoerType(stats))
    }
    for (const counts of [found, plain]) expect(Math.max(...counts.values()) / viewers).toBeLessThanOrEqual(0.05)
    expect(found.size).toBeGreaterThan(90)
  })

  it('stay the same for the same diary, and need at least five entries', () => {
    const [a, b] = [viewer(3), viewer(3)]
    expect(getMoviegoerType(a.stats, a.details)).toEqual(getMoviegoerType(b.stats, b.details))
    const rows = Array.from({ length: 5 }, (_, i) => [date(i * 40), `Film ${i}`])
    expect(getMoviegoerType(statsOf(rows.slice(1)))).toBeNull()
    expect(getMoviegoerType(statsOf(rows))).not.toBeNull()
  })

  it('only use genres and the like when nearly every film was found', () => {
    const { stats, details } = viewer(0, TYPE_HABITS['final-girl'])
    const needsLookup = (known) => rankTypes(stats, known).some(({ id }) => TYPES.find((type) => type.id === id).needsLookup)
    expect(needsLookup(details)).toBe(true)
    expect(needsLookup(null)).toBe(false)
    const keys = Object.keys(details)
    const known = (share) => Object.fromEntries(keys.map((key, i) => [key, i < keys.length * share ? details[key] : null]))
    expect(needsLookup(known(0.95))).toBe(true)
    expect(needsLookup(known(0.8))).toBe(false)
  })
})

describe('the line under a type', () => {
  it("uses the viewer's own numbers", () => {
    // 2025-01-03 is a Friday. 14 of 20 films are on a Friday to Sunday.
    const weekends = Array.from({ length: 7 }, (_, i) => [2 + i * 7, 3 + i * 7]).flat()
    const rows = [...weekends, 5, 13, 21, 29, 34, 42].sort((a, b) => a - b).map((day, i) => [date(day), `Film ${i}`, '2001', i < 5 ? '5' : '3'])
    const stats = statsOf(rows)
    expect(ruleOf('weekend-regular', stats)).toBe('70% of your films were on a Friday, Saturday or Sunday')
    expect(ruleOf('five-star-general', stats)).toBe('You gave 5 stars to 25% of the films you rated')
    expect(ruleOf('dvd-extra', stats)).toBe('100% of your films came out in the 2000s')
    expect(ruleOf('vintage-picker', stats)).toBe('20 of your films came out in 2001')
    expect(ruleOf('final-girl', stats)).toBeUndefined()
  })

  it('counts days, gaps and rewatches right', () => {
    const days = [0, 0, 0, 0, 0, 60, 61, 62, 63, 64, 65, 80, 81, 90, 100]
    const stats = statsOf(days.map((day, i) => [date(day), i === 12 ? 'Film 11' : `Film ${i}`, '2020', '', i > 11 ? 'Yes' : '']))
    expect(ruleOf('one-day-festival', stats)).toBe('You watched 5 films on January 1')
    expect(ruleOf('long-intermission', stats)).toBe('You went 60 days between films, then came back for more')
    expect(ruleOf('marathoner', stats)).toBe('You watched films 6 days in a row')
    expect(ruleOf('instant-replay', stats)).toBe('You watched a film again just a day later')
    expect(ruleOf('rewatcher', stats)).toBe('20% of your films were rewatches')
  })

  it('is complete and short enough for its slide', () => {
    for (const { id } of TYPES) {
      const { stats, details } = viewer(1, TYPE_HABITS[id])
      for (const { rule } of rankTypes(stats, details)) {
        expect(rule).not.toMatch(/undefined|null|NaN|[.]$/)
        expect(rule.length).toBeLessThanOrEqual(85)
      }
    }
  })
})
