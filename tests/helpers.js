import { parseDiary } from '../src/data/parseDiary.js'

export const HEADER = 'Date,Name,Year,Letterboxd URI,Rating,Rewatch,Tags,Watched Date'

/** Builds diary.csv text from [watchedDate, title, year, rating, rewatch] rows. */
export function diaryCsv(rows) {
  const lines = rows.map(([watched, title, year = '2020', rating = '', rewatch = ''], i) => {
    const name = /[",]/.test(title) ? `"${title.replaceAll('"', '""')}"` : title
    return `2030-01-01,${name},${year},https://boxd.it/t${i},${rating},${rewatch},,${watched}`
  })
  return [HEADER, ...lines].join('\n')
}

export const diary = (rows) => parseDiary(diaryCsv(rows)).entries
