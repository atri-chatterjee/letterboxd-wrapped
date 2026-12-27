import { amount, share } from './define.js'

const has = (...genres) => (film) => genres.some((genre) => film.genres.includes(genre))
const of = (...genres) => (f) => f.entries.filter(has(...genres))
const genre = (id, name, genres, from, words, min = 4) =>
  share({ id, name, needsLookup: true, is: has(...genres), from, min, rule: (p) => `${p} of your films were ${words}` })
/** Most of one kind of film falls on certain days, or is a certain kind itself. */
const pair = (id, name, genres, is, from, rule, size = 5) =>
  share({ id, name, needsLookup: true, of: of(...genres), is, from, min: 4, size, rule })
const both = (id, name, first, second, from, words) =>
  share({ id, name, needsLookup: true, is: (film) => film.genres.includes(first) && film.genres.includes(second), from, min: 4, rule: (_, n) => `You watched ${n} films that were both ${words}` })
const language = (id, name, codes, from, words) =>
  share({ id, name, needsLookup: true, is: (film) => codes.includes(film.language), from, min: 3, rule: (_, n) => `You watched ${n} films originally in ${words}` })

export const GENRE_TYPES = [
  genre('final-girl', 'The Horror Hound', ['Horror'], 0.28, 'horror'),
  genre('hopeless-romantic', 'The Hopeless Romantic', ['Romance'], 0.27, 'romances'),
  genre('armchair-detective', 'The Armchair Detective', ['Crime', 'Mystery'], 0.38, 'crime or mystery'),
  genre('space-cadet', 'The Space Cadet', ['Science Fiction'], 0.26, 'science fiction'),
  genre('doc-head', 'The Doc Head', ['Documentary'], 0.1, 'documentaries', 3),
  genre('ink-and-paint', 'The Animation Fan', ['Animation'], 0.18, 'animated'),
  genre('stunt-double', 'The Stunt Double', ['Action'], 0.36, 'action films'),
  genre('laugh-track', 'The Laugh Track', ['Comedy'], 0.48, 'comedies'),
  genre('portal-hopper', 'The Portal Hopper', ['Fantasy'], 0.23, 'fantasy'),
  genre('last-cowboy', 'The Last Cowboy in Town', ['Western'], 0.05, 'westerns', 3),
  genre('needle-drop', 'The Music Lover', ['Music'], 0.09, 'music films', 3),
  amount({
    id: 'genre-tourist', name: 'The Genre Tourist', needsLookup: true, when: (f) => f.films.length <= 80,
    value: (f) => [new Set(f.films.flatMap((film) => film.genres)).size, f.films.length],
    from: 18, rule: (n, films) => `Your ${films} films covered ${n} genres`,
  }),

  // Pairs
  pair('sunday-scream', 'The Sunday Scream', ['Horror'], (e) => e.weekday === 0, 0.36, (p) => `${p} of your horror films were on a Sunday`),
  pair('thirty-one-nights', 'The Halloween Fan', ['Horror'], (e) => e.month === 9, 0.4, (_, n) => `You watched ${n} horror films in October`),
  pair('saturday-cartoon', 'The Saturday Cartoon', ['Animation'], (e) => e.weekday === 6, 0.38, (p) => `${p} of your animated films were on a Saturday`),
  pair('trench-coat', 'The Old-School Detective', ['Crime', 'Mystery'], (e) => e.released !== null && e.released < 1970, 0.22, (_, n) => `You watched ${n} crime or mystery films from before 1970`, 8),
  both('nervous-laugher', 'The Nervous Laugher', 'Horror', 'Comedy', 0.04, 'horror and comedy'),
  both('meet-cute', 'The Meet-Cute', 'Romance', 'Comedy', 0.15, 'romance and comedy'),

  // World cinema
  language('left-bank', 'The French Film Fan', ['fr'], 0.09, 'French'),

  // Well known, little known
  share({ id: 'bargain-bin', name: 'The Bargain Bin Diver', needsLookup: true, is: (film) => film.crowd !== null && film.crowd < 2.75, from: 0.14, min: 4, rule: (p) => `The crowd scores ${p} of your films under 5.5 out of 10` }),
]
