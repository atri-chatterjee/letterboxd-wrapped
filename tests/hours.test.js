import { afterEach, describe, expect, it, vi } from 'vitest'
import { createPostersEndpoint } from '../server/postersPlugin.js'
import { createFilmFinder } from '../server/tmdb.js'
import { fetchDetails } from '../src/data/directors.js'
import { filmKey } from '../src/data/parseDiary.js'
import { loadFilms, saveDetails, saveFilms } from '../src/data/savedFilms.js'
import { pickActor } from '../src/stats/actor.js'
import { getHours, lengthText } from '../src/stats/hours.js'
import { getCards, getUnready, passedKinds, cardKey, endsHours, placeGuess, placeHours } from '../src/story/cards.js'
import { getCardText } from '../src/story/cardText.js'
import { getStats } from '../src/stats/getStats.js'
import { diary } from './helpers.js'

const PHOTO = 'https://image.tmdb.org/t/p/h632'
const key = (title) => filmKey(title, 2000)
const credit = (title, watchedDate = '2026-01-01', rating = null) => ({ title, year: 2000, rating, watchedDate })
const person = (id, photo = `${PHOTO}/p${id}.jpg`) => ({ id, name: `Person ${id}`, photo })
/** Answers with details, as saved: { title: runtime or { runtime, cast } }. */
const answers = (rows) => Object.fromEntries(Object.entries(rows).map(([title, row], i) => {
  const { runtime = null, cast = [] } = typeof row === 'object' && row ? row : { runtime: row }
  return [key(title), { poster: `https://image.tmdb.org/t/p/w342/${title}.jpg`, id: i + 1, directors: [], runtime, cast, countries: [] }]
}))
const tenEntries = (titles = 'ABCDEFGHIJ') => [...titles].map((title) => credit(title))
const all = (minutes, titles = 'ABCDEFGHIJ') => Object.fromEntries([...titles].map((title) => [title, minutes]))

afterEach(() => vi.unstubAllGlobals())

describe('the details request', () => {
  const movie = {
    runtime: 192,
    production_countries: [{ iso_3166_1: 'FR' }, { iso_3166_1: 'nonsense' }],
    credits: {
      crew: [{ job: 'Director', id: 1, name: 'Ada', profile_path: '/ada.jpg' }],
      cast: [6, 0, 2, 1, 3, 4, 5].map((order) => ({ id: order === 2 ? 101 : 100 + order, order, name: `N${order}`, profile_path: order ? 'https://evil.test/a.jpg' : '/a.jpg' })),
    },
  }

  it('is one request, and keeps the first five of the cast and only safe values', async () => {
    const urls = []
    const find = createFilmFinder({ apiKey: 'fake', fetch: async (url) => { urls.push(new URL(url)); return { ok: true, json: async () => movie } } })
    const details = await find.details(7)
    expect(urls.map((url) => [url.pathname, url.searchParams.get('append_to_response')])).toEqual([['/3/movie/7', 'credits,keywords,release_dates']])
    expect(details).toMatchObject({ runtime: 192, countries: ['FR'], directors: [{ id: 1, name: 'Ada', photo: `${PHOTO}/ada.jpg` }] })
    // Billing order, one place for a person with two parts.
    expect(details.cast.map(({ id }) => id)).toEqual([100, 101, 103, 104, 105])
    expect(details.cast.map(({ photo }) => photo)).toEqual([`${PHOTO}/a.jpg`, null, null, null, null])
  })

  it('has no running time when TMDB says 0, and nothing when it sends nothing', async () => {
    const find = createFilmFinder({ apiKey: 'fake', fetch: async () => ({ ok: true, json: async () => ({ runtime: 0 }) }) })
    expect(await find.details(7)).toEqual({ directors: [], runtime: null, cast: [], countries: [] })
  })

  it('keeps the key out of the answer and the log when it fails', async () => {
    const warnings = []
    const POST = createPostersEndpoint({
      findFilm: createFilmFinder({ apiKey: 'secret-key', fetch: async (url) => { throw new Error(url) } }),
      warn: (message) => warnings.push(message),
    })
    const response = await POST(new Request('http://x/api/posters', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '[{"id":7}]' }))
    expect(`${await response.text()} ${warnings}`).not.toContain('secret-key')
  })

  it('is reported by film, with null for a failure', async () => {
    const found = {}
    const details = { directors: [], runtime: 90, cast: [], countries: [] }
    await fetchDetails([credit('A'), credit('B')], { [key('A')]: { id: 1 }, [key('B')]: { id: 2 } }, {
      pause: 1,
      fetch: async (_, { body }) => ({ ok: true, json: async () => JSON.parse(body).map(({ id }) => (id === 1 ? details : null)) }),
      onFound: (more) => Object.assign(found, more),
    })
    expect(found).toEqual({ [key('A')]: details, [key('B')]: null })
  })
})

