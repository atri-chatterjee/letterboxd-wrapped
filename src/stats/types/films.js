import { amount, percent, share } from './define.js'

const dated = (f) => f.dated
const between = (first, last) => (film) => film.released >= first && film.released <= last

const era = (id, name, first, last, from, words) =>
  share({ id, name, of: dated, is: between(first, last), from, min: 4, rule: (p) => `${p} of your films ${words}` })
const decade = (id, name, first, from) => era(id, name, first, first + 9, from, `came out in the ${first}s`)

const title = ({ id, name, matches, from, min = 4, rule }) =>
  share({ id, name, is: (film) => matches(film.title), from, min, size: 15, rule })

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

export const FILM_TYPES = [
  // Release years
  share({ id: 'opening-nighter', name: 'The Opening Nighter', of: dated, is: (film, f) => film.released === f.year, from: 0.5, min: 5, rule: (p, count, total, f) => `${p} of your films came out in ${f.year}` }),
  share({ id: 'fashionably-late', name: 'The Fashionably Late', of: dated, is: (film, f) => film.released === f.year - 1, from: 0.24, min: 5, rule: (p, count, total, f) => `${p} of your films came out in ${f.year - 1}` }),
  decade('new-waver', 'The New Waver', 1960, 0.1),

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
    id: 'instant-replay', name: 'The Instant Replay', value: quickest, upTo: 10,
    rule: (n) => (n === 0 ? 'You watched the same film twice in one day' : `You watched a film again just ${n === 1 ? 'a day' : `${n} days`} later`),
  }),

  // Titles
  title({ id: 'punctuator', name: 'The Exclamation Point', matches: (t) => /[!?]/.test(t), from: 0.04, min: 3, rule: (_, n) => `${n} of your films had a "!" or "?" in the title` }),
  title({ id: 'title-zoologist', name: 'The Title Zoologist', matches: (t) => ANIMAL.test(t), from: 0.06, min: 3, rule: (_, n) => `${n} of your films had an animal in the title` }),
]
