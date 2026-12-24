// Counts which genres come together in widely seen films, decade by decade, for the made-up
// films that the moviegoer types are calibrated on. Saves totals only, no film records.
// Needs TMDB_API_KEY in .env, and sends TMDB nothing from any diary.
//   node scripts/sample-genres.js
import { writeFileSync } from 'node:fs'
import { loadEnv } from 'vite'
import { genreNames } from '../server/genres.js'

const { TMDB_API_KEY } = loadEnv('development', new URL('..', import.meta.url).pathname, 'TMDB_')
if (!TMDB_API_KEY) throw new Error('TMDB_API_KEY is not set in .env')

// Pages of 20 films, the most voted on first: [any language, not in English]
const PAGES = {
  1920: [2, 1], 1930: [2, 1], 1940: [3, 1], 1950: [4, 1], 1960: [4, 2], 1970: [5, 2],
  1980: [7, 2], 1990: [9, 3], 2000: [11, 3], 2010: [13, 4], 2020: [11, 3],
}
const OTHER_LANGUAGES = 'fr|ja|ko|es|it|de|zh|cn|hi|sv|da|pt|ru'

const requests = Object.entries(PAGES).flatMap(([decade, counts]) =>
  counts.flatMap((count, other) =>
    Array.from({ length: count }, (_, i) => ({ decade, page: i + 1, ...(other && { with_original_language: OTHER_LANGUAGES }) }))))

async function discover({ decade, ...params }) {
  const query = new URLSearchParams({
    ...params, sort_by: 'vote_count.desc', include_adult: 'false',
    'primary_release_date.gte': `${decade}-01-01`, 'primary_release_date.lte': `${Number(decade) + 9}-12-31`,
    api_key: TMDB_API_KEY,
  })
  const response = await fetch(`https://api.themoviedb.org/3/discover/movie?${query}`, { signal: AbortSignal.timeout(15000) })
  // Never the URL in an error: it holds the key.
  if (!response.ok) throw new Error(`TMDB answered ${response.status}`)
  return (await response.json()).results.map((movie) => ({ decade, ...movie }))
}

const films = new Map()
let next = 0
await Promise.all(Array.from({ length: 4 }, async () => {
  while (next < requests.length) for (const movie of await discover(requests[next++])) films.set(movie.id, movie)
}))

const totals = Object.fromEntries(Object.keys(PAGES).map((decade) => [decade, {}]))
for (const { decade, genre_ids } of films.values()) {
  const combination = genreNames(genre_ids).join('|')
  if (combination) totals[decade][combination] = (totals[decade][combination] ?? 0) + 1
}
const lines = Object.entries(totals).map(([decade, counts]) => `  ${decade}: ${JSON.stringify(Object.entries(counts).sort(([a], [b]) => a.localeCompare(b)))},`)
writeFileSync(new URL('../tests/genreSample.js', import.meta.url), `// Made by scripts/sample-genres.js from ${films.size} widely seen films on TMDB. Don't edit by hand.
// By release decade: [genres that came together, how many films had exactly those]
export const GENRE_SAMPLE = {
${lines.join('\n')}
}
`)
console.log(`Saved ${films.size} films' totals.`)
