import { describe, expect, it } from 'vitest'
import { withPosters } from '../src/data/posters.js'
import { pickHotTake } from '../src/stats/hotTake.js'
import { getStats } from '../src/stats/getStats.js'
import { getCardText } from '../src/story/cardText.js'
import { getCards } from '../src/story/cards.js'
import { getStars } from '../src/story/designs/RatingsAndTake.jsx'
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

describe('the rating and hottest take card', () => {
  const stats = getStats(diary(['A', 'B', 'C'].map((title, i) => [`2026-0${i + 1}-01`, title, '2020', '5'])), 2026)
  const ids = (value) => getCards(value).map(({ id }) => id)
  const found = (average) => ({ poster: 'p.jpg', genres: [], average, votes: 500 })
  const take = (value) => getCardText('ratings', value).take

  it('comes once, between the streak and the tickets', () => {
    const cards = ids({ ...withPosters(stats, { 'a|2020': found(5) }), topReleases: stats.rankedFilms }).filter((id) => id !== 'guess')
    expect(cards.filter((id) => id === 'ratings')).toHaveLength(1)
    expect(cards[cards.indexOf('ratings') + 1]).toBe('tickets')
    expect(cards).not.toContain('hot-take')
  })
  it('has the average alone without a lookup, or when nothing qualifies', () => {
    const all = Object.fromEntries(['a', 'b', 'c'].map((title) => [`${title}|2020`, found(9.6)]))
    for (const value of [stats, withPosters(stats, {}), withPosters(stats, all)]) {
      expect(ids(value)).toContain('ratings')
      expect(take(value) ?? null).toBeNull()
    }
  })
  it('shows with a single rating, and not at all with none', () => {
    const of = (rating) => getStats(diary([['2026-01-01', 'A', '2020', rating]]), 2026)
    expect(ids(of('4'))).toContain('ratings')
    expect(ids(of(''))).not.toContain('ratings')
  })
  it('has words and stars', () => {
    const value = withPosters(stats, { 'a|2020': found(5) })
    expect(getCardText('ratings', value)).toMatchObject({ title: '5 stars', subtitle: 'Your average rating.', take: { title: 'A', subtitle: 'Your hottest take.' } })
    expect([getStars(5), getStars(2.5), getStars(0.5)]).toEqual(['★★★★★', '★★½', '½'])
  })
})
