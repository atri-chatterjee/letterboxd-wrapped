import JSZip from 'jszip'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { parseExport, parseUpload } from '../src/data/parseExport.js'
import { fetchPosters, getPosterFilms, withPosters } from '../src/data/posters.js'
import { excerpt, parseReviews, toPlainText } from '../src/data/reviews.js'
import { loadDiary, loadReviews, saveDiary } from '../src/data/savedDiary.js'
import { getStats } from '../src/stats/getStats.js'
import { getCards } from '../src/story/cards.js'
import { getCardText } from '../src/story/cardText.js'
import { diary, diaryCsv } from './helpers.js'

const HEADER = 'Date,Name,Year,Letterboxd URI,Rating,Rewatch,Review,Tags,Watched Date'
const csv = (...rows) => [HEADER, ...rows].join('\n')
const review = (title, watchedDate, text, year = 2026) => ({ title, year, rating: 4, watchedDate, text })
const ENTRIES = diary([
  ['2025-05-01', 'Old', '2025', '5'],
  ['2026-01-01', 'Best', '2026', '5'],
  ['2026-01-02', 'Next', '2026', '4'],
  ['2026-01-03', 'Last', '2026', '3'],
  ['2026-02-01', 'Best', '2026', '5'],
])
const REVIEWS = [
  review('Old', '2025-05-01', 'From another year, and much the longest of all of these reviews.', 2025),
  review('Best', '2026-01-01', 'Short one.'),
  review('Best', '2026-02-01', 'The second viewing was even better.'),
  review('Next', '2026-01-02', 'Fine.'),
]

afterEach(() => vi.unstubAllGlobals())

describe('parseReviews', () => {
  it('turns HTML into plain text with its paragraphs', () => {
    expect(toPlainText('<p>I <b>loved</b> it &amp; you&#39;ll too.</p><p>Twice<br/>over <3</p>'))
      .toBe("I loved it & you'll too.\n\nTwice\nover <3")
  })
  it('reads commas, quotes and line breaks, and falls back to Date', () => {
    const [found] = parseReviews(csv('2026-03-04,"Me, Myself",2000,u,4.5,,"He said ""go"",\nand <i>went</i>",,'))
    expect(found).toEqual({ title: 'Me, Myself', year: 2000, rating: 4.5, watchedDate: '2026-03-04', text: 'He said "go",\nand went' })
  })
  it('gives nothing for missing columns or a damaged file', () => {
    expect(parseReviews('Name,Year\nA,2000')).toEqual([])
    expect(parseReviews('"\u0000\u0001 not a csv')).toEqual([])
  })
})

describe('reviews in an upload', () => {
  const zipOf = async (files) => {
    const zip = new JSZip()
    for (const [path, text] of Object.entries(files)) zip.file(path, text)
    return zip.generateAsync({ type: 'uint8array' })
  }
  const DIARY = diaryCsv([['2026-01-01', 'A']])
  const ROW = (text) => csv(`2026-01-01,A,2020,u,4,,${text},,2026-01-01`)
  it('reads the reviews beside the diary, not the deleted ones', async () => {
    const zip = await zipOf({ 'x/diary.csv': DIARY, 'x/reviews.csv': ROW('kept'), 'x/deleted/reviews.csv': ROW('gone'), 'reviews.csv': ROW('elsewhere') })
    expect((await parseExport(zip)).reviews.map(({ text }) => text)).toEqual(['kept'])
  })
  it('imports without a reviews file, and from a lone diary.csv', async () => {
    expect((await parseExport(await zipOf({ 'diary.csv': DIARY }))).reviews).toEqual([])
    expect((await parseUpload(new File([DIARY], 'diary.csv'))).reviews).toEqual([])
  })
})

describe('saved reviews', () => {
  const store = (limit = Infinity) => {
    const saved = new Map()
    vi.stubGlobal('localStorage', {
      getItem: (key) => saved.get(key) ?? null,
      setItem: (key, value) => {
        if (value.length > limit) throw new Error('full')
        saved.set(key, value)
      },
      removeItem: (key) => void saved.delete(key),
    })
    return saved
  }
  it('come back with the diary', () => {
    store()
    saveDiary(ENTRIES, REVIEWS)
    expect(loadReviews()).toEqual(REVIEWS)
  })
  it('are not needed to open an earlier save', () => {
    store()
    saveDiary(ENTRIES)
    expect([loadDiary().length, loadReviews()]).toEqual([5, []])
  })
  it('are dropped when storage is too small for them', () => {
    store(300)
    saveDiary(ENTRIES, [review('Best', '2026-01-01', 'x'.repeat(400))])
    expect([loadDiary().length, loadReviews()]).toEqual([5, []])
  })
})

describe('review stats', () => {
  const stats = getStats(ENTRIES, 2026, null, REVIEWS)
  it('cover the chosen year, taking the longer review of a film seen twice', () => {
    expect([stats.reviews.count, stats.reviews.words]).toEqual([3, 9])
    expect(stats.reviews.longest).toEqual({ title: 'Best', year: 2026, text: 'The second viewing was even better.', words: 6 })
    expect(stats.reviews.ofTopFilm).toEqual(stats.reviews.longest)
  })
  it('leave out TV shows', () => {
    expect(getStats(ENTRIES, 2026, { 'best|2026': { isShow: true } }, REVIEWS).reviews.count).toBe(1)
  })
  it('follow the number 1 film the top 10 shows', () => {
    const more = getStats(diary(['Best', 'Next', 'Third', 'Last'].map((title, i) => [`2026-01-0${i + 1}`, title, '2026', String(5 - i)])), 2026, null, REVIEWS)
    const found = (poster) => ({ poster, genres: [] })
    const shown = withPosters(more, { 'best|2026': found(null), 'next|2026': found('n'), 'third|2026': found('t'), 'last|2026': found('l') })
    expect([more.reviews.ofTopFilm.title, shown.reviews.ofTopFilm.title]).toEqual(['Best', 'Next'])
  })
  it('quote number 1 on the top films card, briefly, and only with its review', () => {
    expect(getCards(stats).map(({ id }) => id)).not.toContain('review')
    expect(getCardText('top-films', stats).quote).toBe('The second viewing was even better.')
    expect(getCardText('top-films', getStats(ENTRIES, 2026)).quote).toBeNull()
    const long = getStats(ENTRIES, 2026, null, [review('Best', '2026-01-01', 'word '.repeat(80))])
    expect(getCardText('top-films', long).quote.length).toBeLessThanOrEqual(120)
  })
  it('send nothing from a review to the poster lookup', async () => {
    const bodies = []
    const fetch = async (_, { body }) => {
      bodies.push(body)
      return { ok: true, json: async () => JSON.parse(body).map(() => ({ poster: null })) }
    }
    await fetchPosters(getPosterFilms(stats), { fetch, onFound: () => {} })
    for (const film of JSON.parse(bodies[0])) expect(Object.keys(film)).toEqual(['title', 'year'])
    expect(bodies.join()).not.toMatch(/viewing|Short one/)
  })
})

describe('excerpt', () => {
  it('keeps a short review whole', () => expect(excerpt('So\n\ngood.')).toBe('So good.'))
  it('cuts after a sentence, or between words', () => {
    const sentence = 'This is a sentence that is long enough to stand alone as a whole quote.'
    expect(excerpt(`${sentence} ${'more '.repeat(60)}`)).toBe(sentence)
    const cut = excerpt('word '.repeat(80))
    expect(cut.length).toBeLessThanOrEqual(200)
    expect(cut).toMatch(/word…$/)
    expect(excerpt('字'.repeat(300))).toHaveLength(200)
  })
})
