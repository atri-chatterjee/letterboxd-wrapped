import { filmKey } from '../data/parseDiary.js'
import { dayName } from './format.js'

const CLEARLY = 1 // stars: how much smaller a wrong answer's gap is than the hottest take's

const keyOf = ({ title, year }) => filmKey(title, year)

/** A fixed scramble of some text: the same every play, with no pattern anyone would notice. */
export function scramble(text) {
  let hash = 2166136261
  for (const char of text) hash = Math.imul(hash ^ char.codePointAt(0), 16777619)
  hash = Math.imul(hash ^ (hash >>> 16), 0x85ebca6b)
  return (hash ^ (hash >>> 13)) >>> 0
}

/** Whether the streak slide has already shown this film with its date. */
const inStreak = ({ longestStreak: { length, days } }, film) =>
  length >= 2 && days.some((day) => day.films.some((other) => keyOf(other) === keyOf(film)))

/** The films first watched after the year's first day of watching, except the last film, which its slide names. */
function laterFilms({ credits, firstFilm, lastFilm }) {
  const first = new Map() // each film's first watch this year
  for (const film of credits) if (!first.has(keyOf(film))) first.set(keyOf(film), film)
  return [...first.values()].filter((film) => film.watchedDate > firstFilm.watchedDate && keyOf(film) !== keyOf(lastFilm))
}

/** The diary's films as the poster lookup knows them, in the order given. */
const known = ({ posterWall }, films) => {
  const wall = new Map(posterWall.map((film) => [keyOf(film), film]))
  return films.map((film) => wall.get(keyOf(film)))
}

/** The dates with exactly one film that the story neither shows nor names, as [date, film]. */
function quietDays({ credits, firstFilm, lastFilm, longestStreak: { length, days } }) {
  const told = new Set([firstFilm?.watchedDate, lastFilm?.watchedDate, ...(length >= 2 ? days.map((day) => day.date) : [])])
  const byDate = new Map()
  for (const film of credits) byDate.set(film.watchedDate, (byDate.get(film.watchedDate) ?? new Map()).set(keyOf(film), film))
  return [...byDate].filter(([date, films]) => films.size === 1 && !told.has(date)).map(([date, films]) => [date, [...films.values()][0]])
}

/**
 * Every question, in the order plays take them; like ones are kept apart. To add one, add an entry:
 * - `slide`: the slide that answers it, which it goes right before. Without one it goes before `before`.
 * - `shownBy`: the slides that give its answer away.
 * - `ask(stats, lastDate)`: { answer, wrong } as choices { title, year, poster, isShow }, or null when it
 *   can't be asked fairly whatever comes. `prefer` ranks the wrong ones, lowest first.
 * - `waits(stats)`: whether that answer could still change as lookups come in.
 * - `text(guess, year)`: the question.
 */
export const QUESTIONS = {
  'hot-take': {
    slide: 'ratings',
    shownBy: ['ratings'],
    text: () => 'Which film did you disagree with everyone on?',
    waits: (s) => s.ratedPending && s.rankedFilms.length >= 3,
    ask: (s) => {
      if (s.ratedPending || !s.hotTake?.film) return null
      const most = Math.abs(s.hotTake.rating - s.hotTake.everyone) - CLEARLY
      const [answer, ...wrong] = known(s, [s.hotTake.film,
        ...s.takes.filter((take) => Math.abs(take.rating - take.everyone) <= most).map(({ film }) => film)])
      return { answer, wrong }
    },
  },
  date: {
    before: 'director', // right after the streak's place
    shownBy: [],
    text: ({ date }) => `Which film did you watch on ${dayName(date)}?`,
    waits: (s) => s.posterWall.some((film) => film.poster === undefined),
    ask: (s, lastDate) => {
      // A fixed mix of the days, taken in turn, so the next play asks about another one.
      const days = quietDays(s).filter(([, film]) => {
        const [found] = known(s, [film])
        return found?.poster && !found.isShow
      }).sort(([a], [b]) => scramble(a) - scramble(b))
      if (!days.length) return null
      const after = lastDate ? days.findIndex(([date]) => scramble(date) > scramble(lastDate)) : 0
      const [date, film] = days[Math.max(0, after)]
      const then = new Set(s.credits.filter((other) => other.watchedDate === date).map(keyOf))
      const [answer, ...wrong] = known(s, [film, ...s.credits.filter((other) => !then.has(keyOf(other)))])
      const watchedThen = new Set(s.credits.filter((other) => other.watchedDate === date).map(keyOf))
      return { date, answer, wrong: wrong.filter((other) => !watchedThen.has(keyOf(other))) }
    },
  },
  director: {
    slide: 'director',
    shownBy: ['director'],
    named: true, // faces alone would not do
    text: () => 'Which director did you watch the most?',
    waits: (s) => Boolean(s.directorQuizPending),
    ask: ({ directorQuiz }) => {
      if (!directorQuiz) return null
      const choice = ({ name, photo }) => ({ title: name, year: null, poster: photo })
      return { answer: choice(directorQuiz.answer), wrong: directorQuiz.wrong.map(choice) }
    },
    holds: ({ directorQuiz }, choices) => {
      const photos = new Set([directorQuiz?.answer, ...(directorQuiz?.wrong ?? [])].map((person) => person?.photo))
      return choices.every(({ poster }) => photos.has(poster))
    },
  },
  lowest: {
    before: 'ratings',
    shownBy: [],
    text: () => 'Which film did you rate the lowest?',
    waits: (s) => s.ratedPending && s.rankedFilms.length >= 3,
    ask: (s) => {
      const rated = s.rankedFilms.filter((film) => film.rating !== null)
      const least = Math.min(...rated.map((film) => film.rating))
      const lowest = rated.filter((film) => film.rating === least)
      // Not the hottest take, which the next slide is about to show with its stars.
      if (s.ratedPending || lowest.length !== 1 || (s.hotTake?.film && keyOf(s.hotTake.film) === keyOf(lowest[0]))) return null
      const higher = rated.filter((film) => film.rating >= least + 0.5)
      const [answer, ...wrong] = known(s, [lowest[0], ...higher])
      const rating = new Map(higher.map((film) => [keyOf(film), film.rating]))
      // The lowest of the rest, so favorites don't make it obvious.
      return { answer, wrong, prefer: (film) => rating.get(keyOf(film)) }
    },
  },
  first: {
    slide: 'first-last',
    shownBy: ['first-last', 'credits'], // the credits start with the first film
    text: (guess, year) => `What was your first film of ${year}?`,
    waits: (s) => s.posterWall.some((film) => film.poster === undefined),
    ask: (s) => {
      if (s.totalEntries < 2 || !s.firstFilm || inStreak(s, s.firstFilm)) return null
      const [answer, ...wrong] = known(s, [s.firstFilm, ...laterFilms(s)])
      return { answer, wrong }
    },
  },
}

