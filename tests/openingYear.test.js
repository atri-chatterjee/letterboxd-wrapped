import { describe, expect, it } from 'vitest'
import { getOpeningYear } from '../src/stats/getStats.js'
import { diary } from './helpers.js'

const of = (...dates) => diary(dates.map((date, i) => [date, `Film ${i}`]))
/** Noon on a day of the viewer's own calendar. */
const on = (year, month, day, hour = 12) => new Date(year, month - 1, day, hour)

describe('the year that opens', () => {
  const both = of('2026-03-01', '2026-12-30', '2027-01-01') // one film in the new year

  it('is the year before all through January', () => {
    for (const today of [on(2027, 1, 1, 0), on(2027, 1, 31, 23)]) expect(getOpeningYear(both, today)).toBe(2026)
  })
  it('is the newest before January and from February 1', () => {
    expect(getOpeningYear(of('2025-05-01', '2026-05-01'), on(2026, 12, 31, 23))).toBe(2026)
    expect(getOpeningYear(both, on(2027, 2, 1, 0))).toBe(2027)
  })
  it('is the newest when there is only the new year, or a gap before it', () => {
    expect(getOpeningYear(of('2027-01-01'), on(2027, 1, 15))).toBe(2027)
    expect(getOpeningYear(of('2025-05-01', '2027-01-01'), on(2027, 1, 15))).toBe(2027)
  })
  it('is the newest when the diary has nothing from the current year', () => {
    expect(getOpeningYear(of('2024-05-01', '2025-05-01'), on(2027, 1, 15))).toBe(2025)
    expect(getOpeningYear(of('2025-05-01', '2026-05-01'), on(2027, 1, 15))).toBe(2026)
  })
})