describe('saved details', () => {
  const store = new Map()
  const film = { poster: null, genres: [], language: 'en', average: 7, votes: 9, id: 12 }
  const details = { directors: [person(1)], runtime: 100, cast: [person(2), person(3, null)], countries: ['US', 'JP'] }
  const stub = () => {
    store.clear()
    vi.stubGlobal('localStorage', { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k) })
  }

  it('comes back as it was, the cast photos saved as file names only', () => {
    stub()
    saveFilms({ 'a|2000': film }, 1000)
    saveDetails({ 'a|2000': details }, 2000)
    expect(loadFilms(3000)['a|2000']).toEqual({ ...film, ...details })
    expect(JSON.parse(store.get('letterboxd-wrapped-films')).films['a|2000'].slice(10))
      .toEqual([100, [[2, 'Person 2', '/p2.jpg'], [3, 'Person 3', null]], ['US', 'JP'], false, null])
  })

  it('drops a film with a damaged running time, cast or country', () => {
    for (const bad of [{ runtime: 'long' }, { cast: [person(2, 'https://evil.test/a.jpg')] }, { cast: [person('2')] }, { countries: ['<b>'] }]) {
      stub()
      saveFilms({ 'a|2000': film }, 1000)
      saveDetails({ 'a|2000': { ...details, ...bad } }, 2000)
      expect(loadFilms(3000), JSON.stringify(bad)).toEqual({})
    }
  })
})