export const KINDS = Object.keys(QUESTIONS)

/**
 * Pure: a question with three pictures to pick from, as { kind, choices, answer, date }, where `answer`
 * is the right choice's place. Null until it can be asked. A TV show is never a choice, and no
 * title or picture shows twice. `lastDate` is the day the date question asked about last.
 */
export function getGuess(stats, kind, lastDate = null) {
  const question = stats.posterWall && QUESTIONS[kind].ask(stats, lastDate)
  const answer = question?.answer
  if (!answer?.poster || answer.isShow) return null
  const taken = new Set([answer.title.toLowerCase(), answer.poster])
  const wrong = []
  const prefer = question.prefer ?? (() => 0)
  const rank = (film) => scramble(`${stats.year}|${keyOf(answer)}|${keyOf(film)}`)
  for (const film of [...question.wrong].sort((a, b) => prefer(a) - prefer(b) || rank(a) - rank(b))) {
    if (!film.poster || film.isShow || taken.has(film.title.toLowerCase()) || taken.has(film.poster)) continue
    taken.add(film.title.toLowerCase()).add(film.poster)
    wrong.push(film)
    if (wrong.length === 2) break
  }
  if (wrong.length < 2) return null
  const at = scramble(`${stats.year}|${keyOf(answer)}`) % 3
  const choices = [...wrong.slice(0, at), answer, ...wrong.slice(at)].map(({ title, year, poster }) => ({ title, year, poster }))
  return { kind, choices, answer: at, ...(question.date && { date: question.date }) }
}

/** Whether a question already put can be put again as it was: each choice keeps its picture and is no TV show. */
export function stillHolds(stats, { kind, choices }) {
  const { holds } = QUESTIONS[kind]
  if (holds) return holds(stats, choices)
  return known(stats, choices).every((film, i) => film?.poster === choices[i].poster && !film.isShow)
}

/**
 * Pure: which question a play's one guess slide asks, or null. It is the one after `last`, the last one
 * asked; with none asked yet, `yearTurn` (the diary's years before this one) picks where to start. The
 * first that can be asked now is taken; if none can yet, the first that still might. So a late lookup
 * gives way before the slide is due, not after. `last` is repeated only when no other can or might be.
 * Those in `passed` are out: their answers have gone by.
 */
export function chooseGuess(stats, passed = [], last = null) {
  if (!stats.posterWall) return null
  const start = KINDS.includes(last) ? KINDS.indexOf(last) + 1 : (stats.yearTurn ?? 0)
  const turns = KINDS.map((_, i) => KINDS[(start + i) % KINDS.length])
  const open = turns.filter((kind) => !passed.includes(kind))
  const pick = (kinds) =>
    kinds.find((kind) => getGuess(stats, kind) !== null) ?? kinds.find((kind) => QUESTIONS[kind].waits(stats))
  return pick(open.filter((kind) => kind !== last)) ?? pick(open.filter((kind) => kind === last)) ?? null
}
