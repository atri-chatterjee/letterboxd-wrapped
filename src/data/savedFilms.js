const KEY = 'letterboxd-wrapped-films'
const VERSION = 7 // raise this when an answer gets new fields or films are matched differently; older saves are then dropped
const MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000 // then a film is looked up again

const isPoster = (url) => url === null || (typeof url === 'string' && /^https:\/\/image\.tmdb\.org\/t\/p\/\w+\/[\w-]+\.\w+$/.test(url))
const isNumber = (value) => value === null || Number.isFinite(value)
const isDirectors = (list) =>
  Array.isArray(list) && list.every((one) => Number.isInteger(one?.id) && typeof one.name === 'string' && isPoster(one.photo))

// Cast photos are saved as the file name only, which is all that differs between them.
const PHOTOS = 'https://image.tmdb.org/t/p/h632'
const toShort = ({ id, name, photo }) => [id, name, photo?.startsWith(PHOTOS) ? photo.slice(PHOTOS.length) : photo]
const fromShort = (one) => (Array.isArray(one) ? { id: one[0], name: one[1], photo: typeof one[2] === 'string' ? PHOTOS + one[2] : one[2] } : null)
const isCountries = (list) => Array.isArray(list) && list.every((code) => typeof code === 'string' && /^[A-Z]{2}$/.test(code))

/** The last six places of a row: what is asked for by a film's id. */
const toRow = ({ directors = null, runtime = null, cast = [], countries = [], special = false, country = null }) =>
  [directors, runtime, directors && cast.map(toShort), directors && countries, Boolean(directors && special), (directors && country) || null]

/** One saved row back to an answer, or null if it is damaged or too old. */
function toAnswer(row, now) {
  if (!Array.isArray(row)) return null
  const [savedAt, poster, genres, language, average, votes, isShow, released = null, id = null, directors = null, runtime = null, cast = null, countries = null, special = false, country = null] = row
  const people = Array.isArray(cast) ? cast.map(fromShort) : cast
  const valid =
    Number.isFinite(savedAt) && savedAt <= now && now - savedAt < MAX_AGE_MS &&
    isPoster(poster) &&
    Array.isArray(genres) && genres.every((genre) => typeof genre === 'string') &&
    (language === null || typeof language === 'string') &&
    isNumber(average) && isNumber(votes) && isNumber(released) && isNumber(id) && (directors === null || isDirectors(directors)) &&
    isNumber(runtime) && (people === null || isDirectors(people)) && (countries === null || isCountries(countries)) &&
    typeof isShow === 'boolean' && typeof special === 'boolean' && (country === null || isCountries([country]))
  return valid ? { poster, genres, language, average, votes, ...(isShow && { isShow }), ...(released && { released }), ...(id && { id }), ...(directors && { directors, runtime, cast: people ?? [], countries: countries ?? [] }), ...(special && { special }), ...(country && { country }) } : null
}

/** The rows of a usable save, by filmKey. A save that can't be used is deleted. */
function readRows() {
  try {
    const text = localStorage.getItem(KEY)
    if (text === null) return {}
    const { version, films } = JSON.parse(text)
    if (version !== VERSION || typeof films !== 'object' || films === null || Array.isArray(films)) throw new Error('Unusable save')
    return films
  } catch {
    clearFilms()
    return {}
  }
}

const usable = (rows, now) => Object.entries(rows).map(([key, row]) => [key, row, toAnswer(row, now)]).filter(([, , answer]) => answer)

/** The remembered answers by filmKey, as fetchPosters reports them. Old and damaged ones are left out. */
export function loadFilms(now = Date.now()) {
  return Object.fromEntries(usable(readRows(), now).map(([key, , answer]) => [key, answer]))
}

/** Adds answers to the remembered ones. Failed lookups (null) and answers without every field aren't kept. If storage is full or blocked, nothing is. */
export function saveFilms(found, now = Date.now()) {
  const rows = Object.entries(found)
    .filter(([, film]) => film && (film.isShow || [film.language, film.average, film.votes].every((value) => value !== undefined)))
    .map(([key, film]) => {
      const { poster, genres, language = null, average = null, votes = null, isShow = false, released = null, id = null } = film
      return [key, [now, poster, genres, language, average, votes, isShow, released, id, ...toRow(film)]]
    })
  if (!rows.length) return
  try {
    const kept = usable(readRows(), now).map(([key, row]) => [key, row])
    localStorage.setItem(KEY, JSON.stringify({ version: VERSION, films: Object.fromEntries([...kept, ...rows]) }))
  } catch {
    // The films are looked up again next time.
  }
}

/** Adds { filmKey: { directors, runtime, cast, countries, special, country } } to films already remembered, which keep their age. Failed lookups (null) aren't kept. */
export function saveDetails(found, now = Date.now()) {
  try {
    const rows = Object.fromEntries(usable(readRows(), now).map(([key, row]) => [key, found[key] ? row.toSpliced(9, 6, ...toRow(found[key])) : row]))
    if (Object.keys(rows).length) localStorage.setItem(KEY, JSON.stringify({ version: VERSION, films: rows }))
  } catch {
    // They are looked up again next time.
  }
}

export function clearFilms() {
  try {
    localStorage.removeItem(KEY)
  } catch {
    // Storage is blocked, so there is nothing saved to remove.
  }
}
