import { amount, share } from './define.js'

const has = (...genres) => (film) => genres.some((genre) => film.genres.includes(genre))
const of = (...genres) => (f) => f.entries.filter(has(...genres))
const old = (film, f) => film.released !== null && f.year - film.released >= 20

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
  genre('final-girl', 'The Final Girl', ['Horror'], 0.28, 'horror'),
  genre('hopeless-romantic', 'The Hopeless Romantic', ['Romance'], 0.27, 'romances'),
  genre('armchair-detective', 'The Armchair Detective', ['Crime', 'Mystery'], 0.38, 'crime or mystery'),
  genre('space-cadet', 'The Space Cadet', ['Science Fiction'], 0.26, 'science fiction'),
  genre('doc-head', 'The Doc Head', ['Documentary'], 0.1, 'documentaries', 3),
  genre('ink-and-paint', 'The Ink and Paint Club', ['Animation'], 0.18, 'animated'),
  genre('stunt-double', 'The Stunt Double', ['Action'], 0.36, 'action films'),
  genre('laugh-track', 'The Laugh Track', ['Comedy'], 0.48, 'comedies'),
  genre('portal-hopper', 'The Portal Hopper', ['Fantasy'], 0.2, 'fantasy'),
  genre('war-room', 'The War Room', ['War'], 0.08, 'war films', 3),
  genre('last-cowboy', 'The Last Cowboy in Town', ['Western'], 0.05, 'westerns', 3),
  genre('period-piece', 'The Period Piece', ['History'], 0.13, 'historical', 3),
  genre('needle-drop', 'The Needle Drop', ['Music'], 0.09, 'music films', 3),
  amount({
    id: 'genre-tourist', name: 'The Genre Tourist', needsLookup: true, when: (f) => f.films.length <= 80,
    value: (f) => [new Set(f.films.flatMap((film) => film.genres)).size, f.films.length],
    from: 18, rule: (n, films) => `Your ${films} films covered ${n} genres`,
  }),

  // Pairs
  pair('sunday-scream', 'The Sunday Scream', ['Horror'], (e) => e.weekday === 0, 0.36, (p) => `${p} of your horror films were on a Sunday`),
  pair('thirty-one-nights', 'The Thirty-One Nights', ['Horror'], (e) => e.month === 9, 0.4, (_, n) => `You watched ${n} horror films in October`),
  pair('saturday-cartoon', 'The Saturday Cartoon', ['Animation'], (e) => e.weekday === 6, 0.38, (p) => `${p} of your animated films were on a Saturday`),
  pair('midweek-mystery', 'The Midweek Mystery', ['Crime', 'Mystery'], (e) => e.weekday >= 1 && e.weekday <= 4, 0.68, (p) => `${p} of your crime and mystery films were on a Monday to Thursday`, 8),
  pair('crypt-curator', 'The Crypt Curator', ['Horror'], old, 0.55, (p) => `${p} of your horror films were 20 or more years old`),
  pair('retro-futurist', 'The Retro Futurist', ['Science Fiction'], old, 0.55, (p) => `${p} of your science fiction was 20 or more years old`),
  pair('trench-coat', 'The Trench Coat', ['Crime', 'Mystery'], (e) => e.released !== null && e.released < 1970, 0.22, (_, n) => `You watched ${n} crime or mystery films from before 1970`, 8),
  both('nervous-laugher', 'The Nervous Laugher', 'Horror', 'Comedy', 0.06, 'horror and comedy'),
  both('meet-cute', 'The Meet-Cute', 'Romance', 'Comedy', 0.13, 'romance and comedy'),

  // World cinema
  share({ id: 'world-stage', name: 'The World Stage', needsLookup: true, is: (film) => film.language !== null && film.language !== 'en', from: 0.42, min: 5, rule: (p) => `${p} of your films were originally in a language other than English` }),
  amount({
    id: 'passport-stamper', name: 'The Passport Stamper', needsLookup: true, value: (f) => new Set(f.films.map((film) => film.language).filter(Boolean)).size, from: 10,
    rule: (n) => `Your films came in ${n} original languages`,
  }),
  language('left-bank', 'The Left Bank Regular', ['fr'], 0.09, 'French'),
  language('tokyo-connection', 'The Tokyo Connection', ['ja'], 0.1, 'Japanese'),
  language('seoul-searcher', 'The Seoul Searcher', ['ko'], 0.06, 'Korean'),
  language('spanish-reel', 'The Spanish Reel', ['es'], 0.07, 'Spanish'),
  language('interval-regular', 'The Interval Regular', ['hi', 'ta', 'te', 'ml', 'kn', 'mr', 'bn'], 0.05, 'an Indian language'),

  // Well known, little known
  share({ id: 'deep-cutter', name: 'The Deep Cutter', needsLookup: true, is: (film) => film.votes !== null && film.votes < 300, from: 0.2, min: 4, rule: (p) => `${p} of your films have fewer than 300 votes online` }),
  share({ id: 'household-names', name: 'The Household Names', needsLookup: true, is: (film) => film.votes >= 10_000, from: 0.5, min: 6, rule: (p) => `${p} of your films have more than 10,000 votes online` }),
  share({ id: 'bargain-bin', name: 'The Bargain Bin Diver', needsLookup: true, is: (film) => film.crowd !== null && film.crowd < 2.75, from: 0.14, min: 4, rule: (p) => `The crowd scores ${p} of your films under 5.5 out of 10` }),
]
