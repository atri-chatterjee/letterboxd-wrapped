import { describe, expect, it } from 'vitest'
import { withPosters } from '../src/data/posters.js'
import { getHotTakeLine, pickHotTake } from '../src/stats/hotTake.js'
import { getStats } from '../src/stats/getStats.js'
import { getCardText } from '../src/story/cardText.js'
import { getCards } from '../src/story/cards.js'
import { getStars } from '../src/story/designs/HotTake.jsx'
import { diary } from './helpers.js'

const film = (title, rating) => ({ title, year: 2020, rating })
const answer = (average, votes = 500, more) => ({ poster: 'p.jpg', average, votes, ...more })
const pick = (films, answers) => pickHotTake(films, Object.fromEntries(Object.entries(answers).map(([title, value]) => [`${title.toLowerCase()}|2020`, value])))

describe('pickHotTake', () => {
  it('takes the largest gap, in either direction', () => {
    expect(pick([film('A', 4), film('B', 1)], { A: answer(5), B: answer(8) })).toMatchObject({ film: { title: 'B', poster: 'p.jpg' }, rating: 1, everyone: 4 })
  })
  it("halves TMDB's average to the nearest half star", () => {
    for (const [average, stars] of [[5.4, 2.5], [5.5, 3], [6.9, 3.5]]) {
      expect(pick([film('A', 5)], { A: answer(average) }).everyone).toBe(stars)
    }
  })
  it('gives a tie to the film with more votes', () => {
    expect(pick([film('A', 5), film('B', 5)], { A: answer(5, 300), B: answer(5, 900) }).film.title).toBe('B')
  })
  it('needs a poster, 200 votes, a gap of 1 star and a film', () => {
    const cases = [answer(5, 199), answer(5, 500, { poster: null }), answer(5, 500, { isShow: true }), answer(null), answer(8.6), null]
    for (const value of cases) expect(pick([film('A', 5)], { A: value })).toBeNull()
    expect(pick([film('A', 5)], {})).toBeNull()
    expect(pick([film('A', 5)], { A: answer(8, 200) })).not.toBeNull()
  })
})

describe('the hottest take card', () => {
  const stats = getStats(diary(['A', 'B', 'C'].map((title, i) => [`2026-0${i + 1}-01`, title, '2020', '5'])), 2026)
  const ids = (value) => getCards(value).map(({ id }) => id)
  const found = (average) => ({ poster: 'p.jpg', genres: [], average, votes: 500 })

  it('comes between the ratings and the top films', () => {
    const cards = ids({ ...withPosters(stats, { 'a|2020': found(5) }), topReleases: stats.rankedFilms })
    expect(cards.filter((id) => id !== 'guess').slice(cards.indexOf('ratings'), cards.indexOf('ratings') + 3)).toEqual(['ratings', 'hot-take', 'top-films'])
  })
  it('is left out without a lookup, or when nothing qualifies', () => {
    expect(ids(stats)).not.toContain('hot-take')
    const all = Object.fromEntries(['a', 'b', 'c'].map((title) => [`${title}|2020`, found(9.6)]))
    expect(ids(withPosters(stats, all))).not.toContain('hot-take')
  })
  it('keeps its place while films are being looked up', () => {
    expect(ids(withPosters(stats, {}))).toContain('hot-take')
  })
  it('has words and stars', () => {
    const text = getCardText('hot-take', withPosters(stats, { 'a|2020': found(5) }))
    expect(text).toMatchObject({ title: 'Your hottest take', film: { title: 'A' }, subtitle: 'You loved it. Most people did not.' })
    expect([getStars(5), getStars(2.5), getStars(0.5)]).toEqual(['★★★★★', '★★½', '½'])
  })
  it('words the line by direction and size of the gap', () => {
    const lines = [[5, 2.5], [3.5, 1.5], [4, 3], [1, 4], [0.5, 2.5], [2.5, 3.5]].map(([rating, everyone]) => getHotTakeLine({ rating, everyone }))
    expect(new Set(lines).size).toBe(6)
  })
})
