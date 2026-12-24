import { EventEmitter } from 'node:events'
import { Readable } from 'node:stream'
import { describe, expect, it, vi } from 'vitest'
import { createPostersEndpoint, createPostersHandler, postersPlugin } from '../server/postersPlugin.js'
import { createFilmFinder } from '../server/tmdb.js'
import { answersFor, fetchPosters, getPosterFilms, withoutAnswer, withoutShows, withPosters } from '../src/data/posters.js'
import { getStats } from '../src/stats/getStats.js'
import { diary } from './helpers.js'
import { getSampleEntries } from './sampleDiary.js'

const KEY = 'fake-key-for-tests'
const IMAGE = 'https://image.tmdb.org/t/p/w342'
const movie = (title, year, poster_path = `/${title.replace(/\W/g, '')}.jpg`, original_title = title) => ({
  title, original_title, release_date: `${year}-05-01`, poster_path, genre_ids: [18, 53],
  original_language: 'en', vote_average: 7.9, vote_count: 7000,
})
const poster = (url) => ({ poster: url, genres: [] })

/** A pretend TMDB. `answer` gets the search parameters and returns the movies found. */
function fakeTmdb(answer) {
  const calls = []
  const fetch = async (url) => {
    const { pathname, searchParams } = new URL(url)
    const params = Object.fromEntries(searchParams)
    const kind = pathname.split('/').at(-1)
    calls.push(params)
    return { ok: true, json: async () => ({ results: await answer(params, kind) }) }
  }
  return { calls, find: createFilmFinder({ apiKey: KEY, fetch }) }
}

const NOTHING = { poster: null, genres: [], language: null, average: null, votes: null }

