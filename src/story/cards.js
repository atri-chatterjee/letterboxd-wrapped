import { chooseGuess, getGuess, KINDS, QUESTIONS } from './guess.js'
import { getTicketFilms, getTickets } from './tickets.js'

/** Whether the top films card quotes a review under its number 1 film. */
export const hasTopReview = (stats) => stats.topReleases.length >= 3 && Boolean(stats.reviews?.ofTopFilm)

/** Whether the month and day card can tell each of its two halves. */
export const showsMonth = (s) => s.totalEntries >= 5 && s.busiestMonth.tied.length <= 2
export const showsDay = (s) => s.totalEntries >= 5 && s.favoriteWeekday.tied.length <= 2

// Which cards a year gets, in order. A card is skipped when `when` is false.
const CARDS = [
  { id: 'opening', when: () => true },
  { id: 'total', when: () => true },
  { id: 'month-day', when: (s) => showsMonth(s) || showsDay(s) },
  { id: 'streak', when: (s) => s.longestStreak.length >= 2 },
  { id: 'director', when: (s) => Boolean(s.director || s.actor || (s.peoplePending && s.uniqueFilms >= 2)), unready: (s) => !(s.director || s.actor) },
  { id: 'year-reviews', when: (s) => s.reviews?.count > 0 },
  { id: 'oldest', when: (s) => s.uniqueFilms >= 2 && s.oldestFilm !== null },
  { id: 'rewatches', when: (s) => s.rewatches.count >= 1 },
  { id: 'cinema', when: (s) => Boolean(s.cinema || (s.cinemaPending && s.uniqueFilms >= 10)), unready: (s) => !s.cinema },
  { id: 'countries', when: (s) => Boolean(s.countries?.length >= 2 || (s.countriesPending && s.uniqueFilms >= 2)), unready: (s) => !(s.countries?.length >= 2) },
  { id: 'type', when: (s) => s.moviegoerType !== null },
  { id: 'hours', when: (s) => Boolean(s.hours || (s.hoursPending && s.totalEntries >= 5)), unready: (s) => !s.hours },
  { id: 'ratings', when: (s) => s.ratings.count >= 1 }, // with the hottest take, when there is one
  { id: 'tickets', when: (s) => getTicketFilms(s).length > 0, unready: (s) => !getTickets(s).length },
  { id: 'top-films', when: (s) => s.topReleases.length >= 3 },
  { id: 'first-last', when: (s) => s.totalEntries >= 2 },
  { id: 'credits', when: () => true },
  { id: 'summary', when: () => true },
]

// The one guess card: `ask` says which question it has (see QUESTIONS).
const orderOf = (id) => CARDS.findIndex((card) => card.id === id)
const placeOf = (ask) => orderOf(QUESTIONS[ask].slide ?? QUESTIONS[ask].before)

/** The questions whose answer this card shows. */
export const answersShownBy = (id) => KINDS.filter((ask) => QUESTIONS[ask].shownBy.includes(id))

/**
 * The questions too late to place: the story has reached where they go. The hours card says nothing about
 * that, as it can come early (see placeHours).
 */
export const passedKinds = (reached) =>
  KINDS.filter((ask) => reached.some((card) => !card.ask && card.id !== 'hours' && orderOf(card.id) >= placeOf(ask)))

/** Whether the hours can't come any more once this card is up, if they haven't a place yet. */
export const endsHours = ({ id, ask }) =>
  (ask ? QUESTIONS[ask].slide === 'ratings' : orderOf(id) >= orderOf('ratings'))

/**
 * `cards` with the hours card after the card whose cardKey is `after`: the one the viewer was on when the
 * running times came in. After a guess it waits for the slide with the answer. Without `after` it has its last
 * place, right before the ratings and the question about them. Use it after placeGuess.
 */
export function placeHours(cards, after) {
  const hours = cards.find(({ id }) => id === 'hours')
  if (!hours) return cards
  const rest = cards.filter((card) => card !== hours)
  let at = after ? rest.findIndex((card) => cardKey(card) === after) : -1
  const answer = QUESTIONS[rest[at]?.ask]?.slide
  if (answer) at = rest.findIndex(({ id }) => id === answer)
  if (at >= 0) return rest.toSpliced(at + 1, 0, hours)
  const last = rest.findIndex(endsHours)
  return rest.toSpliced(last < 0 ? rest.length : last, 0, hours)
}

/** `cards` with the guess card that asks `ask` in its place, and no other. */
export function placeGuess(cards, ask) {
  const rest = cards.filter((card) => !card.ask)
  const slide = QUESTIONS[ask]?.slide
  if (!ask || (slide && !rest.some(({ id }) => id === slide))) return rest
  const at = rest.findIndex(({ id }) => orderOf(id) >= placeOf(ask))
  return at < 0 ? rest : rest.toSpliced(at, 0, { id: 'guess', ask })
}

/**
 * Where among `cards` are those to pass over: still waiting on a lookup, as told by their `unready`. A guess
 * card is also passed over when another question has been `shown`, or when its answer has been `seen`
 * before it was ever asked.
 */
export const getUnready = (cards, stats, shown, seen = new Set()) =>
  cards.flatMap(({ id, ask }, i) => {
    const waits = ask
      ? (shown ? shown !== ask : seen.has(ask)) || !getGuess(stats, ask)
      : CARDS.find((card) => card.id === id).unready?.(stats)
    return waits ? [i] : []
  })

/** Tells the cards apart. The guess card keeps its name per question, so a new one is a new card. */
export const cardKey = ({ id, ask }) => (ask ? `${id} ${ask}` : id)

/**
 * The cards of a story that is playing: the first `count` of `before`, which have been reached, then what
 * `now` has after them. A lookup that ends can then drop or add cards ahead, and the one on screen stays put.
 * Once a guess card has been reached there is never another.
 */
export function keepReached(before, count, now) {
  const reached = before.slice(0, count)
  const keys = new Set(reached.map(cardKey))
  const asked = reached.some((card) => card.ask)
  const last = reached.findLast((old) => now.some((card) => cardKey(card) === cardKey(old)))
  const from = last ? now.findIndex((card) => cardKey(card) === cardKey(last)) + 1 : 0
  return [...reached, ...now.slice(from).filter((card) => !keys.has(cardKey(card)) && !(asked && card.ask))]
}

/** Returns [{ id }] for the cards this year has enough data for, plus `ask` on the guess card. */
export function getCards(stats) {
  const cards = CARDS.filter((card) => card.when(stats)).map(({ id }) => ({ id }))
  return placeGuess(cards, chooseGuess(stats))
}
