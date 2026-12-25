import { existsSync, readdirSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { ALL_COUNTRIES, countryOf } from '../server/country.js'
import { pickCountries } from '../src/stats/countries.js'
import { getCards, getUnready } from '../src/story/cards.js'
import { countryName, layFlags } from '../src/story/countries.js'
import { FLAG_HEIGHTS } from '../src/story/flagHeights.js'
import { getStats } from '../src/stats/getStats.js'
import { diary } from './helpers.js'

const movie = (original_language, origin = [], made = []) =>
  ({ original_language, origin_country: origin, production_countries: made.map((iso_3166_1) => ({ iso_3166_1 })) })

describe('the country a film counts for', () => {
  it.each([
    ['a language of one country, wherever it was made', movie('ja', ['US'], ['US']), 'JP'],
    ['French, always France', movie('fr', ['CA'], ['CA']), 'FR'],
    ['the origin among a language’s countries', movie('es', ['MX'], ['ES', 'MX']), 'MX'],
    ['else the production among them', movie('en', ['DE'], ['DE', 'GB']), 'GB'],
    ['else the best-known film country', movie('es', ['FR'], ['FR']), 'ES'],
    ['never a country where it isn’t spoken', movie('pt', ['FR'], ['DE']), 'BR'],
    ['Cantonese', movie('cn'), 'HK'],
    ['Tswana', movie('tn', ['ZA']), 'ZA'],
    ['no language', movie('xx', ['US']), null],
    ['nothing at all', {}, null],
  ])('%s', (_, given, country) => expect(countryOf(given)).toBe(country))

  it('has a flag, a shape and a name for every country it can give, and no other flag', () => {
    const files = readdirSync('public/flags').filter((file) => file.endsWith('.webp'))
    expect(files.sort()).toEqual(ALL_COUNTRIES.map((code) => `${code.toLowerCase()}.webp`))
    expect(Object.keys(FLAG_HEIGHTS).sort()).toEqual(ALL_COUNTRIES)
    for (const code of ALL_COUNTRIES) expect(countryName(code), code).not.toBe(code)
    expect(existsSync('public/flags/SOURCES.md')).toBe(true)
  })
})

describe('the year’s countries', () => {
  const credits = ['A', 'B', 'B', 'C', 'D'].map((title, i) => ({ title, year: 2025, rating: null, watchedDate: `2025-01-0${i + 1}` }))
  const answer = (country) => ({ id: 1, directors: [], ...(country && { country }) })
  const posters = { 'a|2025': answer('FR'), 'b|2025': answer('US'), 'c|2025': answer('US'), 'd|2025': { isShow: true } }

  it('counts each film once, most films first, without TV shows', () => {
    expect(pickCountries(credits, posters)).toEqual([{ code: 'US', count: 2 }, { code: 'FR', count: 1 }])
    expect(pickCountries(credits, { ...posters, 'a|2025': answer(), 'b|2025': { poster: null } })).toEqual([{ code: 'US', count: 1 }])
  })

  // Twenty films, half French and half American; the first `failed` of them have no answer.
  const many = Array.from({ length: 20 }, (_, i) => ({ title: `F${i}`, year: 2025, rating: null, watchedDate: '2025-02-01' }))
  const answers = (failed, miss) => Object.fromEntries(many.map((_, i) => [`f${i}|2025`, i < failed ? miss : answer(i % 2 ? 'US' : 'FR')]))

  it('leaves a film whose lookup failed out of the count, up to one in ten', () => {
    expect(pickCountries(many, answers(2, null))).toEqual([{ code: 'FR', count: 9 }, { code: 'US', count: 9 }])
    const found = Object.fromEntries(many.map((_, i) => [`f${i}|2025`, null]))
    expect(pickCountries(many, answers(2, { id: 5 }), found)).toHaveLength(2) // its details failed
  })

  it('gives no number when more than one film in ten failed', () => {
    expect(pickCountries(many, answers(3, null))).toBeNull()
    const found = Object.fromEntries(many.map((_, i) => [`f${i}|2025`, null]))
    expect(pickCountries(many, answers(3, { id: 5 }), found)).toBeNull()
  })

  it('passes over the slide while the lookups are not finished', () => {
    const stats = getStats(diary([['2025-01-01', 'A', 2025], ['2025-01-02', 'B', 2025]]), 2025)
    const waiting = { ...stats, countries: null, countriesPending: true }
    const cards = getCards(waiting)
    const at = cards.findIndex(({ id }) => id === 'countries')
    expect(at).toBeGreaterThan(0)
    expect(getUnready(cards, waiting)).toContain(at)
  })

  it('has its slide between the cinema and the persona, with two countries or more', () => {
    const stats = getStats(diary([['2025-01-01', 'A', 2025], ['2025-01-02', 'B', 2025]]), 2025)
    const ids = (countries) => getCards({ ...stats, countries, cinema: {}, moviegoerType: {} }).map(({ id }) => id)
    const both = ids([{ code: 'US', count: 1 }, { code: 'FR', count: 1 }])
    expect(both.slice(both.indexOf('cinema'), both.indexOf('type') + 1)).toEqual(['cinema', 'countries', 'type'])
    expect(ids([{ code: 'US', count: 2 }])).not.toContain('countries')
    expect(ids(null)).not.toContain('countries')
  })
})

describe('the wall of flags', () => {
  it.each([2, 3, 7, 20, 35, 80])('fits %i flags, larger for more films', (count) => {
    const flags = Array.from({ length: count }, (_, i) => ({ count: count - i, ratio: i % 2 ? 2 : 1.5 }))
    for (const box of [{ width: 358, height: 420 }, { width: 370, height: 300 }, { width: 1300, height: 560 }]) {
      const rows = layFlags(flags, box, 9)
      const sizes = rows.flat()
      expect(sizes).toHaveLength(count)
      for (const row of rows) expect(row.reduce((sum, flag) => sum + flag.width, 9 * (row.length - 1))).toBeLessThanOrEqual(box.width)
      expect(rows.reduce((sum, row) => sum + Math.max(...row.map((flag) => flag.height)), 9 * (rows.length - 1))).toBeLessThanOrEqual(box.height)
      const areas = sizes.map(({ width, height }) => width * height)
      expect(areas).toEqual(areas.toSorted((a, b) => b - a))
      expect(Math.min(...sizes.map(({ width }) => width))).toBeGreaterThan(20)
    }
  })
})
