import { detailsOf, isPending, rankDirectors, yearFilms } from '../data/directors.js'

const AT_LEAST = 3 // different films, to be the actor of the year

/**
 * The actor of the year as { id, name, photo, count, films, tied }, or null: of those with a photo, the one in
 * the most different films, at least three; then the highest average rating, then the latest watch. Only a
 * film's first five cast members are known. `tied` says someone else was in as many. `films` are in the order
 * last watched. Null while any film is still being looked up. No card shows this yet.
 */
export function pickActor(credits, posters, found = {}, broken = new Set()) {
  const films = yearFilms(credits)
  if (isPending(films, posters, found)) return null
  const casts = Object.fromEntries(films.filter(({ key }) => !posters[key]?.isShow)
    .map(({ key }) => [key, detailsOf(key, posters, found)?.cast]))
  // The ranking is the same as for directors.
  const everyone = rankDirectors(credits, casts, AT_LEAST)
  const best = everyone.find(({ photo }) => photo && !broken.has(photo))
  if (!best) return null
  const { id, name, photo } = best
  return {
    id,
    name,
    photo,
    count: best.films.length,
    tied: everyone.some((other) => other !== best && other.films.length === best.films.length),
    films: best.films
      .toSorted((a, b) => a.watchedDate.localeCompare(b.watchedDate))
      .map(({ key, title, year }) => ({ title, year, poster: posters[key]?.poster ?? null })),
  }
}
