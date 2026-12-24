import { SLOW } from './pace.js'

// The credits take longer for a longer year, up to a limit. A short list still gets 8 seconds to be read.
const creditsSeconds = (s) => Math.max(8, Math.min(45, Math.round(7 + s.credits.length * 0.42)) / 2.5)

/** Genres come from the lookup, so without one there are none. */
export const hasGenres = (stats) => (stats.genreFilms?.length ?? 0) >= 3

/** Whether the top films card quotes a review under its number 1 film. */
export const hasTopReview = (stats) => stats.topReleases.length >= 3 && Boolean(stats.reviews?.ofTopFilm)

// Which cards a year gets, in order. A card is skipped when `when` is false.
const CARDS = [
  { id: 'opening', seconds: 4, when: () => true },
  { id: 'total', seconds: 5, when: () => true },
  { id: 'busiest-month', seconds: 4, when: (s) => s.totalEntries >= 5 && s.busiestMonth.tied.length <= 2 },
  { id: 'weekday', seconds: 4, when: (s) => s.totalEntries >= 5 && s.favoriteWeekday.tied.length <= 2 },
  { id: 'streak', seconds: 4, when: (s) => s.longestStreak.length >= 2 },
  { id: 'ratings', seconds: 5, when: (s) => s.ratings.count >= 3 },
  { id: 'top-films', seconds: 5, when: (s) => s.topReleases.length >= 3 },
  { id: 'genres', seconds: 5, when: (s) => hasGenres(s) || (s.genresPending && s.rankedFilms.length >= 3) },
  { id: 'year-reviews', seconds: 5, when: (s) => s.reviews?.count > 0 },
  { id: 'decade', seconds: 4, when: (s) => (s.favoriteDecade?.count ?? 0) >= 2 },
  { id: 'oldest', seconds: 4, when: (s) => s.uniqueFilms >= 2 && s.oldestFilm !== null },
  { id: 'rewatches', seconds: 5, when: (s) => s.rewatches.count >= 1 },
  { id: 'type', seconds: 5, when: (s) => s.moviegoerType !== null },
  { id: 'first-last', seconds: 5, when: (s) => s.totalEntries >= 2 },
  { id: 'credits', seconds: creditsSeconds, when: () => true },
  { id: 'summary', seconds: null, when: () => true }, // stays up until the viewer leaves
]

/** Returns [{ id, seconds }] for the cards this year has enough data for. The times above are before SLOW. */
export function getCards(stats) {
  return CARDS.filter((card) => card.when(stats)).map(({ id, seconds }) => ({
    id,
    seconds: seconds && (typeof seconds === 'function' ? seconds(stats) : seconds) * SLOW,
  }))
}
