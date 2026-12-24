import { amount, percent, share } from './define.js'
import { countBy } from './facts.js'

const dated = (f) => f.dated
const between = (first, last) => (film) => film.released >= first && film.released <= last

const era = (id, name, first, last, from, words) =>
  share({ id, name, of: dated, is: between(first, last), from, min: 4, rule: (p) => `${p} of your films ${words}` })
const decade = (id, name, first, from) => era(id, name, first, first + 9, from, `came out in the ${first}s`)

const title = ({ id, name, matches, from, min = 4, rule }) =>
  share({ id, name, is: (film) => matches(film.title), from, min, size: 15, rule })

const wordsOf = (text) => text.split(/\s+/).filter((word) => /[\p{L}\p{N}]/u.test(word))
/** The letter a title is filed under: "The Thing" is under T for Thing. */
const letterOf = (text) => /\p{L}/u.exec(text.replace(/^(the|a|an)\s+(?=\S)/i, ''))?.[0].toUpperCase() ?? null
const PART = /\b(part|chapter|vol|volume|episode)\b|\s([2-9]|II|III|IV|V|VI|VII|VIII|IX)(?=$|[:\s-])/i
const COLOR = /\b(red|blue|green|yellow|orange|purple|violet|pink|black|white|gr[ae]y|brown|gold|golden|silver|scarlet|crimson)\b/i
const ANIMAL = /\b(dogs?|cats?|wolf|wolves|bears?|birds?|lions?|tigers?|horses?|apes?|monkeys?|spiders?|bats?|fox|sharks?|ducks?|swan|bulls?|rats?|mouse|lambs?|penguins?|snakes?|rabbits?|bees?|lobster|elephant|eagle|dragons?|dinosaurs?)\b/i

/** A rewatch and the days since the last time, the fewest there were. */
const quickest = (f) => {
  const last = new Map()
  let best = null
  for (const { key, dayNumber } of f.entries) {
    if (last.has(key) && (best === null || dayNumber - last.get(key) < best)) best = dayNumber - last.get(key)
    last.set(key, dayNumber)
  }
  return best
}

/** How many films got a different rating the second time, by a star or more. */
const changedMinds = (f) => {
  const first = new Map()
  const changed = new Set()
  for (const { key, rating } of f.rated) {
    if (first.has(key) && Math.abs(first.get(key) - rating) >= 1) changed.add(key)
    if (!first.has(key)) first.set(key, rating)
  }
  return changed.size
}

