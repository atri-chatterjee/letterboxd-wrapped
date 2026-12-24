import Papa from 'papaparse'
import { parseDay } from './dates.js'

const REQUIRED_COLUMNS = ['Name', 'Watched Date']

export class ExportError extends Error {
  constructor(code, message) {
    super(message)
    this.name = 'ExportError'
    this.code = code
  }
}

/** Every diary row has its own Letterboxd URI, so a film is identified by title + year. */
export function filmKey(title, year) {
  return `${title.toLowerCase()}|${year ?? ''}`
}

function parseRating(text) {
  const rating = Number.parseFloat(text)
  return rating >= 0.5 && rating <= 5 && Number.isInteger(rating * 2) ? rating : null
}

function parseYear(text) {
  const value = (text ?? '').trim()
  return /^\d{4}$/.test(value) ? Number(value) : null
}

/**
 * Parses diary.csv text into entries, oldest first.
 * Rows without a title or a valid Watched Date are dropped and counted in `skipped`.
 */
export function parseDiary(csvText) {
  const { data, meta } = Papa.parse(csvText.replace(/^\uFEFF/, ''), {
    header: true,
    skipEmptyLines: 'greedy',
    transformHeader: (header) => header.trim(),
  })

  const missing = REQUIRED_COLUMNS.filter((column) => !meta.fields?.includes(column))
  if (missing.length) {
    throw new ExportError('bad-columns', `diary.csv is missing: ${missing.join(', ')}`)
  }

  const entries = []
  let skipped = 0
  data.forEach((row, index) => {
    const title = (row.Name ?? '').trim()
    const watched = parseDay(row['Watched Date'])
    if (!title || !watched) {
      skipped += 1
      return
    }
    const year = parseYear(row.Year)
    entries.push({
      id: index,
      filmKey: filmKey(title, year),
      title,
      year,
      uri: (row['Letterboxd URI'] ?? '').trim() || null,
      rating: parseRating(row.Rating),
      markedRewatch: (row.Rewatch ?? '').trim().toLowerCase() === 'yes',
      watchedDate: row['Watched Date'].trim(),
      watched,
    })
  })

  // Same-day films keep the order they have in the file.
  entries.sort((a, b) => a.watched.dayNumber - b.watched.dayNumber || a.id - b.id)
  return { entries, skipped }
}
