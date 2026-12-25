import { EventEmitter } from 'node:events'
import { Readable } from 'node:stream'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createPostersEndpoint, createPostersHandler, postersPlugin } from '../server/postersPlugin.js'
import { createFilmFinder } from '../server/tmdb.js'
import { answersFor, fetchPosters, getPosterFilms, withoutAnswer, withoutShows, withoutSpecials, withPosters } from '../src/data/posters.js'
import { getStats } from '../src/stats/getStats.js'
import { getSummary } from '../src/story/summary.js'
import { getTicketFilms } from '../src/story/tickets.js'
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

describe('a film TMDB dates a year later than the diary', () => {
  it('counts among that year\'s releases, and keeps counting once saved', async () => {
    const { find } = fakeTmdb((params, kind) => (kind === 'tv' || params.primary_release_year ? [] : [movie('Late One', 2026)]))
    const found = await find({ title: 'Late One', year: 2025 })
    expect(found.released).toBe(2026)

    const entries = diary([['2026-03-01', 'Late One', '2025', '4.5'], ['2026-03-02', 'New', '2026', '3']])
    const details = { 'late one|2025': found }
    expect(getStats(entries, 2026).topReleases.map((film) => film.title)).toEqual(['New'])
    const stats = getStats(entries, 2026, details)
    expect(stats.topReleases.map((film) => film.title)).toEqual(['Late One', 'New'])
    expect(withPosters(stats, details).topReleases.map((film) => film.title)).toEqual(['Late One', 'New'])
    // It is looked up ahead of the rest of the year, even when no card names it yet.
    const filler = Array.from({ length: 12 }, (_, i) => [`2026-01-${10 + i}`, `Old ${i}`, '1990', '5'])
    const busy = diary([...filler, ['2026-03-01', 'Late One', '2025', '4.5'], ['2026-03-02', 'Last', '1990', '1']])
    const order = getPosterFilms(getStats(busy, 2026)).map((film) => film.title)
    expect(order.indexOf('Late One')).toBeLessThan(order.indexOf('Old 1'))
  })
})

