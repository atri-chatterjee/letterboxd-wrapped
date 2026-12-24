// Made-up films and diaries. The export ZIPs are built here, so no .csv or .zip is committed.
import JSZip from 'jszip'

export const SHOW = 'The Long Hallway' // the pretend lookup says this is a TV series
export const NO_POSTER = 'No Picture Show' // found, but without a poster
export const BROKEN_POSTER = 'Broken Frame' // its poster address answers 404

// [title, released, watched, rating, rewatch]
const MAIN_YEAR = [
  ['Copper Harbor', 2025, '2025-01-04', 5],
  ['The Glass Orchard', 2025, '2025-01-18', 4.5],
  ['Night Signal: The Last Tape', 2025, '2025-02-01', 4],
  ['Paper Lanterns', 2025, '2025-03-01', 4],
  ['Salt and Static', 2025, '2025-03-02', 3.5],
  ['A Quiet Meridian', 2025, '2025-03-03', 3],
  ['The Ninth Ferry', 1994, '2025-03-04', 5],
  ['Marigold Run', 1978, '2025-03-08', 4],
  [NO_POSTER, 2001, '2025-03-15', 4.5],
  [BROKEN_POSTER, 2002, '2025-04-05', 4.5],
  [SHOW, 2025, '2025-04-12', 5],
  ['Ashfall Motel', 2003, '2025-05-03', 2.5],
  ['Blue Hour Diner', 2019, '2025-06-07', 3],
  ['Copper Harbor', 2025, '2025-07-05', 5, 'Yes'],
  ['Velvet Tundra', 2024, '2025-08-09', 4],
  ['Last Stop Juniper', 1999, '2025-09-13', 3.5],
]
const EARLIER_YEAR = [
  ['Lantern Street', 2024, '2024-02-03', 4],
  ['The Tin Cartographer', 2024, '2024-04-06', 3.5],
  ['Winter Arcade', 1988, '2024-06-08', 5],
  ['Halfway Lighthouse', 2012, '2024-08-10', 3],
  ['Orchid Relay', 2024, '2024-10-12', 4.5],
]
const long = 'A patient, sunlit chase that keeps finding new ways to slow down and look around. '.repeat(3).trim()
// Which reviews a diary has. Marigold Run is an older film watched in the chosen year.
const REVIEWS = {
  two: [['Copper Harbor', 2025, '2025-01-04', 'Loved every minute.'], ['Marigold Run', 1978, '2025-03-08', long]],
  one: [['Marigold Run', 1978, '2025-03-08', 'Worth the long drive.']],
  // Of the number 1 film, so the top films slide quotes it first.
  oneOfTopFilm: [['Copper Harbor', 2025, '2025-01-04', 'Loved every minute.']],
  none: [],
}

const csv = (rows) => rows.map((row) => row.map((cell) => `"${String(cell ?? '').replaceAll('"', '""')}"`).join(',')).join('\n')

export async function makeZip({ years = 2, reviews = 'two' } = {}) {
  const films = years === 1 ? MAIN_YEAR : [...EARLIER_YEAR, ...MAIN_YEAR]
  const zip = new JSZip()
  zip.file('diary.csv', csv([
    ['Date', 'Name', 'Year', 'Letterboxd URI', 'Rating', 'Rewatch', 'Tags', 'Watched Date'],
    ...films.map(([name, year, watched, rating, rewatch], i) => [watched, name, year, `https://boxd.it/e2e${i}`, rating, rewatch, '', watched]),
  ]))
  zip.file('reviews.csv', csv([
    ['Date', 'Name', 'Year', 'Letterboxd URI', 'Rating', 'Rewatch', 'Review', 'Tags', 'Watched Date'],
    ...REVIEWS[reviews].map(([name, year, watched, text]) => [watched, name, year, 'https://boxd.it/r', 4, '', text, '', watched]),
  ]))
  return { name: 'made-up-export.zip', mimeType: 'application/zip', buffer: await zip.generateAsync({ type: 'nodebuffer' }) }
}
