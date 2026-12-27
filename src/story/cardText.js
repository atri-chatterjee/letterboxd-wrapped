import { filmKey } from '../data/parseDiary.js'
import { hasTopReview, showsDay, showsMonth } from './cards.js'
import {
  averageText, dayName, joinAnd, monthName, plural, starsText, weekdayName,
} from './format.js'
import { excerpt } from '../data/reviews.js'
import { QUESTIONS } from './guess.js'
import { lengthText } from '../stats/hours.js'
import { getCinemaText } from './cinemaText.js'
import { getTicketFilms } from './tickets.js'
import { bestFirst } from '../data/directors.js'

const NUMBERS = { 3: 'three', 4: 'four', 5: 'five' }
const MOST_POSTERS = 4 // under a person's name

const TEXT = {
  opening: (s) => ({ title: String(s.year), subtitle: 'Your year in film.' }),

  total: (s) => ({
    title: plural(s.totalEntries, 'film'),
    subtitle:
      s.uniqueFilms === s.totalEntries
        ? `That's how many you logged in ${s.year}.`
        : `That's how many you logged in ${s.year}. ${s.uniqueFilms} of them were different films.`,
  }),

  'month-day': (s) => {
    const { busiestMonth, favoriteWeekday } = s
    const month = showsMonth(s) ? {
      title: joinAnd(busiestMonth.tied.map(monthName)),
      subtitle:
        busiestMonth.tied.length === 1
          ? `Your busiest month, with ${plural(busiestMonth.count, 'film')}.`
          : `Your busiest months, with ${plural(busiestMonth.count, 'film')} each.`,
    } : null
    const day = showsDay(s) ? {
      title: joinAnd(favoriteWeekday.tied.map((weekday) => `${weekdayName(weekday)}s`)),
      subtitle:
        favoriteWeekday.tied.length === 1
          ? `Your favorite day for a film. You watched ${favoriteWeekday.count}.`
          : `Your favorite days for a film. You watched ${favoriteWeekday.count} on each.`,
    } : null
    return { ...(month ?? day), month, day }
  },

  streak: ({ longestStreak: { length, start, end } }) => ({
    title: `${length} days in a row`,
    subtitle: `Your longest streak, from ${dayName(start)} to ${dayName(end)}.`,
  }),

  ratings: ({ ratings, hotTake }) => ({
    title: `${averageText(ratings.average)} stars`,
    subtitle: 'Your average rating.',
    take: hotTake ? { title: hotTake.film.title, film: hotTake.film, subtitle: 'Your hottest take.' } : null,
  }),

  tickets: (s) => {
    return { title: `Your top ${NUMBERS[getTicketFilms(s).length]}` }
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
    const { count, shortest, longest, ofTopFilm } = s.reviews
    const amount = (n, one) => `${n.toLocaleString('en-US')} ${n === 1 ? one : `${one}s`}`
    const entry = (review, length, quote = excerpt(review.text)) =>
      ({ film: { title: review.title, year: review.year }, length, quote })
    // A lone review has no length to compare. The top films card may have quoted it too.
    const quoted = hasTopReview(s) && filmKey(ofTopFilm.title, ofTopFilm.year) === filmKey(longest.title, longest.year) &&
      ofTopFilm.text === longest.text
    return {
      title: `You wrote ${amount(count, 'review')}`,
      reviews: shortest
        ? [entry(shortest, `Shortest, ${amount(shortest.words, 'word')}`), entry(longest, `Longest, ${amount(longest.words, 'word')}`)]
        : [entry(longest, null, quoted ? null : undefined)],
    }
  },

  guess: ({ guess, year }) => ({
    title: 'Guess first',
    question: QUESTIONS[guess.kind].text(guess, year),
    subtitle: QUESTIONS[guess.kind].named ? 'Tap a director' : 'Tap a poster',
    right: 'Yes, you got it!',
    wrong: `Good guess, but it was ${excerpt(guess.choices[guess.answer].title, 80)}`.replace(/(?<![.!?…])$/, '.'),
  }),

  // The year's people: the director and the actor, or the one there is. The same person shows once.
  director: ({ director, actor }) => {
    // `posters` are of the films counted, never an empty one; a few are all that fit.
    const person = (kind, { name, photo }, line, role = null, watched = []) =>
      ({ kind, role, name, photo, line, posters: watched.filter((film) => film.poster).slice(0, MOST_POSTERS) })
    const films = (count) => plural(count, 'film')
    if (director && actor && director.id === actor.id) {
      return {
        title: 'Your director and actor',
        people: [person('both', director, `Directed ${director.count} of your films. Acted in ${actor.count}.`, null,
          [...new Map([...director.films ?? [], ...actor.films ?? []].map((film) => [filmKey(film.title, film.year), film])).values()].sort(bestFirst))],
      }
    }
    if (director && actor) {
      return {
        title: 'Your people of the year',
        people: [
          person('director', director, films(director.count), 'Director', director.films),
          person('actor', actor, films(actor.count), 'Actor', actor.films),
        ],
      }
    }
    return director
      ? { title: 'Your director of the year', people: [person('director', director, `You watched ${films(director.count)} by them.`, null, director.films)] }
      : { title: 'Your actor of the year', people: [person('actor', actor, `You watched ${films(actor.count)} with them.`, null, actor.films)] }
  },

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

  hours: ({ hours: { total, counted, entries, longest } }) => {
    const unit = `${total === 1 ? 'hour' : 'hours'} watched`
    const partial = counted < entries // a total that misses some films says so
    return {
      title: `${partial ? 'more than ' : ''}${total.toLocaleString('en-US')} ${unit}`, // as read out
      number: total,
      plus: partial ? '+' : '',
      unit,
      label: 'Longest film',
      film: longest,
      length: lengthText(longest.runtime),
    }
  },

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

  countries: ({ countries }) => ({ title: `Your films came from ${countries.length} different countries` }),

  cinema: ({ cinema, moviegoerType }) => getCinemaText(cinema, moviegoerType),

  type: ({ moviegoerType }) => ({
    title: moviegoerType.name.replaceAll('-', '-\u2060'), // keeps "Half-Star" on one line
    subtitle: `${moviegoerType.rule}.`,
  }),

  credits: (s) => ({
    title: 'In order of appearance',
    subtitle: s.totalEntries === 1 ? `The only film of ${s.year}` : `All ${s.totalEntries} films of ${s.year}`,
  }),

  summary: (s) => ({ title: `Your ${s.year} in film` }), // the slide's name for screen readers
}

/**
 * Words for one card: { title } or { list: [{ label, value }] }, plus a subtitle.
 * A `film`, on the card or on a list item, is the one to show a poster for.
 */
export const getCardText = (id, stats) => TEXT[id](stats)

// The line a slide teases with before it shows. To add one to a slide, add it here.
const TEASES = {
  tickets: (s) => `${NUMBERS[getTicketFilms(s).length].replace(/^./, (letter) => letter.toUpperCase())} films stayed with you.`,
  rewatches: ({ rewatches }) => (rewatches.mostRewatched ? "One film wouldn't let you go." : "Once wasn't enough."),
}

export const getTease = (id, stats) => TEASES[id]?.(stats) ?? null