describe('createFilmFinder', () => {
  const rated = (title, year, votes, poster_path) => ({ ...movie(title, year, poster_path), vote_count: votes })
  const show = (name, year, votes) => ({ id: 7, name, original_name: name, first_air_date: `${year}-02-01`, vote_count: votes, genre_ids: [18], original_language: 'en' })

  it('takes an exact title one year off over a loose first result', async () => {
    const { find } = fakeTmdb((params, kind) => {
      if (kind === 'tv') return []
      return params.primary_release_year ? [rated('Arrival of the Hunters', 2015, 3, '/loose.jpg')] : [rated('Arrival', 2016, 9000, '/arrival.jpg')]
    })
    expect(await find({ title: 'Arrival', year: 2015 })).toMatchObject({ poster: `${IMAGE}/arrival.jpg` })
  })

  it('takes a famous film over an obscure namesake with the right year', async () => {
    const famous = rated('Gravity', 2014, 9000, '/famous.jpg')
    const answer = (obscure) => (params, kind) => (kind === 'tv' ? [] : params.primary_release_year ? [obscure] : [obscure, famous])
    expect(await fakeTmdb(answer(rated('Gravity', 2013, 4, '/obscure.jpg'))).find({ title: 'Gravity', year: 2013 })).toMatchObject({ poster: `${IMAGE}/famous.jpg` })
    // A namesake that is known well enough keeps its place.
    expect(await fakeTmdb(answer(rated('Gravity', 2013, 1200, '/known.jpg'))).find({ title: 'Gravity', year: 2013 })).toMatchObject({ poster: `${IMAGE}/known.jpg` })
  })

  it('removes a well-known series that shares its name with a barely-known film', async () => {
    const { find } = fakeTmdb((params, kind) => (kind === 'tv' ? [show('Chernobyl', 2019, 7000)] : [rated('Chernobyl', 2019, 2, '/short.jpg')]))
    expect(await find({ title: 'Chernobyl', year: 2019 })).toEqual({ poster: null, genres: [], isShow: true })
  })

  it('keeps an episode of a series, with the poster of its season', async () => {
    const paths = []
    const answers = {
      '/3/search/movie': { results: [] },
      '/3/tv/7': { seasons: [{ season_number: 1, air_date: '2011-12-04' }, { season_number: 4, air_date: '2017-12-29', poster_path: '/season4.jpg' }] },
      '/3/tv/7/season/4': { episodes: [{ name: 'USS Callister', air_date: '2017-12-29' }] },
    }
    const fetch = async (url) => {
      const { pathname, searchParams } = new URL(url)
      paths.push(pathname)
      const body = pathname === '/3/search/tv' ? { results: searchParams.get('query') === 'Black Mirror' ? [show('Black Mirror', 2011, 5000)] : [] } : answers[pathname]
      return { ok: true, json: async () => body }
    }
    const find = createFilmFinder({ apiKey: KEY, fetch })
    expect(await find({ title: 'Black Mirror: USS Callister', year: 2017 })).toEqual({ poster: `${IMAGE}/season4.jpg`, genres: ['Drama'], language: 'en', average: null, votes: null })
    expect(paths).not.toContain('/3/tv/7/season/1') // too long before to hold it
    // An episode the show doesn't have stays a film without a poster.
    expect(await find({ title: 'Black Mirror: Nothing Like It', year: 2017 })).toEqual(NOTHING)
  })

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

  it('drops the oldest answers past its limit, but never a lookup still running', async () => {
    const asked = []
    let release
    const held = new Promise((resolve) => { release = resolve })
    const find = createFilmFinder({ apiKey: KEY, maxSaved: 2, perSecond: Infinity, fetch: async (url) => {
      const title = new URL(url).searchParams.get('query')
      asked.push(title)
      if (title === 'Slow') await held
      return { ok: true, json: async () => ({ results: [movie(title, 2000)] }) }
    } })
    const ask = (title) => find({ title, year: 2000 })
    const times = (title) => asked.filter((one) => one === title).length

    const slow = ask('Slow') // the oldest of all
    for (const title of ['A', 'B', 'C']) await ask(title)
    const again = ask('Slow')
    await ask('C') // still kept
    await ask('A') // was dropped
    expect(['Slow', 'A', 'B', 'C'].map(times)).toEqual([1, 2, 1, 1])
    release()
    expect(await again).toBe(await slow)
  })

  it('starts at most so many requests a second, and has at most so many open', async () => {
    let running = 0
    let most = 0
    const started = []
    const fetch = async (url) => {
      started.push(Date.now())
      most = Math.max(most, ++running)
      await new Promise((resolve) => setTimeout(resolve, 30))
      running -= 1
      return { ok: true, json: async () => ({ results: [movie(new URL(url).searchParams.get('query'), 2020)] }) }
    }
    const ask = (limits, count) => {
      const find = createFilmFinder({ apiKey: KEY, fetch, ...limits })
      return Promise.all(Array.from({ length: count }, (_, i) => find({ title: `Film ${i}`, year: 2020 })))
    }
    await ask({ perSecond: Infinity, maxOpen: 4 }, 12)
    expect(most).toBe(4)
    started.length = 0
    vi.useFakeTimers() // so that a busy computer can't change the times
    const all = ask({ perSecond: 100 }, 20)
    await vi.advanceTimersByTimeAsync(1000)
    await all
    vi.useRealTimers()
    expect(started.at(-1) - started[0]).toBe(160) // the first 4 at once, then 16 more, 10 ms apart
  })

  it('gives each page a turn, so a short list is not stuck behind a long one', async () => {
    const calls = []
    const slow = createFilmFinder({ apiKey: KEY, maxOpen: 1, perSecond: Infinity, fetch: async (url) => {
      const title = new URL(url).searchParams.get('query')
      calls.push(title)
      return { ok: true, json: async () => ({ results: [movie(title, 2020)] }) }
    } })
    const first = new AbortController().signal
    const second = new AbortController().signal
    await Promise.all([
      ...['A', 'B', 'C', 'D'].map((title) => slow({ title, year: 2020 }, first)),
      ...['Y', 'Z'].map((title) => slow({ title, year: 2020 }, second)),
    ])
    expect(calls).toEqual(['A', 'B', 'Y', 'C', 'Z', 'D'])
  })
})

