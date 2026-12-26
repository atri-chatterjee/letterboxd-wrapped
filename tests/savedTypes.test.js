import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { clearTypes, loadTypes, saveType } from '../src/data/savedTypes.js'
import { getStats } from '../src/stats/getStats.js'
import { rankTypes } from '../src/stats/moviegoerType.js'
import { settleType } from '../src/stats/settleType.js'
import { makeFilms, makeViewer, toEntries } from './madeUpDiaries.js'
import { TYPE_HABITS } from './typeHabits.js'

const KEY = 'letterboxd-wrapped-types'
const FILMS = makeFilms(2025)
const DONE = { finished: true, hasLookup: true }

let store
beforeEach(() => {
  store = new Map()
  vi.stubGlobal('localStorage', {
    getItem: (key) => store.get(key) ?? null,
    setItem: (key, value) => store.set(key, value),
    removeItem: (key) => store.delete(key),
  })
})
afterEach(() => vi.unstubAllGlobals())

function year() {
  const { rows, details } = makeViewer(1, FILMS, 2025, TYPE_HABITS['meet-cute'])
  return { stats: getStats(toEntries(rows), 2025), details }
}
/** Settles the same viewing as a different year, the way the app does. */
function play(name, options = DONE) {
  const { stats, details } = year()
  const { type, remember } = settleType({ ...stats, year: name }, details, loadTypes(), options)
  if (remember) saveType(name, type)
  return type
}

describe('a persona per year', () => {
  it('is not repeated across years, and each year keeps its own', () => {
    const ranked = rankTypes(year().stats, year().details).map(({ id }) => id)
    const given = [2023, 2024, 2025].map((name) => play(name).id)
    expect(given).toEqual(ranked.slice(0, 3))
    expect([2025, 2023, 2024].map((name) => play(name).id)).toEqual([given[2], given[0], given[1]])
    expect(play(2023, { finished: false, hasLookup: true }).id).toBe(given[0])
    clearTypes()
    expect(play(2025).id).toBe(ranked[0])
  })

  it('is not remembered before the lookup has finished, or when it found nothing', () => {
    play(2025, { finished: false, hasLookup: true })
    const { stats } = year()
    expect(settleType(stats, {}, {}, DONE).remember).toBe(false)
    expect(store.size).toBe(0)
    expect(settleType(stats, null, {}, { finished: true, hasLookup: false }).remember).toBe(true)
  })

  it('lets the fallback repeat', () => {
    const stats = { ...year().stats, year: 2024 }
    const taken = Object.fromEntries(rankTypes(stats).map(({ id }, i) => [i, { id }]))
    expect(settleType(stats, null, taken, DONE).type.id).toBe('steady-regular')
  })

  it('shows a renamed persona under its new name, however it was saved', () => {
    store.set(KEY, JSON.stringify({ version: 1, years: { 2025: { id: 'final-girl', name: 'The Final Girl', rule: 'Made up' } } }))
    expect(loadTypes()[2025]).toEqual({ id: 'final-girl', name: 'The Horror Hound', rule: 'Made up' })
  })
  it('ignores damaged saves and personas that no longer exist', () => {
    store.set(KEY, JSON.stringify({ version: 1, years: { 2023: { id: 'gone', rule: 'x' }, 2024: null, 2025: { id: 'meet-cute', rule: 'r' } } }))
    expect(loadTypes()).toEqual({ 2025: { id: 'meet-cute', name: 'The Meet-Cute', rule: 'r' } })
    for (const text of ['{', 'null', '{"version":0,"years":{}}', '{"version":1}']) {
      store.set(KEY, text)
      expect(loadTypes()).toEqual({})
    }
  })
})