describe('createFilmFinder', () => {
  it('sends only the title and year, and prefers an exact title', async () => {
    const { calls, find } = fakeTmdb(() => [movie('Heat Wave', 1995), movie('Heat', 1995)])
    expect(await find({ title: 'Heat', year: 1995, rating: 4, watchedDate: '2024-04-20' })).toEqual({
      poster: `${IMAGE}/Heat.jpg`, genres: ['Drama', 'Thriller'], language: 'en', average: 7.9, votes: 7000,
    })
    expect(calls).toEqual([{ query: 'Heat', primary_release_year: '1995', api_key: KEY }])
  })

  it('trusts a match on another title when the year agrees', async () => {
    const { find } = fakeTmdb(() => [movie('Ring', 1998, '/ring.jpg', 'リング')])
    expect(await find({ title: 'Ringu', year: 1998 })).toMatchObject({ poster: `${IMAGE}/ring.jpg` })
  })

  it('allows a release year that is off by one, but no more', async () => {
    const answer = (params) => (params.primary_release_year ? [] : [movie('Solaris', 2002), movie('Solaris', 1972)])
    expect(await fakeTmdb(answer).find({ title: 'Solaris', year: 1971 })).toMatchObject({ poster: `${IMAGE}/Solaris.jpg` })
    expect(await fakeTmdb(answer).find({ title: 'Solaris', year: 1990 })).toEqual(NOTHING)
  })

  it('needs an exact title when the year is unknown', async () => {
    const { find } = fakeTmdb(() => [movie('WALL·E', 2008, '/walle.jpg')])
    expect(await find({ title: 'Wall-E', year: null })).toMatchObject({ poster: `${IMAGE}/walle.jpg` })
    expect(await find({ title: 'Wall', year: null })).toEqual(NOTHING)
  })

  it('has no poster without a path, or with one that is not an image name', async () => {
    expect(await fakeTmdb(() => [movie('A', 2020, null)]).find({ title: 'A', year: 2020 })).toMatchObject({ poster: null })
    expect(await fakeTmdb(() => [movie('A', 2020, '//evil.test/a.jpg')]).find({ title: 'A', year: 2020 })).toMatchObject({ poster: null })
  })

  describe('TV shows', () => {
    const show = (name, year, original_name = name) => ({ name, original_name, first_air_date: `${year}-05-01`, poster_path: '/tv.jpg', genre_ids: [18] })
    const TV = { poster: null, genres: [], isShow: true }
    /** TMDB with these movies and shows, filtering by year as the real one does. */
    const tmdb = (movies, shows) => fakeTmdb((params, kind) =>
      kind === 'tv' ? shows : movies.filter((m) => !params.primary_release_year || m.release_date.startsWith(params.primary_release_year)))

    it('spots a miniseries, even when another movie from that year is found', async () => {
      const { calls, find } = tmdb([movie('Chernobyl: The Lost Tapes', 2019)], [show('Chernobyl', 2019)])
      expect(await find({ title: 'Chernobyl', year: 2019 })).toEqual(TV)
      for (const { query, primary_release_year, api_key, ...rest } of calls) {
        expect(query).toBe('Chernobyl')
        expect(rest).toEqual({})
      }
    })

    it('keeps a film that shares its title with a show, without searching shows', async () => {
      const { calls, find } = tmdb([movie('Fargo', 1996)], [show('Fargo', 1996)])
      expect((await find({ title: 'Fargo', year: 1996 })).isShow).toBeUndefined()
      expect(calls).toHaveLength(1)
      expect(await tmdb([movie('Watchmen', 2009)], [show('Watchmen', 2019)]).find({ title: 'Watchmen', year: 2019 })).toEqual(TV)
    })

    it('goes by the closer year, and keeps the film on a tie', async () => {
      const shows = [show('Angels in America', 2003)]
      const movies = [movie('Angels in America', 2004)]
      expect(await tmdb(movies, shows).find({ title: 'Angels in America', year: 2003 })).toEqual(TV)
      expect((await tmdb([movie('A', 2004)], [show('A', 2002)]).find({ title: 'A', year: 2003 })).isShow).toBeUndefined()
      expect(await tmdb([], [show('A', 2004)]).find({ title: 'A', year: 2003 })).toEqual(TV)
    })

    it('keeps the film when it is unclear', async () => {
      const kept = async (title, year, shows) => expect((await tmdb([], shows).find({ title, year })).isShow).toBeUndefined()
      await kept('Twin Peaks: The Return', 2017, [show('Twin Peaks', 1990)])
      await kept('Ripley', 2020, [show('Ripley', 2024)])
      await kept('Ripley', null, [show('Ripley', 2024)])
      await kept('Ripley', 2024, [{ name: 'Ripley', original_name: 'Ripley' }])
      await kept('???', 2024, [show('!!!', 2024)])
      await kept('Not on TMDB', 2024, [])
    })

    it('fails, so the film stays, when the show search fails', async () => {
      const { find } = fakeTmdb((_, kind) => { if (kind === 'tv') throw new Error('offline'); return [] })
      await expect(find({ title: 'Chernobyl', year: 2019 })).rejects.toThrow('offline')
    })
  })

  it('asks once per film, even for simultaneous lookups, but retries a failure', async () => {
    const { calls, find } = fakeTmdb(() => [movie('Jaws', 1975)])
    await Promise.all([find({ title: 'Jaws', year: 1975 }), find({ title: 'Jaws', year: 1975 })])
    await find({ title: 'Jaws', year: 1975 })
    expect(calls).toHaveLength(1)

    const fetch = vi.fn(async () => ({ ok: false, status: 500 }))
    const failing = createFilmFinder({ apiKey: KEY, fetch })
    await expect(failing({ title: 'Jaws', year: 1975 })).rejects.toThrow('TMDB answered 500')
    await expect(failing({ title: 'Jaws', year: 1975 })).rejects.toThrow()
    expect(fetch).toHaveBeenCalledTimes(2)
  })

  it('never runs more than four requests at once', async () => {
    let running = 0
    let most = 0
    const { calls, find } = fakeTmdb(async ({ query }) => {
      most = Math.max(most, ++running)
      await new Promise((resolve) => setTimeout(resolve, 2))
      running -= 1
      return [movie(query, 2020)]
    })
    await Promise.all(Array.from({ length: 12 }, (_, i) => find({ title: `Film ${i}`, year: 2020 })))
    expect(calls).toHaveLength(12)
    expect(most).toBe(4)
  })
})

