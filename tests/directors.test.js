import { afterEach, describe, expect, it, vi } from 'vitest'
import { createPostersEndpoint } from '../server/postersPlugin.js'
import { createFilmFinder } from '../server/tmdb.js'
import { fetchDetails, pickDirector, rankDirectors } from '../src/data/directors.js'
import { loadFilms, saveDetails, saveFilms } from '../src/data/savedFilms.js'
import { getCards, getUnready } from '../src/story/cards.js'
import { getCardText } from '../src/story/cardText.js'
import { getStats } from '../src/stats/getStats.js'
import { diary } from './helpers.js'

const PHOTO = (name) => `https://image.tmdb.org/t/p/h632/${name}.jpg`
const ada = { id: 1, name: 'Ada', photo: PHOTO('ada') }
const bo = { id: 2, name: 'Bo', photo: PHOTO('bo') }
const credit = (title, rating = 3, watchedDate = '2025-01-01') => ({ title, year: 2000, rating, watchedDate })
const key = (title) => `${title.toLowerCase()}|2000`
const answers = (rows) => Object.fromEntries(Object.entries(rows).map(([title, directors], i) =>
  [key(title), { poster: `https://image.tmdb.org/t/p/w342/${title}.jpg`, id: i + 1, directors }]))

afterEach(() => vi.unstubAllGlobals())

describe('ranking directors', () => {
  const names = (credits, byTitle) =>
    rankDirectors(credits, Object.fromEntries(Object.entries(byTitle).map(([title, list]) => [key(title), list]))).map((one) => one.name)

  it('goes by different films, then average rating, then latest watch', () => {
    expect(names([credit('A', 1), credit('B', 1), credit('C', 1), credit('D', 5), credit('E', 5)],
      { A: [ada], B: [ada], C: [ada], D: [bo], E: [bo] })).toEqual(['Ada', 'Bo'])
    expect(names([credit('A', 3), credit('B', 3), credit('C', 5), credit('D', 4)],
      { A: [ada], B: [ada], C: [bo], D: [bo] })).toEqual(['Bo', 'Ada'])
    expect(names([credit('A', 3, '2025-09-01'), credit('B', 3), credit('C', 3), credit('D', 3, '2025-05-01')],
      { C: [ada], D: [ada], A: [bo], B: [bo] })).toEqual(['Bo', 'Ada'])
  })

  it('averages only the rated films, and puts a director with no ratings last in a tie', () => {
    expect(names([credit('A', 4), credit('B', null), credit('C', 3), credit('D', 3)],
      { A: [ada], B: [ada], C: [bo], D: [bo] })).toEqual(['Ada', 'Bo'])
    expect(names([credit('A', null, '2025-09-01'), credit('B', null), credit('C', 0.5), credit('D', null)],
      { A: [ada], B: [ada], C: [bo], D: [bo] })).toEqual(['Bo', 'Ada'])
  })

  it('counts a film seen twice once, needs two films, and counts each co-director', () => {
    expect(names([credit('A'), credit('A', 4, '2025-02-02')], { A: [ada] })).toEqual([])
    expect(names([credit('A'), credit('B')], { A: [ada, bo], B: [ada, bo] })).toEqual(['Ada', 'Bo'])
  })
})

describe('the director of the year', () => {
  const credits = [credit('A', 5), credit('B', 5), credit('C', 5), credit('D'), credit('E')]
  const noPhoto = { ...ada, photo: null }
  const posters = answers({ A: [noPhoto], B: [noPhoto], C: [noPhoto], D: [bo], E: [bo] })

  it('passes over one without a photo, or whose photo will not load', () => {
    expect(pickDirector(credits, posters).director).toMatchObject({ name: 'Bo', count: 2, photo: bo.photo })
    // With no director to show there is no question about one either.
    expect(pickDirector(credits, posters, {}, new Set([bo.photo]))).toMatchObject({ director: null, quiz: null })
  })

  it('names nobody while anything is still being looked up', () => {
    const waiting = { ...posters, [key('E')]: { poster: null, id: 5 } }
    expect(pickDirector(credits, waiting)).toMatchObject({ director: null, pending: true })
    expect(pickDirector(credits, { ...posters, [key('E')]: undefined }).pending).toBe(true)
    // A failed lookup (null) isn't waited for.
    expect(pickDirector(credits, waiting, { [key('E')]: null })).toMatchObject({ director: null, pending: false })
  })

  it('leaves out TV shows', () => {
    const show = { ...posters, [key('E')]: { poster: null, isShow: true, directors: [bo] } }
    expect(pickDirector(credits, show).director).toBeNull()
  })

  it('offers the guess slide a quiz only when the answer is clear', () => {
    const who = (id, name) => ({ id, name, photo: PHOTO(name) })
    const [cy, di] = [who(3, 'cy'), who(4, 'di')]
    const films = (rows) => ({ credits: Object.keys(rows).map((title) => credit(title)), posters: answers(rows) })
    const quiz = (rows, more = {}, broken) => { const { credits, posters } = films(rows); return pickDirector(credits, { ...posters, ...more }, {}, broken).quiz }
    const clear = { A: [ada], B: [ada], C: [ada], D: [bo], E: [cy], F: [di] }
    expect(quiz(clear).answer).toEqual({ name: 'Ada', photo: ada.photo })
    expect(quiz(clear).wrong.map((one) => one.name).toSorted()).toEqual(['Bo', 'cy', 'di'])
    expect(quiz({ A: [ada], B: [ada], C: [bo], D: [bo], E: [cy], F: [di] })).toBeNull() // level
    expect(quiz({ A: [ada], B: [ada], C: [ada], D: [bo], E: [bo], F: [cy] })).toBeNull() // Bo is too close, leaving one
    expect(quiz(clear, {}, new Set([ada.photo]))).toBeNull() // the slide would name someone else
    expect(quiz(clear, {}, new Set([bo.photo, cy.photo]))).toBeNull()
    expect(quiz({ ...clear, A: [{ ...ada, photo: null }], B: [{ ...ada, photo: null }], C: [{ ...ada, photo: null }] })).toBeNull()
    // Films whose directors never came could be anyone's, so they count against a lead.
    expect(quiz({ ...clear, G: [], H: [] }, { [key('G')]: null, [key('H')]: null })).toBeNull()
  })

  it('gets a card after the top films, passed over while unready, worded without a guess at who they are', () => {
    const stats = getStats(diary([['2026-01-01', 'A'], ['2026-01-02', 'B']]), 2026)
    const director = { name: 'Ada', count: 2, photo: ada.photo, films: [] }
    expect(getCards(stats).map((card) => card.id)).not.toContain('director')
    const waiting = getCards({ ...stats, peoplePending: true })
    expect(getUnready(waiting, { ...stats, peoplePending: true })).toContain(waiting.findIndex((card) => card.id === 'director'))
    expect(getCardText('director', { ...stats, director }).people[0].line).toBe('You watched 2 films by them.')
  })
})

