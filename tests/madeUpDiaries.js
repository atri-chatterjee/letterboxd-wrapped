// Made-up viewers with made-up films, for measuring the moviegoer types. Nobody's real diary.
import { parseDay } from '../src/data/dates.js'
import { filmKey } from '../src/data/parseDiary.js'
import { GENRE_SAMPLE } from './genreSample.js'

/** Repeatable random numbers: the same seed always gives the same viewer. */
export function createRandom(seed) {
  let state = (seed + 1) * 0x9e3779b1
  const next = () => {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  const normal = (mean = 0, sd = 1) => mean + sd * Math.sqrt(-2 * Math.log(1 - next())) * Math.cos(2 * Math.PI * next())
  const chance = (p) => next() < p
  const int = (low, high) => low + Math.floor(next() * (high - low + 1))
  const pick = (list) => list[Math.floor(next() * list.length)]
  /** An index, as likely as its weight. */
  const weighted = (weights) => {
    let left = next() * weights.reduce((sum, weight) => sum + weight, 0)
    return Math.max(0, weights.findIndex((weight) => (left -= weight) < 0))
  }
  return { next, normal, chance, int, pick, weighted }
}

const clamp = (low, high, value) => Math.min(high, Math.max(low, value))

// How much of a diary each genre usually makes up.
const GENRE_RATES = {
  Drama: 0.42, Comedy: 0.3, Thriller: 0.24, Action: 0.2, Horror: 0.15, Romance: 0.14, Crime: 0.14, Adventure: 0.14,
  'Science Fiction': 0.12, Mystery: 0.09, Fantasy: 0.1, Family: 0.08, Animation: 0.07, History: 0.05, Music: 0.03,
  War: 0.03, Documentary: 0.03, Western: 0.015, 'TV Movie': 0.01,
}
const GENRES = Object.keys(GENRE_RATES)
const LANGUAGES = {
  en: 0.8, fr: 0.045, ja: 0.045, ko: 0.02, es: 0.02, it: 0.018, de: 0.012, zh: 0.008, cn: 0.006, sv: 0.006, da: 0.005,
  no: 0.004, hi: 0.007, ta: 0.002, pt: 0.004, fa: 0.003, ru: 0.004, pl: 0.002,
}
const DECADES = { 1920: 0.005, 1930: 0.008, 1940: 0.012, 1950: 0.02, 1960: 0.03, 1970: 0.045, 1980: 0.075, 1990: 0.1, 2000: 0.13, 2010: 0.2, 2020: 0.375 }
const NOUNS = ('Harbor Letter River Garden Stranger Winter Summer Machine Promise Island Mirror Engine Orchard Signal Echo Kingdom Station '
  + 'Thief Lantern Window Voyage Hotel Bridge Forest Desert Circus Railway Witness Dancer Painter Soldier Doctor Teacher Planet Comet '
  + 'Vampire Ghost Fire Water Heart Blood Bone Glass Paper Stone Kitchen Village Quarry Uncle Yard Jungle Umbrella Oath Attic Accident '
  + 'Empire Kite Valley Nephew Lawyer Tunnel Market Museum').split(' ')
const ANIMALS = ['Wolf', 'Bird', 'Dog', 'Horse', 'Shark', 'Fox']
const COLORS = ['Red', 'Blue', 'Black', 'White', 'Golden', 'Green']
const LINKS = ['of', 'and', 'in', 'on', 'at', 'for', 'with']
const ADJECTIVES = 'Last First Quiet Lost Little Long Broken Hidden Strange Perfect Wild Final Secret Empty Bright Distant Gentle Simple'.split(' ')

function makeTitle(random, taken) {
  for (;;) {
    const noun = () => random.pick(random.chance(0.03) ? ANIMALS : NOUNS)
    const adjective = () => random.pick(random.chance(0.06) ? COLORS : ADJECTIVES)
    let title = [
      () => (random.chance(0.15) ? noun() : noun() + noun().toLowerCase()), // "Riverhouse", or there would be too few
      () => `${adjective()} ${noun()}`,
      () => `The ${noun()}`,
      () => `The ${adjective()} ${noun()}`,
      () => `${noun()} ${random.pick(LINKS)} ${noun()}`,
      () => `The ${noun()} ${random.pick(LINKS)} the ${adjective()} ${noun()}`,
      () => `${adjective()} ${noun()} ${random.pick(LINKS)} the ${noun()}`,
    ][random.weighted([0.27, 0.25, 0.12, 0.11, 0.12, 0.05, 0.08])]()
    if (random.chance(0.03)) title += ` ${random.int(2, 4)}`
    if (random.chance(0.08)) title += `: ${random.chance(0.12) ? `Part ${random.pick(['One', 'Two'])}` : noun()}`
    if (random.chance(0.012)) title += random.pick(['!', '?'])
    if (random.chance(0.02)) title = `${random.int(3, 99)} ${title}`
    if (!taken.has(title) || random.chance(0.1)) {
      taken.add(title)
      return title
    }
  }
}

/**
 * Which genres come together, by decade, as in real films. The sample is of the most voted on
 * films, mostly blockbusters, so each genre is made more or less common until it matches GENRE_RATES.
 */
function mixGenres() {
  const boost = Object.fromEntries(GENRES.map((genre) => [genre, 1]))
  const mixed = () => Object.fromEntries(Object.keys(DECADES).map((decade) => {
    const list = GENRE_SAMPLE[decade].map(([combination, count]) => {
      const genres = combination.split('|')
      return [genres, genres.reduce((weight, genre) => weight * boost[genre], count)]
    })
    const total = list.reduce((sum, [, weight]) => sum + weight, 0)
    return [decade, list.map(([genres, weight]) => [genres, weight / total])]
  }))
  const decadeTotal = Object.values(DECADES).reduce((sum, share) => sum + share, 0)
  for (let round = 0; round < 60; round += 1) {
    const shares = Object.fromEntries(GENRES.map((genre) => [genre, 0]))
    for (const [decade, list] of Object.entries(mixed())) {
      for (const [genres, weight] of list) for (const genre of genres) shares[genre] += (weight * DECADES[decade]) / decadeTotal
    }
    for (const genre of GENRES) if (shares[genre]) boost[genre] *= (GENRE_RATES[genre] / shares[genre]) ** 0.7
  }
  return mixed()
}

/** The films everyone picks from. `year` is the one the diaries are for. */
export function makeFilms(year, count = 5000) {
  const random = createRandom(7)
  const combinations = mixGenres()
  const taken = new Set()
  const [decades, decadeWeights] = [Object.keys(DECADES).map(Number), Object.values(DECADES)]
  return Array.from({ length: count }, () => {
    const decade = decades[random.weighted(decadeWeights)]
    // Recent films are watched far more than those of a few years ago.
    const released = decade === 2020 ? year - random.weighted([0.5, 0.24, 0.1, 0.07, 0.05, 0.04]) : decade + random.int(0, 9)
    const genres = combinations[decade][random.weighted(combinations[decade].map(([, weight]) => weight))][0]
    const votes = Math.round(clamp(3, 38000, Math.exp(random.normal(7.4, 1.7))))
    return {
      title: makeTitle(random, taken), released,
      genres,
      language: Object.keys(LANGUAGES)[random.weighted(Object.values(LANGUAGES))],
      votes,
      average: Math.round(clamp(3, 8.7, random.normal(6.55 + (Math.log(votes) - 7.4) * 0.14, 0.75)) * 10) / 10,
    }
  })
}

const dayText = (dayNumber) => new Date(dayNumber * 86_400_000).toISOString().slice(0, 10)

/**
 * One viewer's year: { rows, details }. Every viewer has their own leanings, all drawn at
 * random and none of them aimed at a type: how much they watch, on which days and in which
 * months, what they like and how they rate. `habit` pushes chosen leanings to an extreme:
 * { count, weekdays, months, span, likes(film, year), rate(film, random), ... }.
 */
export function makeViewer(seed, films, year, habit = {}) {
  const random = createRandom(seed)
  // Some people have much stronger leanings than others, in each part of their viewing.
  const strength = (sd) => sd * random.pick([0.6, 1, 1, 1.4, 2])
  const lean = (size, sd) => Array.from({ length: size }, () => Math.exp(random.normal(0, sd)))
  const start = parseDay(`${year}-01-01`).dayNumber
  const length = parseDay(`${year}-12-31`).dayNumber - start + 1

  // When
  const count = habit.count ?? Math.round(clamp(5, 420, Math.exp(random.normal(4.2, 0.85))))
  const weekdayLean = lean(7, strength(0.35))
  const weekdays = habit.weekdays ?? [1.25, 0.8, 0.85, 0.9, 0.85, 1.25, 1.45].map((weight, i) => weight * weekdayLean[i])
  const months = habit.months ?? lean(12, strength(0.4))
  const [from, to] = habit.span ?? (random.chance(0.75) ? [0, 1] : random.chance(0.6) ? [random.next() * 0.6, 1] : [0, 0.3 + random.next() * 0.6])
  const breaks = habit.breaks ?? Array.from({ length: random.weighted([0.5, 0.3, 0.2]) }, () => [random.next() * length, random.int(10, 55)])
  const more = habit.more ?? clamp(0, 0.5, random.normal(0.12, 0.1)) // the chance of another film the same day
  const flow = Math.exp(random.normal(0.1, 0.3)) // how much a film today brings one tomorrow
  const dayWeights = Array.from({ length }, (_, i) => {
    const { month, weekday } = parseDay(dayText(start + i))
    const away = i < from * length || i > to * length || breaks.some(([at, days]) => i >= at && i < at + days)
    return away ? 0 : weekdays[weekday] * months[month]
  })
  const watched = habit.days ? habit.days(start, random) : []
  const used = new Map()
  for (let tries = 0; watched.length < count && tries < count * 20; tries += 1) {
    const day = random.weighted(dayWeights)
    if (dayWeights[day] === 0) break
    if (used.has(day) && !random.chance(more)) continue
    if (!used.has(day)) {
      for (const near of [day - 1, day + 1]) if (dayWeights[near]) dayWeights[near] *= flow
      if (!habit.days && random.chance(more)) watched.push(start + day)
    }
    used.set(day, true)
    watched.push(start + day)
  }
  watched.sort((a, b) => a - b)

  // What
  const [genreSd, decadeSd] = [strength(0.45), strength(0.55)]
  const genreLean = Object.fromEntries(GENRES.map((genre) => [genre, Math.exp(random.normal(0, genreSd))]))
  const decadeLean = Object.fromEntries(Object.keys(DECADES).map((decade) => [decade, Math.exp(random.normal(0, decadeSd))]))
  const languageLean = Object.fromEntries(Object.keys(LANGUAGES).map((code) => [code, code === 'en' ? 1 : Math.exp(random.normal(-0.9, 1.1))]))
  const [thisYear, lastYear] = [Math.exp(random.normal(0.1, 0.8)), Math.exp(random.normal(0, 0.6))]
  const fame = random.normal(0.35, 0.3) // how much well-known films are preferred
  const weightOf = (film) =>
    film.genres.reduce((product, genre) => product * genreLean[genre], 1) * decadeLean[Math.floor(film.released / 10) * 10]
    * languageLean[film.language] * (film.released === year ? thisYear : film.released === year - 1 ? lastYear : 1) * Math.exp(fame * (Math.log(film.votes) - 7.4))
    * (habit.likes ? habit.likes(film, year) : 1)
  const totals = []
  films.reduce((sum, film) => { totals.push(sum + weightOf(film)); return totals.at(-1) }, 0)
  const draw = () => {
    const at = random.next() * totals.at(-1)
    let [low, high] = [0, totals.length - 1]
    while (low < high) {
      const middle = (low + high) >> 1
      if (totals[middle] > at) high = middle
      else low = middle + 1
    }
    return films[low]
  }

  // How they rate
  const generous = random.normal(0, 0.4)
  const agrees = clamp(0, 1, random.normal(0.6, 0.25))
  const swing = clamp(0.25, 1.4, random.normal(0.75, 0.2))
  const step = random.chance(0.12) ? 1 : 0.5
  const unrated = random.chance(0.2) ? random.next() * 0.7 : random.next() * 0.06
  const before = new Map()
  const rate = (film, dayNumber) => {
    if (random.chance(habit.unrated ?? unrated)) return ''
    if (habit.rate) return habit.rate(film, random, (dayNumber - start) / length)
    // A second rating is mostly the first one again.
    if (before.has(film)) return clamp(step, 5, before.get(film) + random.weighted([0.1, 0.75, 0.15]) * step - step)
    const stars = 3.35 + generous + agrees * (film.average / 2 - 3.3) * 1.5 + random.normal(0, swing)
    before.set(film, clamp(step, 5, Math.round(stars / step) * step))
    return before.get(film)
  }

  const rewatches = habit.rewatches ?? (random.chance(0.3) ? 0 : clamp(0, 0.6, Math.abs(random.normal(0, 0.12))))
  const seen = new Set()
  const rows = watched.map((dayNumber, i) => {
    const date = dayText(dayNumber)
    const again = random.chance(rewatches)
    let film = habit.film?.(i, films, parseDay(date), random) ?? null
    if (!film && again && seen.size && random.chance(0.12)) film = random.pick([...seen])
    for (let tries = 0; !film && tries < 30; tries += 1) {
      const next = draw()
      if (!seen.has(next)) film = next
    }
    film ??= draw()
    seen.add(film)
    return { date, title: film.title, released: film.released, rating: rate(film, dayNumber), rewatch: again, film }
  })
  const details = Object.fromEntries(rows.map(({ film }) => [
    filmKey(film.title, film.released),
    { poster: null, genres: film.genres, language: film.language, average: film.average, votes: film.votes },
  ]))
  return { rows, details }
}

/** The viewer's diary as entries, the shape parseDiary gives, without going through CSV text. */
export const toEntries = (rows) =>
  rows.map(({ date, title, released, rating, rewatch }, id) => ({
    id, filmKey: filmKey(title, released), title, year: released, uri: null, rating: rating === '' ? null : rating,
    markedRewatch: rewatch, watchedDate: date, watched: parseDay(date),
  }))