describe('hours watched', () => {
  it('adds up every entry, rewatches included, and names the longest', () => {
    const credits = [...tenEntries('ABCDE'), credit('A'), credit('A')]
    expect(getHours(credits, answers({ ...all(60, 'BCDE'), A: 100 }))).toMatchObject({
      total: 9, counted: 7, entries: 7, longest: { title: 'A', runtime: 100, poster: 'https://image.tmdb.org/t/p/w342/A.jpg' },
    })
  })

  it('needs 90% of the entries to have a running time, and says how many it has', () => {
    expect(getHours(tenEntries(), answers(all(90, 'ABCDEFGHI')))).toMatchObject({ total: 13, counted: 9, entries: 10 })
    expect(getHours(tenEntries(), answers(all(90, 'ABCDEFGH')))).toBeNull()
    // Each rewatch of a film without one counts against it.
    expect(getHours([...tenEntries(), credit('J'), credit('J')], answers(all(90, 'ABCDEFGHI')))).toBeNull()
    // A failed lookup, a film found later to be a show and one with no match are all missing.
    const posters = answers(all(90))
    for (const answer of [null, { poster: null, isShow: true }, { poster: null }]) {
      expect(getHours(tenEntries(), { ...posters, [key('A')]: answer, [key('B')]: answer })).toBeNull()
    }
  })

  it('needs five entries and a whole hour', () => {
    expect(getHours(tenEntries('ABCD'), answers(all(90, 'ABCD')))).toBeNull()
    expect(getHours(tenEntries('ABCDE'), answers(all(10, 'ABCDE')))).toBeNull()
  })

  it('takes running times looked up since the answer', () => {
    const posters = Object.fromEntries([...'ABCDE'].map((title, i) => [key(title), { poster: null, id: i + 1 }]))
    const found = Object.fromEntries([...'ABCDE'].map((title) => [key(title), { directors: [], runtime: 60 }]))
    expect(getHours(tenEntries('ABCDE'), posters, found)).toMatchObject({ total: 5 })
  })

  it('writes lengths, and says when the total covers only some films', () => {
    expect([lengthText(192), lengthText(120), lengthText(45)]).toEqual(['3 h 12 min', '2 h', '45 min'])
    const hours = { total: 94, counted: 50, entries: 50, longest: { title: 'A', year: 2000, runtime: 192 } }
    expect(getCardText('hours', { hours })).toMatchObject({ title: '94 hours watched', unit: 'hours watched', plus: '', length: '3 h 12 min' })
    expect(getCardText('hours', { hours: { ...hours, counted: 47 } })).toMatchObject({ title: 'more than 94 hours watched', plus: '+' })
  })

  it('has its slide listed just before the ratings, passed over until the total is in', () => {
    const stats = getStats(diary([...'ABCDEF'].map((title, i) => [`2026-01-0${i + 1}`, title, '2020', '4', i ? '' : 'Yes'])), 2026)
    const ids = (more) => getCards({ ...stats, ...more }).map(({ id }) => id)
    expect(ids({})).not.toContain('hours')
    const waiting = { hoursPending: true, hours: null }
    const cards = getCards({ ...stats, ...waiting })
    const at = ids(waiting).indexOf('hours')
    expect(ids(waiting)[at - 1]).toBe('type')
    expect(getUnready(cards, { ...stats, ...waiting })).toContain(at)
    expect(getUnready(cards, { ...stats, hours: { total: 9 } })).not.toContain(at)
    expect(ids({ hoursPending: false, hours: null })).not.toContain('hours')
  })

  it('comes right after films watched when the total is in by then, and only once', () => {
    const stats = getStats(diary([...'ABCDEF'].map((title, i) => [`2026-01-0${i + 1}`, title, '2020', '4', i ? '' : 'Yes'])), 2026)
    const cards = getCards({ ...stats, hours: { total: 9 } })
    const early = placeHours(cards, 'total')
    expect(early.map(({ id }) => id).slice(0, 3)).toEqual(['opening', 'total', 'hours'])
    expect(early.filter(({ id }) => id === 'hours')).toHaveLength(1)
    expect(early).toHaveLength(cards.length)
    const without = cards.filter(({ id }) => id !== 'hours')
    expect(placeHours(without, 'total')).toBe(without)
  })

  const list = (...names) => names.map((name) => (name.startsWith('guess ') ? { id: 'guess', ask: name.slice(6) } : { id: name }))
  const after = (cards, key) => placeHours(cards, key).map(cardKey)

  it('follow the card that was up when the lengths came in', () => {
    const cards = list('total', 'month-day', 'streak', 'director', 'hours', 'ratings')
    expect(after(cards, 'streak')).toEqual(['total', 'month-day', 'streak', 'hours', 'director', 'ratings'])
    expect(after(cards, 'guess date')).toEqual(after(cards, null)) // a card that isn't there
  })

  it('wait for the answer after a guess, and follow the date guess at once', () => {
    const director = list('streak', 'guess director', 'director', 'oldest', 'hours', 'ratings')
    expect(after(director, 'guess director')).toEqual(['streak', 'guess director', 'director', 'hours', 'oldest', 'ratings'])
    const date = list('streak', 'guess date', 'director', 'hours', 'ratings')
    expect(after(date, 'guess date')).toEqual(['streak', 'guess date', 'hours', 'director', 'ratings'])
  })

  it('come last right before the ratings and the question about them', () => {
    expect(after(list('total', 'hours', 'type', 'guess hot-take', 'ratings'), null)).toEqual(['total', 'type', 'hours', 'guess hot-take', 'ratings'])
    // The lowest rated film isn't on the ratings slide, so the hours can follow that question.
    expect(after(list('type', 'guess lowest', 'hours', 'ratings'), null)).toEqual(['type', 'guess lowest', 'hours', 'ratings'])
    expect(after(list('hours', 'type', 'tickets'), null)).toEqual(['type', 'hours', 'tickets'])
    expect(list('type', 'guess lowest', 'guess date').map(endsHours)).toEqual([false, false, false])
    expect(list('guess hot-take', 'ratings', 'tickets', 'summary').map(endsHours)).toEqual([true, true, true, true])
  })

  it('keeps every guess question in its place, wherever it is', () => {
    const stats = getStats(diary([...'ABCDEF'].map((title, i) => [`2026-01-0${i + 1}`, title, '2020', '4', i ? '' : 'Yes'])), 2026)
    const cards = getCards({ ...stats, hours: { total: 9 } })
    for (const ask of ['hot-take', 'date', 'lowest', 'first', 'director']) {
      const late = placeGuess(cards, ask)
      const without = (list) => list.map(({ id }) => id).filter((id) => id !== 'hours')
      expect(without(placeHours(late, 'total'))).toEqual(without(late))
    }
    // Having seen the hours early rules no question out.
    expect(passedKinds(placeHours(cards, 'total').slice(0, 3))).toEqual([])
  })
})

