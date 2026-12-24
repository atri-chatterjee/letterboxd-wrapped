import { filmKey } from '../data/parseDiary.js'

const FEWEST_VOTES = 200 // fewer, and the average says little about what people think
const SMALLEST_GAP = 1 // stars
const BIG_GAP = 2 // stars
const LOVED = 4 // a rating that counts as having loved a film

/**
 * Pure: every rated film that can be compared with what others thought, as
 * { film, rating, everyone, votes }. `everyone` is TMDB's average as it is shown: in
 * stars out of 5, to the nearest half. Films need a poster to take part.
 */
export function getTakes(ratedFilms, answers) {
  return ratedFilms.flatMap(({ title, year, rating }) => {
    const { poster, average, votes, isShow } = answers[filmKey(title, year)] ?? {}
    if (!poster || isShow || !(votes >= FEWEST_VOTES) || average == null) return []
    const everyone = Math.round(average) / 2 // out of 10, so this is half of it to the nearest half
    return [{ film: { title, year, poster }, rating, everyone, votes }]
  })
}

/**
 * Pure: the film where the viewer's rating is furthest from everyone else's, as one of
 * getTakes, or null. A tie goes to the film with more votes.
 */
export function pickHotTake(ratedFilms, answers) {
  const gap = (take) => Math.abs(take.rating - take.everyone)
  return getTakes(ratedFilms, answers).filter((take) => gap(take) >= SMALLEST_GAP)
    .sort((a, b) => gap(b) - gap(a) || b.votes - a.votes)[0] ?? null
}

/** The line under the film, by who liked it more and by how much. */
export function getHotTakeLine({ rating, everyone }) {
  const big = Math.abs(rating - everyone) >= BIG_GAP
  if (rating > everyone) {
    if (!big) return 'You liked it more than most people did.'
    return rating >= LOVED ? 'You loved it. Most people did not.' : 'You saw far more in it than most people did.'
  }
  if (!big) return 'You were harder on it than most people.'
  return everyone >= 3.5 ? 'Most people loved it. You did not.' : 'You liked it far less than most people did.'
}
