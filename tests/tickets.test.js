import { describe, expect, it } from 'vitest'
import { withPosters } from '../src/data/posters.js'
import { getStats } from '../src/stats/getStats.js'
import { getCards, getUnready } from '../src/story/cards.js'
import { getCardText, getTease } from '../src/story/cardText.js'
import { getStubs, getTickets, withFive } from '../src/story/tickets.js'
import { diary } from './helpers.js'

/** Films A to G of 2026, a month apart, A rated best. */
const rows = (titles = ['A', 'B', 'C', 'D', 'E', 'F', 'G']) =>
  titles.map((title, i) => [`2026-0${i + 1}-05`, title, '2026', String(5 - i * 0.5)])

function statsFor(list, more = {}, pending = []) {
  const entries = diary(list)
  const posters = Object.fromEntries(entries.filter((entry) => !pending.includes(entry.title))
    .map((entry) => [entry.filmKey, { poster: `${entry.title}.jpg`, genres: [], released: entry.year, ...more[entry.title] }]))
  return withPosters(getStats(entries, 2026), posters)
}
const ids = (stats) => getCards(stats).map(({ id }) => id)
const titles = (stats) => getTickets(stats).map(({ title }) => title)

describe('the tickets', () => {
  it('are the first five of the top 10, numbered, just before it', () => {
    const stats = statsFor(rows())
    expect(titles(stats)).toEqual(['A', 'B', 'C', 'D', 'E'])
    expect(getTickets(stats).map(({ rank }) => rank)).toEqual([1, 2, 3, 4, 5])
    const list = ids(stats)
    expect(list[list.indexOf('tickets') + 1]).toBe('top-films')
  })
  it('take the next film when one has no poster', () => {
    expect(titles(statsFor(rows(), { B: { poster: null } }))).toEqual(['A', 'C', 'D', 'E', 'F'])
  })
  it('use what there is down to three', () => {
    expect(titles(statsFor(rows(['A', 'B', 'C'])))).toEqual(['A', 'B', 'C'])
    expect(ids(statsFor(rows(['A', 'B'])))).not.toContain('tickets')
    expect(ids(getStats(diary(rows()), 2026))).not.toContain('tickets') // no lookup
  })
  it('wait for every poster', () => {
    const stats = statsFor(rows(), {}, ['B'])
    const cards = getCards(stats)
    expect(getTickets(stats)).toEqual([])
    expect(getUnready(cards, stats)).toContain(cards.findIndex(({ id }) => id === 'tickets'))
  })
  it('are teased, as the rewatches are', () => {
    expect(getTease('tickets', statsFor(rows()))).toBe('Five films stayed with you.')
    expect(getTease('tickets', statsFor(rows(['A', 'B', 'C'])))).toBe('Three films stayed with you.')
    expect(getTease('rewatches', statsFor([...rows(), ['2026-08-01', 'A', '2026', '5', 'Yes']]))).toBe("One film wouldn't let you go.")
    expect(getTease('total', statsFor(rows()))).toBeNull()
    expect(getCardText('tickets', statsFor(rows())).title).toBe('Your top five')
  })
})

describe('the stubs behind number 1', () => {
  it('burst the same way every time', () => {
    expect(getStubs()).toHaveLength(34)
    expect(getStubs()).toEqual(getStubs())
  })

  it('are all gone by the time the ticket settles, and fall after flying out', () => {
    for (const { delay, y, y2, width } of getStubs()) {
      expect(delay).toBeGreaterThanOrEqual(0.72)
      expect(delay + 1.2).toBeLessThanOrEqual(2)
      expect(y2).toBeGreaterThan(y)
      expect(width).toBeLessThan(0.25)
    }
  })
})

describe('withFive', () => {
  const titles = (films) => films.map((film) => film.title)

  it('puts the five already shown first in the top films, whatever is known since', () => {
    const stats = statsFor(rows())
    const without = { ...stats, topReleases: stats.topReleases.slice(1) } // number 1 turned out to be a special
    const kept = withFive(without, stats.topReleases.slice(0, 5))
    expect(titles(kept.topReleases)).toEqual(['A', 'B', 'C', 'D', 'E', 'F', 'G'])
    expect(titles(getTickets(kept))).toEqual(['A', 'B', 'C', 'D', 'E'])
  })

  it('changes nothing when they still agree, or nothing has been shown', () => {
    const stats = statsFor(rows())
    expect(withFive(stats, null)).toBe(stats)
    expect(withFive(stats, stats.topReleases.slice(0, 5))).toBe(stats)
    expect(withFive(null, [])).toBeNull()
  })
})
