import JSZip from 'jszip'
import { ExportError, parseDiary } from './parseDiary.js'
import { parseReviews } from './reviews.js'

// The export also holds deleted/diary.csv and orphaned/diary.csv, which are not
// part of the live diary. __MACOSX appears when a ZIP is re-made on a Mac.
const IGNORED_FOLDERS = new Set(['deleted', 'orphaned', '__macosx'])

/** Picks the main diary.csv, however deep the export folder is nested. */
export function findDiaryPath(paths) {
  return (
    paths
      .map((path) => ({ path, parts: path.toLowerCase().split('/') }))
      .filter(({ parts }) => parts.at(-1) === 'diary.csv')
      .filter(({ parts }) => !parts.slice(0, -1).some((folder) => IGNORED_FOLDERS.has(folder)))
      .sort((a, b) => a.parts.length - b.parts.length)[0]?.path ?? null
  )
}

/** Reads a Letterboxd export ZIP (File, Blob, ArrayBuffer or Uint8Array) in memory. */
export async function parseExport(file) {
  let zip
  try {
    zip = await JSZip.loadAsync(file)
  } catch {
    throw new ExportError('not-a-zip', 'That file is not a readable ZIP.')
  }
  const paths = Object.values(zip.files).filter((item) => !item.dir).map((item) => item.name)
  const diaryPath = findDiaryPath(paths)
  if (!diaryPath) {
    throw new ExportError('no-diary', 'No diary.csv in that ZIP. Is it a Letterboxd export?')
  }
  const diary = requireEntries(parseDiary(await zip.file(diaryPath).async('string')))
  return { ...diary, reviews: await readReviews(zip, paths, diaryPath) }
}

/** The reviews.csv beside the diary. Without a usable one there are no reviews, and the import goes on. */
async function readReviews(zip, paths, diaryPath) {
  const wanted = `${diaryPath.slice(0, -'diary.csv'.length)}reviews.csv`
  const path = paths.find((name) => name.toLowerCase() === wanted)
  try {
    return path ? parseReviews(await zip.file(path).async('string')) : []
  } catch {
    return []
  }
}

/** Reads an uploaded File: the export ZIP, or a diary.csv from an unzipped export. */
export async function parseUpload(file) {
  if (/\.csv$/i.test(file.name)) return { ...requireEntries(parseDiary(await file.text())), reviews: [] }
  return parseExport(await file.arrayBuffer())
}

function requireEntries(result) {
  if (!result.entries.length) {
    throw new ExportError('empty-diary', 'Your diary has no dated films yet.')
  }
  return result
}
