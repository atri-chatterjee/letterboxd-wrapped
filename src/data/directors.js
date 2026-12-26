import { filmKey } from './parseDiary.js'
import { fetchPosters } from './posters.js'

const AT_LEAST = 2 // different films, to be a director of the year
const BATCH = 10 // one request to TMDB each, so a bigger batch than for posters and fewer calls to the server
// Past this many films the batch is the most the server takes, so that 1,000 stay at 250 calls in all, under the
// live site's 300. It isn't the rule, because a busy server leaves more of a big batch unanswered.
const BIG_YEAR = 500

/**
 * A film's { directors, runtime, cast, countries }: in its answer, else as looked up since. Null if the lookup
 * failed, undefined if unanswered.
 */
export const detailsOf = (key, posters, found) => (posters[key]?.directors ? posters[key] : found[key])
const directorsOf = (key, posters, found) => {
  const details = detailsOf(key, posters, found)
  return details && details.directors
}

/** Whether this film's answer says there are directors to ask for. */
export const asksFor = (answer) => Boolean(answer?.id) && !answer.isShow

/** The year's films once each, with the best rating given this year and the latest watch. */
export function yearFilms(credits) {
  const films = new Map()
  for (const { title, year, rating, watchedDate } of credits) {
    const key = filmKey(title, year)
    const seen = films.get(key)
    films.set(key, {
      key,
      title,
      year,
      rating: rating === null ? seen?.rating ?? null : Math.max(rating, seen?.rating ?? 0),
      watchedDate: seen && seen.watchedDate > watchedDate ? seen.watchedDate : watchedDate,
    })
  }
  return [...films.values()]
}

/** A person's films as the slide shows them: your best rated first, then the latest watched. */
export const bestFirst = (a, b) => (b.rating ?? 0) - (a.rating ?? 0) || b.watchedDate.localeCompare(a.watchedDate)

export const shownFilms = (films, posters) => films.toSorted(bestFirst).map(({ key, title, year, rating, watchedDate }) =>
  ({ title, year, rating, watchedDate, poster: posters[key]?.poster ?? null }))

/**
 * Everyone with at least two films this year, best first: the most different films, then the
 * highest average rating, then the latest watch. Films without directors here count for nobody.
 */
export function rankDirectors(credits, directorsByKey, atLeast = AT_LEAST) {
  const people = new Map()
  for (const film of yearFilms(credits)) {
    for (const { id, name, photo } of directorsByKey[film.key] ?? []) {
      const person = people.get(id) ?? { id, name, photo, films: [] }
      person.photo ??= photo
      person.films.push(film)
      people.set(id, person)
    }
  }
  return [...people.values()]
    .filter(({ films }) => films.length >= atLeast)
    .map((person) => {
      const ratings = person.films.flatMap(({ rating }) => (rating === null ? [] : [rating]))
      return {
        ...person,
        average: ratings.length ? ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length : 0,
        latest: person.films.map(({ watchedDate }) => watchedDate).sort().at(-1),
      }
    })
    .sort((a, b) => b.films.length - a.films.length || b.average - a.average || b.latest.localeCompare(a.latest) || a.id - b.id)
}

const WRONG_PHOTOS = 4 // loaded to choose the two wrong answers from

/**
 * For the guess slide: { answer, wrong } as { name, photo }, or null. The answer must be the director the
 * slide names and truly the most watched: nobody level, even counting films whose directors never came.
 * The wrong ones were watched clearly less: two films fewer, or half as many.
 */
function quizFrom(everyone, unknown, broken) {
  const [top, next] = everyone
  const usable = (person) => person.photo && !broken.has(person.photo)
  if (!top || top.films.length < AT_LEAST || !usable(top) || (next?.films.length ?? 0) + unknown >= top.films.length) return null
  const most = Math.max(top.films.length - 2, Math.floor(top.films.length / 2))
  const face = ({ name, photo }) => ({ name, photo })
  const wrong = everyone.slice(1).filter((person) => person.films.length <= most && usable(person)).slice(0, WRONG_PHOTOS)
  return wrong.length < 2 ? null : { answer: face(top), wrong: wrong.map(face) }
}

/** Whether any of these films' answers or details are still being looked up. */
export const isPending = (films, posters, found) => films.some(({ key }) =>
  posters[key] === undefined || (asksFor(posters[key]) && detailsOf(key, posters, found) === undefined))

/**
 * The director of the year as { id, name, photo, count, films }: the best ranked one with a photo, or null.
 * `films` are best rated first (see bestFirst), each with its poster's URL if it has one. `pending` is true,
 * and nobody is named, while any film's answer or directors are still being looked up.
 */
export function pickDirector(credits, posters, found = {}, broken = new Set()) {
  const films = yearFilms(credits)
  const pending = isPending(films, posters, found)
  if (pending) return { director: null, pending }
  const byKey = Object.fromEntries(films.filter(({ key }) => !posters[key]?.isShow).map(({ key }) => [key, directorsOf(key, posters, found)]))
  const everyone = rankDirectors(credits, byKey, 1)
  const unknown = films.filter(({ key }) => posters[key] === null || (asksFor(posters[key]) && directorsOf(key, posters, found) === null)).length
  const quiz = quizFrom(everyone, unknown, broken)
  const best = everyone.find(({ photo, films }) => films.length >= AT_LEAST && photo && !broken.has(photo))
  if (!best) return { director: null, pending, quiz }
  const { id, name, photo } = best
  return {
    pending,
    quiz,
    director: {
      id,
      name,
      photo,
      count: best.films.length,
      films: shownFilms(best.films, posters),
    },
  }
}

/**
 * Looks up the directors, cast, running time and countries of these films, once their posters are in, calling
 * onFound({ filmKey: { directors, runtime, cast, countries } }) with null for each that failed. Only TMDB ids are sent.
 */
export function fetchDetails(credits, posters, { onFound, ...options }) {
  const keys = new Map() // id -> the films with it
  for (const { key } of yearFilms(credits)) {
    const answer = posters[key]
    if (asksFor(answer) && !answer.directors) keys.set(answer.id, [...(keys.get(answer.id) ?? []), key])
  }
  return fetchPosters([...keys.keys()].map((id) => ({ id })), {
    ...options,
    size: keys.size > BIG_YEAR ? 2 * BATCH : BATCH,
    key: ({ id }) => id,
    onFound: (found) => onFound(Object.fromEntries(Object.entries(found)
      .flatMap(([id, answer]) => keys.get(Number(id)).map((key) => [key, answer?.directors ? answer : null])))),
  })
}