describe('lookups nobody waits for', () => {
  /** A TMDB that answers only when told to, and notices a cancelled request. */
  function heldTmdb() {
    const asked = []
    const fetch = (url, { signal }) => new Promise((resolve, reject) => {
      const title = new URL(url).searchParams.get('query')
      signal.addEventListener('abort', () => reject(signal.reason))
      asked.push({ title, answer: () => resolve({ ok: true, json: async () => ({ results: [movie(title, 2020)] }) }) })
    })
    return { asked, titles: () => asked.map(({ title }) => title), find: createFilmFinder({ apiKey: KEY, fetch }) }
  }
  const film = (title) => ({ title, year: 2020 })

  it('makes room at once when their page has gone, and starts over if asked again', async () => {
    const { asked, titles, find } = heldTmdb()
    const page = new AbortController()
    const old = Promise.allSettled(Array.from({ length: 20 }, (_, i) => find(film(`Old ${i}`), page.signal)))
    await vi.waitFor(() => expect(asked).toHaveLength(4))
    const next = find(film('New'))
    const again = find(film('Old 9'))
    page.abort()
    await vi.waitFor(() => expect(titles().slice(4).sort()).toEqual(['New', 'Old 9'])) // the other 15 are never sent
    const fresh = find(film('Old 0'))
    await vi.waitFor(() => expect(titles().at(-1)).toBe('Old 0'))
    for (const { answer } of asked) answer()
    for (const found of [next, again, fresh]) expect(await found).toMatchObject({ genres: ['Drama', 'Thriller'] })
    expect((await old).filter(({ status }) => status === 'rejected')).toHaveLength(19)
  })

  it('keeps a finished answer after its page has gone', async () => {
    const { calls, find } = fakeTmdb(() => [movie('Jaws', 1975)])
    const page = new AbortController()
    await find({ title: 'Jaws', year: 1975 }, page.signal)
    page.abort()
    await find({ title: 'Jaws', year: 1975 })
    expect(calls).toHaveLength(1)
  })

  it('are dropped when the connection closes, without a warning', async () => {
    const warn = vi.fn()
    const request = Object.assign(Readable.from([Buffer.from('[{"title":"A","year":2020}]')]), { method: 'POST', headers: { 'content-type': 'application/json' } })
    const response = Object.assign(new EventEmitter(), { setHeader() {}, end: vi.fn() })
    const findFilm = (_, signal) => new Promise((_, reject) => {
      signal.addEventListener('abort', () => reject(signal.reason))
      response.emit('close')
    })
    await createPostersHandler({ findFilm, warn })(request, response)
    expect(response.end).not.toHaveBeenCalled()
    expect(warn).not.toHaveBeenCalled()
  })
})