describe('a 429 from TMDB', () => {
  afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks() })
  const busy = (retryAfter) => ({ ok: false, status: 429, headers: new Headers(retryAfter ? { 'Retry-After': retryAfter } : {}) })
  const found = { ok: true, json: async () => ({ results: [movie('Jaws', 1975)] }) }
  /** A lookup under a stopped clock, and the times of its requests. */
  function ask(...answers) {
    vi.useFakeTimers()
    vi.spyOn(Math, 'random').mockReturnValue(0.5)
    const at = []
    const start = Date.now()
    const find = createFilmFinder({ apiKey: KEY, fetch: async () => { at.push(Date.now() - start); return answers[at.length - 1] ?? answers.at(-1) } })
    return { at, result: find({ title: 'Jaws', year: 1975 }).catch((error) => error) }
  }

  it('is waited out for as long as Retry-After says', async () => {
    const { at, result } = ask(busy('2'), found)
    await vi.advanceTimersByTimeAsync(5000)
    expect(await result).toMatchObject({ poster: `${IMAGE}/Jaws.jpg` })
    expect(at).toEqual([0, 2250])
  })

  it('without Retry-After is waited out for longer each time, then given up', async () => {
    const { at, result } = ask(busy())
    await vi.advanceTimersByTimeAsync(20_000)
    expect((await result).message).toBe('TMDB answered 429')
    expect(at).toEqual([0, 500, 1500, 3500, 7500])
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
    return { asked, titles: () => asked.map(({ title }) => title), find: createFilmFinder({ apiKey: KEY, fetch, maxOpen: 4, perSecond: Infinity }) }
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
  it('answers what it has when time runs out, marked as partial', async () => {
    const warn = vi.fn()
    const signals = []
    const findFilm = ({ title }, signal) => {
      signals.push(signal)
      return title === 'A' ? Promise.resolve(poster('a.jpg')) : new Promise(() => {})
    }
    const post = createPostersEndpoint({ findFilm, warn, workMs: 20 })
    const response = await post(new Request('http://localhost/api/posters', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify([{ title: 'A', year: 2020 }, { title: 'B', year: 2020 }]),
    }))
    expect([response.status, response.headers.get('X-Posters-Partial')]).toEqual([200, '1'])
    expect(await response.json()).toEqual([poster('a.jpg'), null])
    expect(signals[1].aborted).toBe(true) // so the lookup is dropped
    expect(warn).toHaveBeenCalledWith('Posters: ran out of time with 1 of 2 lookups unanswered.')
  })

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

  it('says whether a rated film is still unanswered', () => {
    const stats = getStats(diary([['2026-01-01', 'A', '2020', '5'], ['2026-01-02', 'B', '2020', '4'], ['2026-01-03', 'C']]), 2026)
    expect(withPosters(stats, { 'a|2020': poster('a.jpg') }).ratedPending).toBe(true)
    // C isn't rated, so it doesn't matter, and a failed lookup counts as answered.
    expect(withPosters(stats, { 'a|2020': poster('a.jpg'), 'b|2020': null }).ratedPending).toBe(false)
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

  it('completes a partial answer by asking again for only what is missing', async () => {
    const fetch = vi.fn(async (url, options) => {
      const batch = JSON.parse(options.body)
      const all = await (await answer(url, options)).json()
      return { ok: true, json: async () => (fetch.mock.calls.length <= 9 ? all.map((film, i) => (i < 3 ? film : null)) : all) }
    })
    const posters = await run(fetch)
    expect(asked(fetch).slice(9).flat()).toEqual(films.filter((_, i) => i % 5 >= 3))
    expect(Object.values(posters).filter(Boolean)).toHaveLength(45)
  })

  it('gives up after three more tries, and after so many requests', async () => {
    const nothing = async (_, { body }) => ({ ok: true, json: async () => JSON.parse(body).map(() => null) })
    const few = vi.fn(nothing)
    const posters = await run(few)
    expect(few).toHaveBeenCalledTimes(9 * 4)
    expect(Object.values(posters)).toEqual(Array(45).fill(null))
    const many = vi.fn(nothing)
    await fetchPosters(Array.from({ length: 200 }, (_, i) => ({ title: `G${i}`, year: 2020 })), { fetch: many, pause: 0, onFound: () => {} })
    expect(many).toHaveBeenCalledTimes(40 + 40)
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
      expect(fetch.mock.calls.length).toBeLessThanOrEqual(24)
      expect(Object.keys(posters)).toHaveLength(45)
      expect(Object.values(posters).every((film) => film === null)).toBe(true)
    }
    const partly = vi.fn(async (url, options) => (options.body.includes('"F0"') ? { ok: false } : answer(url, options)))
    const posters = await run(partly)
    expect(posters['f0|2020']).toBeNull()
    expect(posters['f5|2020']).toEqual(poster('F5.jpg'))
    expect(partly).toHaveBeenCalledTimes(12)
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

describe('comedy and TV specials', () => {
  const titles = ['Special Hour', ...Array.from({ length: 11 }, (_, i) => `Film ${i + 1}`)]
  const entries = diary(titles.map((title, i) => [`2026-01-${String(i + 1).padStart(2, '0')}`, title, 2026, i === 0 ? 5 : 4]))
  const answer = { poster: 'https://image.tmdb.org/t/p/w342/a.jpg', genres: [], average: 7, votes: 500 }
  const posters = Object.fromEntries(titles.map((title) => [`${title.toLowerCase()}|2026`, answer]))
  const stats = withPosters(getStats(entries, 2026), posters)

  it('leaves them out of the top films, and the next film moves up', () => {
    const kept = withoutSpecials(stats, posters, { 'special hour|2026': { special: true } })
    expect(stats.topReleases[0].title).toBe('Special Hour')
    for (const list of [kept.topReleases, kept.bestFilms]) {
      expect(list).toHaveLength(10)
      expect(list.map((film) => film.title)).not.toContain('Special Hour')
    }
    expect(getSummary(kept).films.map((film) => film.title)).toEqual(kept.topReleases.slice(0, 5).map((film) => film.title))
    expect(getTicketFilms(kept).map((film) => film.title)).not.toContain('Special Hour')
    expect([kept.totalEntries, kept.rankedFilms.length, kept.posterWall.length]).toEqual([12, 12, 12])
  })

  it('reads the answer too, and changes nothing when there are none', () => {
    const saved = { ...posters, 'special hour|2026': { ...answer, special: true } }
    expect(withoutSpecials(stats, saved).topReleases[0].title).not.toBe('Special Hour')
    expect(withoutSpecials(stats, posters)).toBe(stats)
  })
})
