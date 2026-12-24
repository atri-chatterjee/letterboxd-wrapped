import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { clearDiary, loadDiary, saveDiary } from '../src/data/savedDiary.js'
import { getStats } from '../src/stats/getStats.js'
import { diary } from './helpers.js'

const KEY = 'letterboxd-wrapped-diary'
const ENTRIES = diary([
  ['2025-12-31', 'Amélie, Again', '2001', '4.5'],
  ['2026-01-02', 'Second', '2020', '', 'Yes'],
  ['2026-01-02', 'First', '', '3'],
  ['2026-01-05', 'Amélie, Again', '2001', '5'],
])

let saved
beforeEach(() => {
  saved = new Map()
  vi.stubGlobal('localStorage', {
    getItem: (key) => saved.get(key) ?? null,
    setItem: (key, value) => void saved.set(key, value),
    removeItem: (key) => void saved.delete(key),
  })
})
afterEach(() => vi.unstubAllGlobals())

describe('saved diary', () => {
  it('starts empty', () => {
    expect(loadDiary()).toBeNull()
  })

  it('gives the same films and stats after a reload', () => {
    saveDiary(ENTRIES)
    const loaded = loadDiary()
    expect(loaded.map(({ id, uri, ...entry }) => entry)).toEqual(ENTRIES.map(({ id, uri, ...entry }) => entry))
    for (const year of [2025, 2026]) {
      const [before, after] = [getStats(ENTRIES, year), getStats(loaded, year)]
      expect({ ...after, credits: after.credits.map(({ id, ...film }) => film) })
        .toEqual({ ...before, credits: before.credits.map(({ id, ...film }) => film) })
    }
  })

  it('saves only what the app needs', () => {
    saveDiary(ENTRIES)
    expect(JSON.parse(saved.get(KEY)).rows[0]).toEqual(['Amélie, Again', 2001, 4.5, false, '2025-12-31'])
    expect(saved.get(KEY)).not.toMatch(/boxd\.it/)
  })

  it('forgets the diary when cleared', () => {
    saveDiary(ENTRIES)
    clearDiary()
    expect(saved.size).toBe(0)
    expect(loadDiary()).toBeNull()
  })

  const good = ['A', 2020, 4, false, '2026-01-01']
  it.each([
    ['broken JSON', '{"version":1,"rows":[['],
    ['null', 'null'],
    ['no version', JSON.stringify({ rows: [good] })],
    ['another version', JSON.stringify({ version: 2, rows: [good] })],
    ['no rows', JSON.stringify({ version: 1 })],
    ['an empty diary', JSON.stringify({ version: 1, rows: [] })],
    ['rows that are not a list', JSON.stringify({ version: 1, rows: 'abc' })],
    ['a missing row', JSON.stringify({ version: 1, rows: [good, null] })],
    ['a missing title', JSON.stringify({ version: 1, rows: [['', 2020, 4, false, '2026-01-01']] })],
    ['a bad year', JSON.stringify({ version: 1, rows: [['A', '2020', 4, false, '2026-01-01']] })],
    ['a bad rating', JSON.stringify({ version: 1, rows: [['A', 2020, 9, false, '2026-01-01']] })],
    ['a bad date', JSON.stringify({ version: 1, rows: [good, ['A', 2020, 4, false, '2026-02-30']] })],
  ])('drops a save with %s', (_, text) => {
    saved.set(KEY, text)
    expect(loadDiary()).toBeNull()
    expect(saved.size).toBe(0)
  })

  it('does not bring back an older diary when saving fails', () => {
    saveDiary(ENTRIES)
    localStorage.setItem = () => { throw new DOMException('full', 'QuotaExceededError') }
    expect(() => saveDiary(ENTRIES.slice(0, 1))).not.toThrow()
    expect(loadDiary()).toBeNull()
  })

  it('copes with storage that is blocked', () => {
    vi.stubGlobal('localStorage', new Proxy({}, { get() { throw new DOMException('blocked', 'SecurityError') } }))
    expect(() => saveDiary(ENTRIES)).not.toThrow()
    expect(loadDiary()).toBeNull()
    expect(() => clearDiary()).not.toThrow()
  })
})
