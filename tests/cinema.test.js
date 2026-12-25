import { describe, expect, it } from 'vitest'
import { withPosters } from '../src/data/posters.js'
import { CINEMAS, MIXED, pickCinema } from '../src/stats/cinema.js'
import { getStats } from '../src/stats/getStats.js'
import { getCardText } from '../src/story/cardText.js'
import { getCards, getUnready } from '../src/story/cards.js'
import { CINEMA_PHOTOS } from '../src/story/cinemaPhotos.js'
import { genreNames } from '../server/genres.js'
import { makeFilms, makeViewer, toEntries } from './madeUpDiaries.js'

/** A diary and its lookup: each [count, genres] adds that many different films. */
function year(...groups) {
  const credits = []
  const answers = {}
  for (const [count, ...genres] of groups) {
    for (let i = 0; i < count; i++) {
      const title = `Made Up ${credits.length}`
      credits.push({ title, year: 2000 })
      answers[`${title.toLowerCase()}|2000`] = { genres, language: 'en' }
    }
  }
  // The same keys the app uses.
  return [credits, answers]
}
const pick = (...groups) => pickCinema(...year(...groups))

describe('pickCinema', () => {
  it.each([
    ['late-show', 'Horror'], ['late-show', 'Western'], ['palace', 'Romance'], ['palace', 'Music'], ['palace', 'History'],
    ['observatory', 'Science Fiction'], ['observatory', 'Fantasy'], ['rooftop', 'Animation'], ['rooftop', 'Family'],
    ['late-show', 'Crime'], ['late-show', 'Thriller'], ['late-show', 'Mystery'], ['library', 'Drama'],
    ['library', 'Documentary'], ['library', 'War'], ['library', 'TV Movie'], ['rooftop', 'Action'],
    ['rooftop', 'Adventure'], ['rooftop', 'Comedy'],
  ])('gives %s to a year of %s', (id, genre) => {
    expect(pick([20, genre])).toMatchObject({ id, genres: [genre] })
  })

  it('has every one of TMDB’s genres in one set, and a photo for each of the five cinemas', () => {
    const all = genreNames([28, 12, 16, 35, 80, 99, 18, 10751, 14, 36, 27, 10402, 9648, 10749, 878, 10770, 53, 10752, 37])
    expect(CINEMAS.flatMap(({ genres }) => genres).sort()).toEqual(all.sort())
    const places = ['late-show', 'library', 'observatory', 'palace', 'rooftop']
    expect(Object.keys(CINEMA_PHOTOS).sort()).toEqual(places)
    expect([...new Set([...CINEMAS.map(({ id }) => id), MIXED])].sort()).toEqual(places)
  })

  it('goes by how unusual a genre is, not by which there is most of', () => {
    expect(pick([10, 'Drama'], [8, 'Horror'], [2, 'Comedy']).id).toBe('late-show')
  })

  it('gives a year where nothing stands out the picture palace', () => {
    expect(pick([8, 'Drama'], [6, 'Comedy'], [4, 'Thriller'], [3, 'Action'], [3, 'Horror'], [3, 'Romance'], [3, 'Science Fiction']))
      .toEqual({ id: MIXED, reason: 'Your year had a bit of everything.', genres: [] })
  })

  it('says why in words that hold for the year', () => {
    expect(pick([12, 'Horror'], [8, 'Western']).reason).toBe('Horror and westerns ran your year.')
    expect(pick([10, 'Romance'], [8, 'Drama'], [6, 'Comedy']).reason).toBe('You picked romance far more than most.')
    expect(pick([10, 'Comedy'], [8, 'Drama'], [4, 'Action']).reason).toBe('You picked more comedy than most.')
    // No westerns, so none are named.
    expect(pick([20, 'Horror']).reason).toBe('Horror ran your year.')
  })

  it('lets a lot of a rare genre stand out by itself', () => {
    expect(pick([7, 'Western'], [15, 'Drama'], [10, 'Comedy'], [8, 'Thriller'], [8, 'Action'])).toMatchObject({ id: 'late-show', genres: ['Western'] })
  })

  it('names a second genre only when there is enough of it', () => {
    expect(pick([20, 'Drama'], [3, 'War']).genres).toEqual(['Drama'])
  })

  it('counts a film once however often it was watched', () => {
    const [credits, answers] = year([9, 'Horror'])
    expect(pickCinema([...credits, ...credits], answers)).toBeNull()
  })

  it('needs ten films with genres, and nine in ten found', () => {
    expect(pick([9, 'Horror'], [5])).toBeNull()
    expect(pick([10, 'Horror'])).not.toBeNull()
    const [credits, answers] = year([20, 'Horror'])
    const keys = Object.keys(answers)
    for (const key of keys.slice(0, 2)) answers[key] = null
    expect(pickCinema(credits, answers)).not.toBeNull()
    answers[keys[2]] = null
    expect(pickCinema(credits, answers)).toBeNull()
  })

  it('waits for every film to be looked up, so the answer is the same each time', () => {
    const [credits, answers] = year([20, 'Horror'])
    expect(pickCinema(credits, answers)).toEqual(pickCinema(credits, answers))
    delete answers[Object.keys(answers)[0]]
    expect(pickCinema(credits, answers)).toBeNull()
  })

  it('leaves TV shows out', () => {
    const [credits, answers] = year([9, 'Horror'], [3, 'Drama'])
    for (const key of Object.keys(answers).slice(9)) answers[key] = { genres: [], isShow: true }
    expect(pickCinema(credits, answers)).toBeNull()
  })

  it('always names genres the year really has more of than usual', () => {
    const films = makeFilms(2025)
    for (let seed = 0; seed < 200; seed++) {
      const { rows, details } = makeViewer(seed, films, 2025)
      const stats = getStats(toEntries(rows), 2025)
      const cinema = pickCinema(stats.credits, details)
      if (!cinema) continue
      const list = Object.values(details).filter((film) => film.genres.length)
      for (const genre of cinema.genres) expect(list.filter((film) => film.genres.includes(genre)).length).toBeGreaterThanOrEqual(3)
      if (cinema.reason.includes('ran your year')) {
        expect(list.filter((film) => film.genres.some((genre) => cinema.genres.includes(genre))).length).toBeGreaterThanOrEqual(list.length / 2)
      }
    }
  }, 30_000) // 200 viewers: about 1 s alone, over the 5 s default on a busy computer
})