describe('createPostersHandler', () => {
  async function send(body, { findFilm = async () => null, method = 'POST', type = 'application/json' } = {}) {
    const warn = vi.fn()
    const request = Object.assign(Readable.from([Buffer.from(body)]), { method, headers: { 'content-type': type } })
    const response = Object.assign(new EventEmitter(), { setHeader() {}, end(text) { this.body = JSON.parse(text) } })
    await createPostersHandler({ findFilm, warn })(request, response)
    return { status: response.statusCode, body: response.body, warn }
  }

  it('answers in order, with null for a failure, and keeps key and titles out of the log', async () => {
    const findFilm = async ({ title }) => {
      if (title === 'Secret') throw new Error(`failed: https://api.themoviedb.org/?api_key=${KEY}&query=Secret`)
      return `${IMAGE}/${title}.jpg`
    }
    const { status, body, warn } = await send(
      JSON.stringify([{ title: 'Secret', year: 2020 }, { title: 'B', year: null }]), { findFilm },
    )
    expect(status).toBe(200)
    expect(body).toEqual([null, `${IMAGE}/B.jpg`])
    expect(warn).toHaveBeenCalledOnce()
    expect(warn.mock.calls[0][0]).not.toMatch(/Secret|fake-key/)
  })

  it('says so when every lookup failed', async () => {
    const findFilm = async () => { throw new Error('TMDB answered 401') }
    const { status, warn } = await send(JSON.stringify([{ title: 'A', year: 2020 }, { title: 'B', year: 2020 }]), { findFilm })
    expect(status).toBe(502)
    expect(warn.mock.calls[0][0]).toContain('TMDB answered 401')
    expect((await send('[]')).status).toBe(200)
  })

  it('turns away anything else', async () => {
    expect((await send('[]', { method: 'GET' })).status).toBe(405)
    expect((await send('[]', { type: 'text/plain' })).status).toBe(415)
    expect((await send('not json')).status).toBe(400)
    expect((await send('[{"title":5,"year":2020}]')).status).toBe(400)
    expect((await send(JSON.stringify(Array(21).fill({ title: 'A', year: 2020 })))).status).toBe(400)
    expect((await send(`["${'x'.repeat(30_000)}"]`)).status).toBe(400)
  })
})

describe('createPostersEndpoint', () => {
  const ask = (init, findFilm = async ({ title }) => poster(title)) =>
    createPostersEndpoint({ findFilm, warn: vi.fn() })(new Request('https://example.com/api/posters', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, ...init,
    }))

  it('answers a web request the way the dev server does', async () => {
    const response = await ask({ body: '[{"title":"A","year":2020},{"title":"B","year":null}]' })
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual([poster('A'), poster('B')])
  })

  it('turns away anything else', async () => {
    expect((await ask({ method: 'GET' })).status).toBe(405)
    expect((await ask({ body: '[]', headers: { 'Content-Type': 'text/plain' } })).status).toBe(415)
    expect((await ask({})).status).toBe(400)
    expect((await ask({ body: 'not json' })).status).toBe(400)
    expect((await ask({ body: `["${'x'.repeat(30_000)}"]` })).status).toBe(400)
  })

  it('drops its lookups when the page has gone', async () => {
    const page = new AbortController()
    const findFilm = (_, signal) => new Promise((_, reject) => {
      signal.addEventListener('abort', () => reject(signal.reason))
      page.abort()
    })
    const response = await ask({ body: '[{"title":"A","year":2020}]', signal: page.signal }, findFilm)
    expect(response.status).toBe(499)
  })
})

describe('postersPlugin', () => {
  const flag = (apiKey, command, hosted) => postersPlugin({ apiKey, hosted }).config({}, { command }).define['import.meta.env.HAS_POSTERS']

  it('tells the app only whether posters are available', () => {
    expect(flag(KEY, 'serve')).toBe('true')
    expect(flag('', 'serve')).toBe('false')
    expect(flag(KEY, 'build')).toBe('false')
    expect(flag(KEY, 'build', true)).toBe('true')
    expect(flag('', 'build', true)).toBe('false')
  })
})

