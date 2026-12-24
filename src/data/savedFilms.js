const KEY = 'letterboxd-wrapped-films'
const VERSION = 3 // raise this when an answer gets new fields or films are matched differently; older saves are then dropped
const MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000 // then a film is looked up again

const isPoster = (url) => url === null || (typeof url === 'string' && /^https:\/\/image\.tmdb\.org\/t\/p\/\w+\/[\w-]+\.\w+$/.test(url))
const isNumber = (value) => value === null || Number.isFinite(value)

/** One saved row back to an answer, or null if it is damaged or too old. */
function toAnswer(row, now) {
  if (!Array.isArray(row)) return null
  const [savedAt, poster, genres, language, average, votes, isShow, released = null] = row
  const valid =
    Number.isFinite(savedAt) && savedAt <= now && now - savedAt < MAX_AGE_MS &&
    isPoster(poster) &&
    Array.isArray(genres) && genres.every((genre) => typeof genre === 'string') &&
    (language === null || typeof language === 'string') &&
    isNumber(average) && isNumber(votes) && isNumber(released) &&
    typeof isShow === 'boolean'
  return valid ? { poster, genres, language, average, votes, ...(isShow && { isShow }), ...(released && { released }) } : null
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
    .map(([key, { poster, genres, language = null, average = null, votes = null, isShow = false, released = null }]) =>
      [key, [now, poster, genres, language, average, votes, isShow, released]])
  if (!rows.length) return
  try {
    const kept = usable(readRows(), now).map(([key, row]) => [key, row])
    localStorage.setItem(KEY, JSON.stringify({ version: VERSION, films: Object.fromEntries([...kept, ...rows]) }))
  } catch {
    // The films are looked up again next time.
  }
}

export function clearFilms() {
  try {
    localStorage.removeItem(KEY)
  } catch {
    // Storage is blocked, so there is nothing saved to remove.
  }
}
