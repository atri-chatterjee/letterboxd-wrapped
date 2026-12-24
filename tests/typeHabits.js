// One made-up viewer per moviegoer type: the habit, taken far enough, that should earn it.
// The options are those of makeViewer.
const only = (day, weight = 6) => ({ weekdays: Array.from({ length: 7 }, (_, i) => (i === day ? weight : 1)) })
const mostly = (...months) => ({ months: Array.from({ length: 12 }, (_, i) => (months.includes(i) ? 9 : 1)), span: [0, 1], breaks: [], count: 60 })
const genre = (...names) => ({ count: 50, likes: (film) => (film.genres.some((name) => names.includes(name)) ? 40 : 1) })
const spoken = (...codes) => ({ count: 50, likes: (film) => (codes.includes(film.language) ? 60 : 1) })
const from = (first, last, weight = 40) => ({ count: 50, likes: (film) => (film.released >= first && film.released <= last ? weight : 1) })
const titled = (pattern, weight = 60) => ({ count: 50, likes: (film) => (pattern.test(film.title) ? weight : 1) })
const rates = (rate, more = {}) => ({ count: 60, unrated: 0, rewatches: 0, rate, ...more })
/** Films at set days of the year, counted from 0, plus others spread as usual. */
const onDays = (days, count = 40) => ({ count: count + days.length, days: (start) => days.map((day) => start + day) })
/** Some films of a kind only on certain dates, everything else of another kind. */
const kindOn = (names, isDay) => ({
  count: 60,
  film: (i, films, day, random) => {
    const wanted = isDay(day)
    for (;;) {
      const film = random.pick(films)
      if (film.genres.some((name) => names.includes(name)) === wanted) return film
    }
  },
})
const is = (film, ...names) => names.some((name) => film.genres.includes(name))
const likes = (test, count = 50, weight = 60) => ({ count, likes: (film, year) => (test(film, year) ? weight : 1) })
const plainRating = (film, random) => random.pick([2.5, 3, 3.5, 4])

export const TYPE_HABITS = {
  'weekend-regular': { count: 90, weekdays: [5, 0.3, 0.3, 0.3, 0.3, 5, 5] },
  'school-night-rebel': { count: 90, weekdays: [0.2, 3, 3, 3, 3, 0.2, 0.2] },
  'monday-defender': only(1),
  'friday-fixture': only(5), 'sunday-closer': only(0),
  'day-off': { count: 150, weekdays: [1, 1, 1, 0, 1, 1, 1] },
  'awards-sprinter': mostly(0, 1, 2), 'summer-blockbuster': mostly(5, 6, 7), 'fall-festival': mostly(8, 9, 10),
  'october-surprise': { ...mostly(9), count: 50 }, 'year-end-crammer': { ...mostly(11), count: 50 }, 'valentine-feature': onDays([44, 44, 44, 44]),
  'holiday-special': onDays([357, 357, 358, 358, 359, 359, 359]), 'friday-the-13th': onDays([163, 163, 163, 163]),
  marathoner: { count: 200, days: (start) => Array.from({ length: 180 }, (_, i) => start + 100 + i) },
  'long-intermission': { count: 40, span: [0, 1], breaks: [[60, 200]] },
  'never-dark': { count: 240, days: (start) => Array.from({ length: 240 }, (_, i) => start + 2 * (i % 182)) }, 'perfect-attendance': {
    count: 1, rewatches: 0.1, // most days, but fewer Wednesdays, one week off and one day with two
    days: (start, random) => [230, ...Array.from({ length: 330 }, (_, i) => i)]
      .filter((i) => (i < 100 || i > 107) && random.chance((i + 3) % 7 === 3 ? 0.5 : 0.96)).map((i) => start + i),
  }, 'lock-in': onDays([200, 200, 200, 200, 201, 201, 201, 201, 202, 202, 202, 202, 200, 201, 202]),
  'tough-critic': rates((film, random) => random.pick([1, 1.5, 2, 2, 2.5]), { count: 14 }),
  'easy-crowd': rates((film, random) => random.pick([3, 4, 4.5, 4.5, 5, 4.5])),
  'half-star-assassin': rates((film, random) => (random.chance(0.2) ? 0.5 : plainRating(film, random))),
  'fence-sitter': rates((film, random) => (random.chance(0.92) ? random.pick([3, 3.5]) : random.pick([0.5, 1, 5]))),
  'sealed-envelope': { count: 60, unrated: 0.95 },
  contrarian: rates((film, random) => (film.average > 6.6 ? random.pick([0.5, 1, 1.5]) : random.pick([4.5, 5, 5]))),
  'consensus-builder': rates((film) => Math.round(film.average) / 2),
  'defense-attorney': rates((film, random) => Math.min(5, Math.round(film.average) / 2 + random.pick([0, 1, 1.5]))),
  'hype-inspector': rates((film, random) => Math.max(0.5, Math.round(film.average) / 2 - random.pick([0, 1, 1.5]))),
  'five-star-scream': rates((film, random) => (is(film, 'Horror') ? random.pick([4.5, 5]) : random.pick([1.5, 2, 2.5, 3]))),
  'opening-nighter': from(2025, 2025, 60), 'fashionably-late': from(2024, 2024, 60), 'new-waver': from(1960, 1969, 60),
  rewatcher: { count: 60, rewatches: 0.7 }, 'no-encores': { count: 260, rewatches: 0 },
  'instant-replay': { count: 60, film: (i, films) => (i === 10 || i === 11 ? films[10] : null) },
  punctuator: titled(/[!?]/), 'title-zoologist': titled(/\b(Wolf|Bird|Dog|Horse|Shark|Fox)\b/),
  'final-girl': genre('Horror'), 'hopeless-romantic': genre('Romance'), 'armchair-detective': genre('Crime', 'Mystery'),
  'space-cadet': genre('Science Fiction'), 'doc-head': genre('Documentary'), 'ink-and-paint': genre('Animation'),
  'stunt-double': genre('Action'), 'laugh-track': genre('Comedy'), 'portal-hopper': genre('Fantasy'),
  'last-cowboy': genre('Western'), 'needle-drop': genre('Music'),
  'genre-tourist': {
    count: 40,
    film: (i, films, day, random) => {
      const genres = [...new Set(films.flatMap((film) => film.genres))].sort()
      return random.pick(films.filter((film) => film.genres.includes(genres[i % genres.length])))
    },
  },
  'sunday-scream': kindOn(['Horror'], (day) => day.weekday === 0),
  'thirty-one-nights': kindOn(['Horror'], (day) => day.month === 9),
  'saturday-cartoon': kindOn(['Animation'], (day) => day.weekday === 6),
  'trench-coat': likes((film) => is(film, 'Crime', 'Mystery') && film.released < 1970, 50, 30),
  'nervous-laugher': likes((film) => is(film, 'Horror') && is(film, 'Comedy')), 'meet-cute': likes((film) => is(film, 'Romance') && is(film, 'Comedy')),
  'left-bank': spoken('fr'),
  'bargain-bin': likes((film) => film.average < 5.5),
  'steady-regular': {
    count: 14, weekdays: Array(7).fill(1), months: Array(12).fill(1), unrated: 0, rewatches: 0, rate: (film, random) => random.pick([2, 2.5, 3, 4, 4.5]),
    film: (i, films, day, random) => {
      const released = [1987, 1995, 1998, 2001, 2004, 2006, 2008, 2010, 2012, 2014, 2016, 2019, 2021, 2022][i]
      return random.pick(films.filter((film) => film.released === released && film.language === 'en' && film.votes < 9000 && !is(film, 'Horror', 'Romance')))
    },
  },
}
