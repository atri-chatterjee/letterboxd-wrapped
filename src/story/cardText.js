import { filmKey } from '../data/parseDiary.js'
import { hasTopReview } from './cards.js'
import {
  averageText, dayName, joinAnd, monthName, plural, starsText, weekdayName,
} from './format.js'
import { excerpt } from '../data/reviews.js'

const TEXT = {
  opening: (s) => ({ title: String(s.year), subtitle: 'Your year in film.' }),

  total: (s) => ({
    title: plural(s.totalEntries, 'film'),
    subtitle:
      s.uniqueFilms === s.totalEntries
        ? `That's how many you logged in ${s.year}.`
        : `That's how many you logged in ${s.year}. ${s.uniqueFilms} of them were different films.`,
  }),

  'busiest-month': ({ busiestMonth: { tied, count } }) => ({
    title: joinAnd(tied.map(monthName)),
    subtitle:
      tied.length === 1
        ? `Your busiest month, with ${plural(count, 'film')}.`
        : `Your busiest months, with ${plural(count, 'film')} each.`,
  }),

  weekday: ({ favoriteWeekday: { tied, count } }) => ({
    title: joinAnd(tied.map((day) => `${weekdayName(day)}s`)),
    subtitle:
      tied.length === 1
        ? `Your favorite day for a film. You watched ${count}.`
        : `Your favorite days for a film. You watched ${count} on each.`,
  }),

  streak: ({ longestStreak: { length, start, end } }) => ({
    title: `${length} days in a row`,
    subtitle: `Your longest streak, from ${dayName(start)} to ${dayName(end)}.`,
  }),

  ratings: ({ ratings }) => {
    const top = Math.max(...ratings.distribution.map((step) => step.count))
    const common = ratings.distribution.filter((step) => step.count === top)
    return {
      title: `${averageText(ratings.average)} stars`,
      subtitle:
        common.length === 1
          ? `Your average rating. You gave ${starsText(common[0].rating)} most often.`
          : `Your average rating, from ${plural(ratings.count, 'rated film')}.`,
    }
  },

  'top-films': (s) => ({
    list: s.topReleases.map((film) => ({
      label: film.title,
      film,
    })),
    quote: hasTopReview(s) ? excerpt(s.reviews.ofTopFilm.text, 120) : null, // shown under number 1
    subtitle: s.topReleases.length === 10 ? `Your top 10 films of ${s.year}.` : `Your top films of ${s.year}.`,
  }),

  'year-reviews': (s) => {
    const { count, words, shortest, longest, ofTopFilm } = s.reviews
    const amount = (n, one) => `${n.toLocaleString('en-US')} ${n === 1 ? one : `${one}s`}`
    const entry = (review, length, quote = excerpt(review.text)) =>
      ({ film: { title: review.title, year: review.year }, length, quote })
    // With one review the total already says how long it is. The top films card may have quoted it too.
    const quoted = hasTopReview(s) && filmKey(ofTopFilm.title, ofTopFilm.year) === filmKey(longest.title, longest.year) &&
      ofTopFilm.text === longest.text
    return {
      title: `You wrote ${amount(count, 'review')}`,
      total: amount(words, 'word'),
      reviews: shortest
        ? [entry(shortest, `Shortest, ${amount(shortest.words, 'word')}`), entry(longest, `Longest, ${amount(longest.words, 'word')}`)]
        : [entry(longest, null, quoted ? null : undefined)],
    }
  },

  genres: () => ({ subtitle: 'Your top films, one per genre.' }),

  rewatches: ({ rewatches: { count, films, mostRewatched } }) => ({
    title: plural(count, 'rewatch', 'rewatches'),
    film: mostRewatched,
    others: films.filter(({ title, year }) => title !== mostRewatched?.title || year !== mostRewatched?.year),
    times: films.find(({ title, year }) => title === mostRewatched?.title && year === mostRewatched?.year)?.times,
    subtitle: mostRewatched
      ? `You keep going back to ${mostRewatched.title}. It's in your diary ${mostRewatched.views} times.`
      : films.length === 1
        ? `You went back to ${films[0].title}.`
        : 'Some films were worth seeing again.',
  }),

  decade: ({ favoriteDecade: { decade, count } }) => ({
    title: `The ${decade}s`,
    subtitle: `Your favorite decade. ${count} of your films came out then.`,
  }),

  oldest: ({ oldestFilm }) => ({
    title: oldestFilm.title,
    film: oldestFilm,
    subtitle: `The oldest film you watched, from ${oldestFilm.year}.`,
  }),

  'first-last': ({ year, firstFilm, lastFilm }) => ({
    list: [
      { label: firstFilm.title, value: dayName(firstFilm.watchedDate), film: firstFilm },
      { label: lastFilm.title, value: dayName(lastFilm.watchedDate), film: lastFilm },
    ],
    subtitle: `Your first and last films of ${year}.`,
  }),

  type: ({ moviegoerType }) => ({
    title: moviegoerType.name.replaceAll('-', '-\u2060'), // keeps "Half-Star" on one line
    subtitle: `${moviegoerType.rule}.`,
  }),

  credits: (s) => ({
    title: 'In order of appearance',
    subtitle: s.totalEntries === 1 ? `The only film of ${s.year}` : `All ${s.totalEntries} films of ${s.year}`,
  }),

  summary: (s) => ({ title: `That was your ${s.year}`, subtitle: `That was your ${s.year}.` }),
}

/**
 * Words for one card: { title } or { list: [{ label, value }] }, plus a subtitle.
 * A `film`, on the card or on a list item, is the one to show a poster for.
 */
export const getCardText = (id, stats) => TEXT[id](stats)