describe('looking directors up', () => {
  const crew = [
    { job: 'Director', id: 1, name: 'Ada', profile_path: '/ada.jpg' },
    { job: 'Producer', id: 9, name: 'Not them', profile_path: '/no.jpg' },
    { job: 'Director', id: 2, name: 'Bo', profile_path: 'https://evil.test/bo.jpg' },
  ]
  const fakeFetch = (paths) => async (url) => {
    const { pathname } = new URL(url)
    paths.push(pathname)
    if (pathname === '/3/movie/13') return { ok: false, status: 500 }
    return { ok: true, json: async () => (pathname.startsWith('/3/movie/') ? { credits: { crew } } : { results: [] }) }
  }

  it('answers an id with the directors, photos only from the image host, and after any waiting search', async () => {
    const paths = []
    const find = createFilmFinder({ apiKey: 'fake', fetch: fakeFetch(paths), maxOpen: 1 })
    const first = find.details(1)
    const second = find.details(2)
    const film = find({ title: 'Nothing', year: null })
    expect(await first).toMatchObject({ directors: [ada, { id: 2, name: 'Bo', photo: null }] })
    await Promise.all([second, film])
    expect(paths).toEqual(['/3/movie/1', '/3/search/movie', '/3/movie/2'])
  })

  it('goes through /api/posters, sending only ids, and reports a failure as null', async () => {
    const POST = createPostersEndpoint({ findFilm: createFilmFinder({ apiKey: 'fake', fetch: fakeFetch([]) }), warn: () => {} })
    const bodies = []
    const fetch = (path, options) => {
      bodies.push(JSON.parse(options.body))
      return POST(new Request(`http://localhost${path}`, options))
    }
    const found = {}
    await fetchDetails([credit('A'), credit('B')], { [key('A')]: { id: 12 }, [key('B')]: { id: 13 } },
      { fetch, pause: 1, onFound: (more) => Object.assign(found, more) })
    expect(bodies[0]).toEqual([{ id: 12 }, { id: 13 }])
    expect(bodies.flat().every((item) => Object.keys(item).join() === 'id')).toBe(true)
    expect(found[key('A')].directors).toHaveLength(2)
    expect(found[key('B')]).toBeNull()
  })

  it('takes only a whole number in a sensible range as an id in a sensible range', async () => {
    const paths = []
    const POST = createPostersEndpoint({ findFilm: createFilmFinder({ apiKey: 'fake', fetch: fakeFetch(paths) }), warn: () => {} })
    const status = async (body) => (await POST(new Request('http://x/api/posters', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body, duplex: 'half',
    }))).status
    for (const id of ['0', '-1', '1.5', '"12"', '[12]', 'null', '1e300', '9007199254740993', '1000000001']) {
      expect(await status(`[{"id":${id}}]`), id).toBe(400)
    }
    expect(paths).toEqual([])
    expect(await status('[{"id":12},{"id":1000000000}]')).toBe(200)
  })
})

describe('saved directors', () => {
  it('are kept with the film, which keeps its age; a failed lookup is not', () => {
    const store = new Map()
    vi.stubGlobal('localStorage', { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k) })
    const film = { poster: null, genres: [], language: 'en', average: 7, votes: 9, id: 12 }
    saveFilms({ 'a|2000': film, 'b|2000': film }, 1000)
    saveDetails({ 'a|2000': { directors: [ada] }, 'b|2000': null, 'gone|2000': { directors: [bo] } }, 5000)
    expect(loadFilms(6000)).toEqual({ 'a|2000': { ...film, directors: [ada], runtime: null, cast: [], countries: [] }, 'b|2000': film })
    expect(JSON.parse(store.get('letterboxd-wrapped-films'))).toMatchObject({ version: 5 })
    expect(JSON.parse(store.get('letterboxd-wrapped-films')).films['a|2000'][0]).toBe(1000)

    saveDetails({ 'b|2000': { directors: [{ ...bo, photo: 'https://evil.test/a.jpg' }] } }, 5000)
    expect(Object.keys(loadFilms(6000))).toEqual(['a|2000'])
  })
})