describe('posters in stats', () => {
  const wanted = (count) =>
    diary(Array.from({ length: count }, (_, i) => [`2026-${String(1 + (i % 12)).padStart(2, '0')}-10`, `Film ${i}`, '2020', '3']))

  it('looks up every film of a long year, once each, with no diary details', () => {
    const stats = getStats(wanted(400), 2026)
    const films = getPosterFilms(stats)
    expect(films).toHaveLength(400)
    expect(new Set(films.map((film) => film.title)).size).toBe(400)
    for (const film of films) expect(Object.keys(film)).toEqual(['title', 'year'])
    expect(withPosters(stats, {}).posterWall).toHaveLength(400)
  })

  it('puts the films cards name first', () => {
    const stats = getStats(wanted(400), 2026)
    const named = new Set([...stats.topReleases, stats.oldestFilm, stats.firstFilm, stats.lastFilm].map((film) => film.title))
    expect(new Set(getPosterFilms(stats).slice(0, named.size).map((film) => film.title))).toEqual(named)
  })

  it('sends every film of a short year, and nothing from other years', () => {
    const rows = [['2025-01-01', 'Before'], ['2026-01-01', 'A'], ['2026-01-02', 'B'], ['2026-01-03', 'A']]
    expect(getPosterFilms(getStats(diary(rows), 2026)).map((film) => film.title).sort()).toEqual(['A', 'B'])
  })

  it('lists the wall in the order watched, telling "not yet" from "none"', () => {
    const stats = getStats(diary([['2026-01-01', 'A'], ['2026-01-02', 'B'], ['2026-01-03', 'C']]), 2026)
    const { posterWall } = withPosters(stats, { 'a|2020': poster('a.jpg'), 'c|2020': null })
    expect(posterWall.map((film) => [film.title, film.poster])).toEqual([['A', 'a.jpg'], ['B', undefined], ['C', null]])
  })

  it('adds a poster to each named film without changing the original stats', () => {
    const stats = getStats(getSampleEntries(), 2025)
    const before = structuredClone(stats)
    const shown = withPosters(stats, { 'moonstruck|1987': poster('moon.jpg') })
    expect(shown.topReleases.concat(shown.rewatches.films).find((film) => film.title === 'Moonstruck').poster).toBe('moon.jpg')
    expect(shown.rewatches.mostRewatched).toMatchObject({ title: 'Moonstruck', poster: 'moon.jpg' })
    expect(shown.firstFilm.poster).toBeNull()
    expect(stats).toEqual(before)
  })

  it('fills genres from the films known so far, and says when more may follow', () => {
    const stats = getStats(diary([['2026-01-01', 'A', '2020', '5'], ['2026-01-02', 'B', '2020', '4'], ['2026-01-03', 'C']]), 2026)
    const a = { poster: 'a.jpg', genres: ['Drama', 'War'] }
    const some = withPosters(stats, { 'a|2020': a })
    expect(some.genresPending).toBe(true)
    expect(some.genreFilms).toMatchObject([{ genre: 'Drama', film: { title: 'A', poster: 'a.jpg' } }])
    const all = withPosters(stats, { 'a|2020': a, 'b|2020': { poster: 'b.jpg', genres: ['Drama'] } })
    expect(all.genresPending).toBe(false) // C isn't rated, so it doesn't matter
    expect(all.genreFilms.map(({ genre, film }) => [genre, film.title])).toEqual([['War', 'A'], ['Drama', 'B']])
  })

  it('replaces releases without a poster by the next best', () => {
    const rows = Array.from({ length: 12 }, (_, i) => [`2026-01-${10 + i}`, `F${i}`, '2026', i === 11 ? '5' : '4'])
    const stats = getStats(diary(rows), 2026)
    const all = Object.fromEntries(rows.map(([, title], i) => [`f${i}|2026`, poster(`${title}.jpg`)]))
    const titles = (posters) => withPosters(stats, posters).topReleases.map((film) => film.title)
    expect(titles(all).slice(0, 3)).toEqual(['F11', 'F10', 'F9'])
    const some = { ...all, 'f11|2026': poster(null), 'f10|2026': poster(null) }
    expect(titles(some)).toEqual(['F9', 'F8', 'F7', 'F6', 'F5', 'F4', 'F3', 'F2', 'F1', 'F0'])
    // Not answered yet, or a lookup that failed: the film stays.
    expect(titles({ ...all, 'f11|2026': undefined, 'f10|2026': null })).toEqual(titles(all))
    expect(titles({})).toEqual(titles(all))
    // Too few posters for the card: every film, as text.
    const none = Object.fromEntries(Object.keys(all).map((key) => [key, poster(null)]))
    const text = withPosters(stats, { ...none, 'f0|2026': all['f0|2026'] }).topReleases
    expect(text.map((film) => film.title)).toEqual(titles(all))
    expect(text.every((film) => film.poster === null)).toBe(true)
    // A year with only two keeps its posters: the summary shows them.
    const two = withPosters(getStats(diary(rows.slice(0, 2)), 2026), all).topReleases
    expect(two.map((film) => film.poster)).toEqual(['F1.jpg', 'F0.jpg'])
  })

  it('leaves films without a poster off the genre card, and genres with only such films', () => {
    const stats = getStats(diary([['2026-01-01', 'A', '2020', '5'], ['2026-01-02', 'B', '2020', '4'], ['2026-01-03', 'C', '2020', '3']]), 2026)
    const { genreFilms } = withPosters(stats, {
      'a|2020': { poster: null, genres: ['Drama', 'War'] },
      'b|2020': { poster: 'b.jpg', genres: ['Drama'] },
      'c|2020': { poster: null, genres: ['Crime'] },
    })
    expect(genreFilms.map(({ genre, film }) => [genre, film.title])).toEqual([['Drama', 'B']])
  })

  it('gives every rewatched film a poster', () => {
    const rows = [['2025-01-01', 'A'], ['2025-01-02', 'B'], ['2026-01-01', 'A'], ['2026-01-02', 'B']]
    const { films } = withPosters(getStats(diary(rows), 2026), { 'a|2020': poster('a.jpg'), 'b|2020': null }).rewatches
    expect(films.map((film) => [film.title, film.times, film.poster])).toEqual([['A', 1, 'a.jpg'], ['B', 1, null]])
    expect(withPosters(getStats(diary(rows), 2026), {}).rewatches.films[0].poster).toBeUndefined() // not looked up yet
  })

  it('gives the films of each streak day a poster', () => {
    const stats = getStats(diary([['2026-01-01', 'A'], ['2026-01-02', 'B']]), 2026)
    const { days } = withPosters(stats, { 'a|2020': poster('a.jpg') }).longestStreak
    expect(days.map(({ films }) => films[0].poster)).toEqual(['a.jpg', null])
  })

  it('copes with a year that has no films to name', () => {
    expect(withPosters(getStats([], 2026), {})).toMatchObject({ topReleases: [], oldestFilm: null, firstFilm: null })
  })
})

