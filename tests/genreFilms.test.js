import { describe, expect, it } from 'vitest'
import { genreNames } from '../server/genres.js'
import { pickGenreFilms } from '../src/stats/genreFilms.js'

const film = (title, rating, ...genres) => ({ title, rating, genres })
const pick = (...films) => pickGenreFilms(films).map(({ genre, film: { title } }) => `${genre}: ${title}`)

describe('pickGenreFilms', () => {
  it('uses each film once, and the next best for its other genres', () => {
    expect(pick(film('A', 5, 'Drama', 'Crime'), film('B', 4, 'Drama'), film('C', 3, 'Crime')))
      .toEqual(['Crime: A', 'Drama: B'])
  })
  it('moves films along a chain when that fills one more genre', () => {
    expect(pick(film('A', 5, 'Drama', 'Crime'), film('B', 4, 'Drama', 'War'), film('C', 3, 'Drama'), film('D', 2, 'War')))
      .toEqual(['Crime: A', 'War: B', 'Drama: C'])
  })
  it('leaves out films without genres, and copes with none at all', () => {
    expect(pick(film('A', 5), film('B', 4, 'War'))).toEqual(['War: B'])
    expect(pickGenreFilms([])).toEqual([])
  })
  it('fills the most genres with the best ratings, compared with trying everything', () => {
    let seed = 7
    const random = (max) => (seed = (seed * 1103515245 + 12345) % 2147483648) % max
    const names = ['Action', 'Comedy', 'Crime', 'Drama', 'War']
    const best = (films, taken = new Set(), at = 0) => {
      if (at === films.length) return [0, 0]
      const options = [best(films, taken, at + 1)]
      for (const genre of films[at].genres) {
        if (taken.has(genre)) continue
        const [count, total] = best(films, new Set([...taken, genre]), at + 1)
        options.push([count + 1, total + films[at].rating])
      }
      return options.reduce((a, b) => (b[0] > a[0] || (b[0] === a[0] && b[1] > a[1]) ? b : a))
    }
    for (let round = 0; round < 150; round += 1) {
      const films = Array.from({ length: 1 + random(7) }, (_, i) =>
        film(`F${i}`, (1 + random(10)) / 2, ...names.filter(() => random(3) === 0))).sort((a, b) => b.rating - a.rating)
      const picked = pickGenreFilms(films)
      expect([picked.length, picked.reduce((sum, item) => sum + item.film.rating, 0)]).toEqual(best(films))
      expect(new Set(picked.map((item) => item.film)).size).toBe(picked.length)
      expect(picked.every((item) => item.film.genres.includes(item.genre))).toBe(true)
      expect(pickGenreFilms(films)).toEqual(picked)
    }
  })
})

describe('genreNames', () => {
  it('names known genres and ignores anything else', () => {
    expect(genreNames([878, 53, 1])).toEqual(['Science Fiction', 'Thriller'])
    expect(genreNames(undefined)).toEqual([])
  })
})
