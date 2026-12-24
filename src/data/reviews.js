import Papa from 'papaparse'
import { parseDay } from './dates.js'
import { filmKey } from './parseDiary.js'

// Reviews stay in the browser. Nothing here is ever part of the poster lookup.

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', hellip: '…', mdash: '—', ndash: '–', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”' }

function decodeEntity(match, name) {
  if (name[0] !== '#') return ENTITIES[name.toLowerCase()] ?? match
  const code = name[1].toLowerCase() === 'x' ? Number.parseInt(name.slice(2), 16) : Number(name.slice(1))
  return code <= 0x10ffff ? String.fromCodePoint(code) : match
}

/** A review's HTML as plain text, keeping its paragraphs. A lone "<", as in "<3", stays. */
export function toPlainText(html) {
  return html
    .replace(/\r\n?/g, '\n')
    .replace(/<br\s*\/?>\n?/gi, '\n')
    .replace(/<\/(p|div|blockquote|li)>/gi, '\n\n')
    .replace(/<\/?[a-z][^<>]*>/gi, '')
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, decodeEntity)
    .replace(/[^\S\n]+/g, ' ')
    .replace(/ ?\n ?/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

/** reviews.csv as [{ title, year, rating, watchedDate, text }]. A file that can't be used gives []. */
export function parseReviews(csvText) {
  const { data } = Papa.parse(csvText.replace(/^\uFEFF/, ''), {
    header: true,
    skipEmptyLines: 'greedy',
    transformHeader: (header) => header.trim(),
  })
  return data.flatMap((row) => {
    const title = (row.Name ?? '').trim()
    const watchedDate = (row['Watched Date'] ?? '').trim() || (row.Date ?? '').trim()
    const text = toPlainText(row.Review ?? '')
    if (!title || !text || !parseDay(watchedDate)) return []
    const year = /^\d{4}$/.test((row.Year ?? '').trim()) ? Number(row.Year) : null
    const rating = Number.parseFloat(row.Rating)
    return [{ title, year, rating: rating >= 0.5 && rating <= 5 ? rating : null, watchedDate, text }]
  })
}

const countWords = (text) => text.split(/\s+/).filter(Boolean).length
const longer = (best, review) => (!best || review.words > best.words ? review : best)

/** The year's review stats. `byFilm` holds each film's longest review, by filmKey. TV shows are left out. */
export function getReviewStats(reviews, year, details = null) {
  const inYear = reviews
    .filter((review) => parseDay(review.watchedDate).year === year && !details?.[filmKey(review.title, review.year)]?.isShow)
    .map(({ title, year, text }) => ({ title, year, text, words: countWords(text) }))
  const byFilm = new Map()
  for (const review of inYear) {
    const key = filmKey(review.title, review.year)
    byFilm.set(key, longer(byFilm.get(key), review))
  }
  return {
    count: inYear.length,
    words: inYear.reduce((sum, { words }) => sum + words, 0),
    longest: inYear.reduce(longer, null),
    byFilm: Object.fromEntries(byFilm),
  }
}

/** The review of the first of these films, or null. */
export const reviewOfTop = (byFilm, films) => (films[0] && byFilm[filmKey(films[0].title, films[0].year)]) || null

const SENTENCE_END = /[.!?…]["'”’)]*(?=\s)|[。！？]/g
const SHORTEST_SENTENCE = 60 // a cut at a sentence end this early would say too little

/** A review as a quote of at most `limit` characters, cut after a sentence if it can be, else between words. */
export function excerpt(text, limit = 200) {
  const line = text.replace(/\s+/g, ' ').trim()
  if (line.length <= limit) return line
  const end = [...line.slice(0, limit + 1).matchAll(SENTENCE_END)]
    .map((match) => match.index + match[0].length)
    .filter((at) => at <= limit)
    .at(-1)
  if (end >= SHORTEST_SENTENCE) return line.slice(0, end)
  const space = line.lastIndexOf(' ', limit - 1)
  const cut = space > limit / 2 ? line.slice(0, space) : line.slice(0, limit - 1).replace(/[\ud800-\udbff]$/, '')
  return `${cut.replace(/[,;:–—-]+$/, '')}…`
}