export const FILM_TYPES = [
  // Release years
  share({ id: 'time-traveler', name: 'The Time Traveler', of: dated, is: (film, f) => f.year - film.released >= 20, from: 0.4, size: 5, rule: (p) => `${p} of your films were 20 or more years old` }),
  share({ id: 'opening-nighter', name: 'The Opening Nighter', of: dated, is: (film, f) => film.released === f.year, from: 0.5, min: 5, rule: (p, count, total, f) => `${p} of your films came out in ${f.year}` }),
  share({ id: 'fashionably-late', name: 'The Fashionably Late', of: dated, is: (film, f) => film.released === f.year - 1, from: 0.24, min: 5, rule: (p, count, total, f) => `${p} of your films came out in ${f.year - 1}` }),
  share({ id: 'silent-treatment', name: 'The Silent Treatment', of: dated, is: between(1880, 1929), from: 0.03, rule: (_, n) => `You watched ${n} films from before 1930` }),
  era('golden-age-guest', 'The Golden Age Guest', 1930, 1959, 0.12, 'came out between 1930 and 1959'),
  decade('new-waver', 'The New Waver', 1960, 0.1),
  decade('grainy-seventies', 'The Grainy Seventies', 1970, 0.13),
  decade('vhs-rewinder', 'The VHS Rewinder', 1980, 0.18),
  decade('stuck-in-the-90s', "Stuck in the '90s", 1990, 0.24),
  decade('dvd-extra', 'The DVD Extra', 2000, 0.3),
  decade('recent-nostalgic', 'The Recent Nostalgic', 2010, 0.42),
  amount({
    id: 'decade-hopper', name: 'The Decade Hopper', value: (f) => new Set(f.dated.map((film) => Math.floor(film.released / 10))).size, from: 10,
    rule: (n) => `Your films came from ${n} different decades`,
  }),
  amount({
    id: 'vintage-picker', name: 'The Vintage Picker', when: (f) => f.dated.length >= 15,
    value: (f) => {
      const past = f.dated.filter((film) => f.year - film.released >= 5)
      const [released, count] = [...countBy(past, (film) => film.released)].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0] ?? []
      return count >= 4 ? [count / f.dated.length, [released, count]] : null
    },
    from: 0.1, rule: (_, [released, count]) => `${count} of your films came out in ${released}`,
  }),

  // Rewatches
  amount({
    id: 'rewatcher', name: 'The Rewatcher', when: (f) => f.rewatches >= 3, value: (f) => f.rewatches / f.entries.length, from: 0.2,
    rule: (_, __, f) => `${percent(f.rewatches, f.entries.length)} of your films were rewatches`,
  }),
  amount({
    id: 'no-encores', name: 'The No Encores', value: (f) => (f.rewatches ? null : f.entries.length), from: 60,
    rule: (n) => `You logged ${n} films without a single rewatch`,
  }),
  amount({
    id: 'broken-record', name: 'The Broken Record', value: (f) => Math.max(...countBy(f.entries, (entry) => entry.key).values()), from: 3,
    rule: (n) => `You logged the same film ${n} times`,
  }),
  amount({
    id: 'instant-replay', name: 'The Instant Replay', value: quickest, upTo: 10,
    rule: (n) => (n === 0 ? 'You watched the same film twice in one day' : `You watched a film again just ${n === 1 ? 'a day' : `${n} days`} later`),
  }),
  amount({ id: 'second-opinion', name: 'The Second Opinion', value: changedMinds, from: 1, rule: (n) => `You changed your rating of ${n === 1 ? 'a film' : `${n} films`} by a star or more` }),

  // Titles
  title({ id: 'one-word-wonder', name: 'The One-Word Wonder', matches: (t) => wordsOf(t).length === 1, from: 0.36, min: 6, rule: (p) => `${p} of your films had a one-word title` }),
  title({ id: 'marquee-filler', name: 'The Marquee Filler', matches: (t) => wordsOf(t).length >= 5, from: 0.24, rule: (p) => `${p} of your films had a title of five words or more` }),
  title({ id: 'numbers-game', name: 'The Numbers Game', matches: (t) => /\d/.test(t), from: 0.12, rule: (_, n) => `${n} of your films had a number in the title` }),
  title({ id: 'two-part-title', name: 'The Two-Part Title', matches: (t) => t.includes(':'), from: 0.16, rule: (_, n) => `${n} of your films had a colon in the title` }),
  title({ id: 'punctuator', name: 'The Exclamation Point', matches: (t) => /[!?]/.test(t), from: 0.04, min: 3, rule: (_, n) => `${n} of your films had a "!" or "?" in the title` }),
  title({ id: 'sequel-seeker', name: 'The Sequel Seeker', matches: (t) => PART.test(t), from: 0.1, rule: (_, n) => `${n} of your films had a part number in the title` }),
  title({ id: 'color-coordinator', name: 'The Color Coordinator', matches: (t) => COLOR.test(t), from: 0.06, min: 3, rule: (_, n) => `${n} of your films had a color in the title` }),
  title({ id: 'title-zoologist', name: 'The Title Zoologist', matches: (t) => ANIMAL.test(t), from: 0.06, min: 3, rule: (_, n) => `${n} of your films had an animal in the title` }),
  amount({
    id: 'brought-to-you-by', name: 'Brought to You by the Letter', when: (f) => f.films.length >= 20,
    value: (f) => {
      const [letter, count] = [...countBy(f.films, (film) => letterOf(film.title))].filter(([key]) => key).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0] ?? []
      return letter ? [count / f.films.length, [letter, count]] : null
    },
    from: 0.17, rule: (_, [letter, count]) => `${count} of your films are filed under ${letter}`,
  }),
]