describe('withoutShows', () => {
  const entries = diary([
    ['2025-05-01', 'Chernobyl', '2019', '5'], ['2026-01-01', 'A'], ['2026-01-02', 'Chernobyl', '2019', '5', 'Yes'], ['2026-01-03', 'B'],
  ])
  const show = { 'chernobyl|2019': { poster: null, genres: [], isShow: true } }

  it('leaves shows out of every number, without changing the diary', () => {
    const before = structuredClone(entries)
    const stats = getStats(withoutShows(entries, show), 2026)
    expect(stats).toMatchObject({ totalEntries: 2, uniqueFilms: 2, rewatches: { count: 0 }, longestStreak: { length: 1 }, ratings: { count: 0 } })
    expect(JSON.stringify(stats)).not.toContain('Chernobyl')
    expect(entries).toEqual(before)
  })

  it('keeps films not answered yet, and failed lookups', () => {
    expect(withoutShows(entries, {})).toEqual(entries)
    expect(withoutShows(entries, { 'chernobyl|2019': null, 'a|2020': poster(null) })).toEqual(entries)
  })
})

describe('fetchPosters', () => {
  const films = Array.from({ length: 45 }, (_, i) => ({ title: `F${i}`, year: 2020 }))
  const asked = (fetch) => fetch.mock.calls.map(([, { body }]) => JSON.parse(body))
  const answer = async (_, { body }) => ({ ok: true, json: async () => JSON.parse(body).map(({ title }) => poster(`${title}.jpg`)) })
  /** Runs the lookup and returns every answer it reported. */
  const run = async (fetch, options) => {
    const posters = {}
    await fetchPosters(films, { fetch, pause: 0, onFound: (found) => Object.assign(posters, found), ...options })
    return posters
  }

  it('sends every film once, in small batches, a few side by side', async () => {
    let running = 0
    let most = 0
    const fetch = vi.fn(async (...args) => {
      most = Math.max(most, ++running)
      await new Promise((resolve) => setTimeout(resolve, 1))
      running -= 1
      return answer(...args)
    })
    const posters = await run(fetch)
    expect(asked(fetch).map((batch) => batch.length)).toEqual(Array(9).fill(5))
    expect(asked(fetch).flat()).toEqual(films)
    expect(most).toBe(4)
    expect(Object.keys(posters)).toHaveLength(45)
    expect(posters['f44|2020']).toEqual(poster('F44.jpg'))
  })

  it('lets a slow film hold up only its own batch', async () => {
    let release
    const slow = new Promise((resolve) => { release = resolve })
    const posters = {}
    const done = run(async (url, options) => {
      if (options.body.includes('"F7"')) await slow
      return answer(url, options)
    }, { onFound: (found) => Object.assign(posters, found) })
    await vi.waitFor(() => expect(Object.keys(posters)).toHaveLength(40))
    release()
    await done
    expect(Object.keys(posters)).toHaveLength(45)
  })

  it('tries a failed batch, or a failed film, once more', async () => {
    const failing = new Set(['F5', 'F20'])
    const fetch = vi.fn(async (url, options) => {
      const batch = JSON.parse(options.body)
      if (failing.delete('F5') && batch[0].title === 'F5') throw new TypeError('fetch failed')
      const found = await (await answer(url, options)).json()
      return { ok: true, json: async () => found.map((film, i) => (batch[i].title === 'F20' && failing.delete('F20') ? null : film)) }
    })
    const posters = await run(fetch)
    expect(Object.values(posters).filter(Boolean)).toHaveLength(45)
  })

  it('answers null for what fails twice, and soon stops asking when nothing works', async () => {
    const offline = async () => { throw new TypeError('fetch failed') }
    const html = async () => ({ ok: true, json: async () => JSON.parse('<!doctype html>') })
    for (const failing of [offline, html, async () => ({ ok: false })]) {
      const fetch = vi.fn(failing)
      const posters = await run(fetch)
      expect(fetch.mock.calls.length).toBeLessThanOrEqual(12)
      expect(Object.keys(posters)).toHaveLength(45)
      expect(Object.values(posters).every((film) => film === null)).toBe(true)
    }
    const partly = vi.fn(async (url, options) => (options.body.includes('"F0"') ? { ok: false } : answer(url, options)))
    const posters = await run(partly)
    expect(posters['f0|2020']).toBeNull()
    expect(posters['f5|2020']).toEqual(poster('F5.jpg'))
    expect(partly).toHaveBeenCalledTimes(10)
  })

  it('sends and reports nothing more once aborted', async () => {
    const request = new AbortController()
    const fetch = vi.fn(answer)
    const onFound = vi.fn(() => request.abort())
    await run(fetch, { onFound, signal: request.signal })
    expect(onFound).toHaveBeenCalledOnce()
    expect(fetch.mock.calls.length).toBeLessThanOrEqual(4)

    const during = new AbortController()
    const unused = vi.fn()
    await run(async () => { during.abort(); throw new Error('aborted') }, { onFound: unused, signal: during.signal })
    expect(unused).not.toHaveBeenCalled()
  })

  it('asks only for films without an answer, and sends nothing for none', async () => {
    const some = films.slice(0, 4)
    const known = { 'f0|2020': poster('F0.jpg'), 'f1|2020': poster(null), 'f2|2020': null }
    expect(withoutAnswer(some, known)).toEqual(some.slice(2))
    expect(Object.keys(answersFor(some.slice(1), known))).toEqual(['f1|2020'])
    const fetch = vi.fn()
    await fetchPosters([], { fetch, onFound: fetch })
    expect(fetch).not.toHaveBeenCalled()
  })
})
