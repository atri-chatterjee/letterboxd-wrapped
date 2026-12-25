// "Your cinema": a place that fits the year's genres.
import { filmKey } from '../data/parseDiary.js'

const FEWEST_FILMS = 10 // with genres, as the personas' shares need
const MIN_LOOKED_UP = 0.9 // of the films, as for the personas
const LUCK = 4 // small lists count for less, as in the personas
const STANDS_OUT = 0.6 // how many spreads above usual a cinema's genres must be
// A rare genre barely moves its cinema's total, so this much of one stands out by itself.
const RARE_TIMES = 4
const RARE_FILMS = 5
const RARE_SCORE = 1.5
const SECOND = 0.4 // of the first genre's films, before the reason names a second one
const NAMED = 1.25 // times its usual share, before the reason names a genre
const FAR_MORE = 1.8

/** How much of a year each genre usually is, measured on the made-up viewers in tests/. */
const USUAL = {
  Action: 0.2, Adventure: 0.15, Animation: 0.08, Comedy: 0.3, Crime: 0.14, Documentary: 0.03, Drama: 0.4, Family: 0.09,
  Fantasy: 0.11, History: 0.054, Horror: 0.16, Music: 0.034, Mystery: 0.09, Romance: 0.14, 'Science Fiction': 0.14,
  Thriller: 0.24, 'TV Movie': 0.011, War: 0.033, Western: 0.014,
}

const WORDS = {
  Action: 'action', Adventure: 'adventure', Animation: 'animation', Comedy: 'comedy', Crime: 'crime',
  Documentary: 'documentaries', Drama: 'drama', Family: 'family films', Fantasy: 'fantasy', History: 'history',
  Horror: 'horror', Music: 'music films', Mystery: 'mystery', Romance: 'romance', 'Science Fiction': 'science fiction',
  Thriller: 'thrillers', 'TV Movie': 'TV movies', War: 'war films', Western: 'westerns',
}

/**
 * Sets of genres that go together, the cinema each leads to (some have more than one), with the usual share
 * of all of a set's genres together and how much that varies.
 */
export const CINEMAS = [
  { id: 'late-show', genres: ['Horror', 'Western'], usual: 0.175, spread: 0.103 },
  { id: 'palace', genres: ['Romance', 'Music', 'History'], usual: 0.214, spread: 0.099 },
  { id: 'observatory', genres: ['Science Fiction', 'Fantasy'], usual: 0.243, spread: 0.108 },
  { id: 'rooftop', genres: ['Animation', 'Family'], usual: 0.116, spread: 0.084 },
  { id: 'late-show', genres: ['Crime', 'Thriller', 'Mystery'], usual: 0.341, spread: 0.132 },
  { id: 'library', genres: ['Drama', 'Documentary', 'War', 'TV Movie'], usual: 0.443, spread: 0.148 },
  { id: 'rooftop', genres: ['Action', 'Adventure'], usual: 0.28, spread: 0.13 },
  { id: 'rooftop', genres: ['Comedy'], usual: 0.296, spread: 0.136 },
]
/** For a mixed year, where no set of genres stands out. */
export const MIXED = 'palace'

const capital = (text) => text[0].toUpperCase() + text.slice(1)
const both = (words) => words.join(' and ')

/**
 * The genres of `films` (a list of genre lists) that are true to name for this cinema, most
 * unusual first, two at most. Empty when its genres don't stand out.
 */
function leading(cinema, films) {
  const share = (genre) => films.filter((genres) => genres.includes(genre)).length / films.length
  const named = cinema.genres
    .filter((genre) => share(genre) >= NAMED * USUAL[genre] && share(genre) * films.length >= 3)
    .sort((a, b) => share(b) - share(a))
  return named.filter((genre) => share(genre) >= SECOND * share(named[0])).slice(0, 2)
    .map((genre) => ({ genre, times: share(genre) / USUAL[genre], films: share(genre) * films.length }))
}

/** The line saying why, which holds for this year whichever way it is worded. */
function reasonFor(leads, films) {
  const names = leads.map(({ genre }) => genre)
  const words = both(names.map((genre) => WORDS[genre]))
  const together = films.filter((genres) => genres.some((genre) => names.includes(genre))).length
  const others = Object.keys(USUAL).filter((genre) => !names.includes(genre))
  const most = Math.max(...others.map((genre) => films.filter((genres) => genres.includes(genre)).length))
  if (together >= films.length / 2 && together >= most) return `${capital(words)} ran your year.`
  const amount = leads.every(({ times }) => times >= FAR_MORE)
  return amount ? `You picked ${words} far more than most.` : `You picked more ${words} than most.`
}

/**
 * Pure: the cinema for a year's films, as { id, reason, genres }, where `genres` are those the
 * reason names. `credits` are the year's diary entries and `answers` what the lookup knows, by
 * filmKey. Null while a film is still being looked up, or when too few have genres.
 */
export function pickCinema(credits, answers) {
  const keys = [...new Set(credits.map(({ title, year }) => filmKey(title, year)))]
  if (keys.some((key) => answers[key] === undefined)) return null
  const known = keys.map((key) => answers[key]).filter((answer) => !answer?.isShow)
  const films = known.map((answer) => answer?.genres ?? []).filter((genres) => genres.length)
  if (films.length < FEWEST_FILMS || known.filter(Boolean).length < MIN_LOOKED_UP * known.length) return null

  const [best] = CINEMAS.map((cinema) => {
    const count = films.filter((genres) => genres.some((genre) => cinema.genres.includes(genre))).length
    const leads = leading(cinema, films)
    const rare = leads.some((lead) => lead.times >= RARE_TIMES && lead.films >= RARE_FILMS)
    const score = (count / (films.length + LUCK) - cinema.usual) / cinema.spread
    return { cinema, score: rare ? Math.max(score, RARE_SCORE) : score, leads }
  })
    .filter(({ score, leads }) => score >= STANDS_OUT && leads.length)
    .sort((a, b) => b.score - a.score)
  if (!best) return { id: MIXED, reason: 'Your year had a bit of everything.', genres: [] }
  return { id: best.cinema.id, reason: reasonFor(best.leads, films), genres: best.leads.map(({ genre }) => genre) }
}
