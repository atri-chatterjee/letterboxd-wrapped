import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { clearFilms, loadFilms, saveFilms } from '../src/data/savedFilms.js'

const KEY = 'letterboxd-wrapped-films'
const NOW = Date.UTC(2026, 11, 23)
const DAY = 24 * 60 * 60 * 1000
const HEAT = { poster: 'https://image.tmdb.org/t/p/w342/heat.jpg', genres: ['Crime'], language: 'en', average: 7.9, votes: 7000 }
const UNKNOWN = { poster: null, genres: [], language: null, average: null, votes: null }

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

describe('saved films', () => {
  it('gives answers back as they were, and adds new ones', () => {
    saveFilms({ 'heat|1995': HEAT, 'nowhere|2020': UNKNOWN }, NOW)
    saveFilms({ 'chernobyl|2019': { poster: null, genres: [], isShow: true } }, NOW + DAY)
    expect(loadFilms(NOW + DAY)).toEqual({
      'heat|1995': HEAT, 'nowhere|2020': UNKNOWN, 'chernobyl|2019': { ...UNKNOWN, isShow: true },
    })
  })

  it('keeps the release year TMDB gave, so the film still counts next time', () => {
    saveFilms({ 'late one|2025': { ...HEAT, released: 2026 } }, NOW)
    expect(loadFilms(NOW)['late one|2025'].released).toBe(2026)
  })

  it('does not keep failed lookups, or answers without every field', () => {
    saveFilms({ 'heat|1995': null, 'jaws|1975': { poster: null, genres: [] } }, NOW)
    expect(store.size).toBe(0)
  })

  it('forgets each film after 30 days', () => {
    saveFilms({ 'heat|1995': HEAT }, NOW)
    saveFilms({ 'nowhere|2020': UNKNOWN }, NOW + 20 * DAY)
    expect(Object.keys(loadFilms(NOW + 29 * DAY))).toHaveLength(2)
    expect(Object.keys(loadFilms(NOW + 31 * DAY))).toEqual(['nowhere|2020'])
    expect(loadFilms(NOW - DAY)).toEqual({}) // a clock that was wrong
  })

  it('leaves out damaged films, and drops a save it cannot read', () => {
    saveFilms({ 'heat|1995': HEAT }, NOW)
    const save = JSON.parse(store.get(KEY))
    const row = save.films['heat|1995']
    const damaged = [null, 'x', [], row.with(1, 'https://evil.test/a.jpg'), row.with(2, 'Crime'), row.with(4, '7'), row.with(6, 1)]
    damaged.forEach((bad, i) => { save.films[`bad ${i}|2020`] = bad })
    store.set(KEY, JSON.stringify(save))
    expect(loadFilms(NOW)).toEqual({ 'heat|1995': HEAT })

    for (const text of ['{', 'null', '[]', '{"version":0,"films":{}}', '{"version":1,"films":[]}', '{"version":1}']) {
      store.set(KEY, text)
      expect(loadFilms(NOW)).toEqual({})
      expect(store.size).toBe(0)
    }
  })

  it('can be cleared, and copes with blocked storage', () => {
    saveFilms({ 'heat|1995': HEAT }, NOW)
    clearFilms()
    expect(store.size).toBe(0)
    const blocked = () => { throw new Error('blocked') }
    vi.stubGlobal('localStorage', { getItem: blocked, setItem: blocked, removeItem: blocked })
    expect(() => { saveFilms({ 'heat|1995': HEAT }, NOW); clearFilms() }).not.toThrow()
    expect(loadFilms(NOW)).toEqual({})
  })
})

it('remembers that a film is a special', () => {
  const special = { ...HEAT, id: 1, directors: [], runtime: 60, cast: [], countries: [], special: true }
  saveFilms({ 'hour|2025': special }, NOW)
  expect(loadFilms(NOW)['hour|2025']).toEqual(special)
})