describe('actor of the year', () => {
  const films = (casts) => answers(Object.fromEntries(Object.entries(casts).map(([title, ids]) => [title, { cast: ids.map((id) => person(id)) }])))
  const credits = tenEntries('ABCD')

  it('is in the most different films, at least three', () => {
    expect(pickActor(credits, films({ A: [1, 2], B: [1, 2], C: [1], D: [2] }))).toMatchObject({ id: 1, count: 3, tied: true })
    expect(pickActor(credits, films({ A: [1], B: [1], C: [2], D: [2] }))).toBeNull()
    // A rewatch is not another film.
    expect(pickActor([credit('A'), credit('A'), credit('B')], films({ A: [1], B: [1] }))).toBeNull()
  })

  it('has a photo, and breaks a tie by rating', () => {
    const posters = films({ A: [1, 2], B: [1, 2], C: [1, 2], D: [1] })
    for (const answer of Object.values(posters)) answer.cast = answer.cast.map((one) => (one.id === 1 ? { ...one, photo: null } : one))
    expect(pickActor(credits, posters)).toMatchObject({ id: 2, count: 3, tied: false })
    expect(pickActor(credits, posters, {}, new Set([`${PHOTO}/p2.jpg`]))).toBeNull()
    const rated = [credit('A', '2026-01-01', 2), credit('B', '2026-01-01', 2), credit('C', '2026-01-01', 2),
      credit('D', '2026-01-01', 5), credit('E', '2026-01-01', 5), credit('F', '2026-01-01', 5)]
    expect(pickActor(rated, films({ A: [1], B: [1], C: [1], D: [2], E: [2], F: [2] }))).toMatchObject({ id: 2, tied: true })
  })

  it('waits for every film, and counts no show', () => {
    const posters = films({ A: [1], B: [1], C: [1], D: [] })
    expect(pickActor(credits, { ...posters, [key('D')]: undefined })).toBeNull()
    expect(pickActor(credits, { ...posters, [key('C')]: { ...posters[key('C')], isShow: true } })).toBeNull()
    expect(pickActor(credits, posters)).toMatchObject({ count: 3, films: [{ title: 'A' }, { title: 'B' }, { title: 'C' }] })
  })
})

describe('the people slide', () => {
  const director = { id: 1, name: 'Ada', photo: 'a', count: 4 }
  const actor = { id: 2, name: 'Theo', photo: 't', count: 5 }
  const words = (people) => {
    const { title, people: list } = getCardText('director', people)
    return [title, ...list.map(({ role, name, line }) => [role, name, line])]
  }

  it('shows both, the one there is, or the same person once', () => {
    expect(words({ director, actor })).toEqual(['Your people of the year', ['Director', 'Ada', '4 films'], ['Actor', 'Theo', '5 films']])
    expect(words({ director, actor: null })).toEqual(['Your director of the year', [null, 'Ada', 'You watched 4 films by them.']])
    expect(words({ director: null, actor })).toEqual(['Your actor of the year', [null, 'Theo', 'You watched 5 films with them.']])
    expect(words({ director, actor: { ...actor, id: 1 } })).toEqual(['Your director and actor', [null, 'Ada', 'Directed 4 of your films. Acted in 5.']])
  })

  it('is skipped with neither, and passed over until one is in', () => {
    const stats = getStats(diary([...'ABCDEF'].map((title, i) => [`2026-01-0${i + 1}`, title, '2020', '4'])), 2026)
    const ids = (more) => getCards({ ...stats, ...more }).map(({ id }) => id)
    expect(ids({ director: null, actor: null, peoplePending: false })).not.toContain('director')
    expect(ids({ actor })).toContain('director')
    const waiting = { ...stats, peoplePending: true }
    const at = ids(waiting).indexOf('director')
    expect(getUnready(getCards(waiting), waiting)).toContain(at)
    expect(getUnready(getCards(waiting), { ...stats, actor })).not.toContain(at)
  })
})