describe('the cinema slide', () => {
  const films = makeFilms(2025)
  const { rows, details } = makeViewer(1, films, 2025, { count: 40 })
  const base = getStats(toEntries(rows), 2025, details)
  const ids = (stats) => getCards(stats).map(({ id }) => id)

  it('comes right before the persona', () => {
    const cards = ids(withPosters(base, details))
    expect(cards.indexOf('cinema')).toBe(cards.indexOf('type') - 1)
  })

  it('holds its place while films are looked up, and is passed over if still not ready', () => {
    const stats = withPosters(base, {})
    const cards = getCards(stats)
    const at = cards.findIndex(({ id }) => id === 'cinema')
    expect(getUnready(cards, stats)).toContain(at)
  })

  it('is left out without a lookup or when it failed', () => {
    expect(ids(base)).not.toContain('cinema')
    expect(ids(withPosters(base, Object.fromEntries(Object.keys(details).map((key) => [key, null]))))).not.toContain('cinema')
  })

  it('has its words', () => {
    const cinema = { id: 'palace', reason: 'You picked more romance than most.', genres: ['Romance'] }
    expect(getCardText('cinema', { cinema })).toEqual({
      kicker: 'Your year belongs in', title: 'A velvet picture palace',
      subtitle: cinema.reason, joke: 'Bring tissues. Share your popcorn.',
    })
    expect(getCardText('cinema', { cinema: { ...cinema, genres: ['History'] } }).joke).not.toContain('tissues')
  })

  it('promises laughing on the rooftop only to a year of comedy', () => {
    const joke = (genre) => getCardText('cinema', { cinema: { id: 'rooftop', reason: '', genres: [genre] } }).joke
    expect(joke('Comedy')).toContain('laughing')
    expect(joke('Action')).not.toContain('laughing')
  })
})
