// The countries slide: one country per film, decided on the server by its language (server/country.js).
import { asksFor, detailsOf, yearFilms } from '../data/directors.js'

const MOST_FAILED = 0.1 // of the year's films, before the number would be too far off to tell

/**
 * The year's countries as [{ code, count }], most films first. Each film counts once, however often watched;
 * TV shows and films without a known country don't count, and nor does a film whose lookup failed. Null if more
 * than one film in ten failed. Ask only once every film is answered (see isPending).
 */
export function pickCountries(credits, posters, found = {}) {
  const counts = new Map()
  const films = yearFilms(credits)
  let failed = 0
  for (const { key } of films) {
    const answer = posters[key]
    if (answer === null) {
      failed += 1
      continue
    }
    if (answer?.isShow) continue
    const details = detailsOf(key, posters, found)
    if (asksFor(answer) && !details) failed += 1
    if (details?.country) counts.set(details.country, (counts.get(details.country) ?? 0) + 1)
  }
  if (failed > films.length * MOST_FAILED) return null
  return [...counts].map(([code, count]) => ({ code, count })).sort((a, b) => b.count - a.count || a.code.localeCompare(b.code))
}
