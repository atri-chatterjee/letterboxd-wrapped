import { describe, expect, it } from 'vitest'
import { isSpecial } from '../server/specials.js'

const COMEDY = 35, DOCUMENTARY = 99, TV_MOVIE = 10770
const STAND_UP = 9716, TV_SPECIAL = 264598, VARIETY = 194610, REUNION = 9824, HOLIDAY = 65

/** A made-up answer from TMDB. */
const movie = ({ title = 'Made Up', genres = [], keywords = [], lead = ['Ann Lee', 'Jo'], runtime = 90, cinemas = [] }) => ({
  title,
  runtime,
  genres: genres.map((id) => ({ id })),
  keywords: { keywords: keywords.map((id) => ({ id })) },
  credits: { cast: lead ? [{ name: lead[0], character: lead[1], order: 0 }] : [] },
  release_dates: { results: cinemas.map((code) => ({ iso_3166_1: code, release_dates: [{ type: 3 }] })) },
})
const self = ['Ann Lee', 'Self']

describe('telling specials from films', () => {
  it.each([
    ['stand-up by its keyword', { keywords: [STAND_UP], lead: self }],
    ['stand-up named in the title', { title: 'Ann Lee: Loud', genres: [COMEDY], lead: self }],
    ['stand-up shown in cinemas in one other country', { keywords: [STAND_UP], lead: self, cinemas: ['RO'] }],
    ['a TV special', { keywords: [TV_SPECIAL] }],
    ['a star as themselves in a TV comedy', { genres: [TV_MOVIE, COMEDY], lead: ['Ann Lee', 'Ann Lee'] }],
    ['a variety show', { genres: [TV_MOVIE], keywords: [VARIETY] }],
    ['a short holiday special', { genres: [TV_MOVIE], keywords: [HOLIDAY], runtime: 25 }],
    ['a reunion', { genres: [DOCUMENTARY], keywords: [REUNION], lead: self }],
  ])('leaves out %s', (_, given) => expect(isSpecial(movie(given))).toBe(true))

  it.each([
    ['a film made for TV', { genres: [TV_MOVIE], lead: ['Ann Lee', 'David'] }],
    ['a long TV holiday film', { genres: [TV_MOVIE, COMEDY], keywords: [HOLIDAY], runtime: 84 }],
    ['a film about a comedian', { genres: [COMEDY], keywords: [STAND_UP] }],
    ['stand-up shown in US cinemas', { keywords: [STAND_UP], lead: self, cinemas: ['US'] }],
    ['a documentary about someone', { title: 'Ann Lee: A Life', genres: [DOCUMENTARY], lead: self }],
    ['a fictional reunion', { genres: [COMEDY], keywords: [REUNION] }],
    ['a film with nothing known', { lead: null }],
  ])('keeps %s', (_, given) => expect(isSpecial(movie(given))).toBe(false))

  it('keeps an answer with no fields at all', () => expect(isSpecial({})).toBe(false))
})
