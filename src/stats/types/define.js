// Two ways to define a type. Both give { id, name, needsLookup, limit, measure }, where
// measure(facts) is null when the rule isn't met, or { excess, rule }: how far past the
// limit the year went, and the sentence that says so with the viewer's own number.

/** "68%". Only says 100% when it is all of them. */
export function percent(part, whole) {
  const rounded = Math.round((100 * part) / whole)
  return `${rounded === 100 && part < whole ? 99 : rounded}%`
}

// A few films can give a big share by luck, so small lists count for less.
const LUCK = 4

/**
 * At least `from` of a list. `of(facts)` is the list, `is(item, facts)` picks from it, and
 * `rule(share, count, total, facts)` is the sentence. It takes `min` films, from a list of `size`.
 */
export function share({ id, name, needsLookup = false, when = () => true, of = (f) => f.films, is, from, min = 3, size = 10, rule }) {
  return {
    id, name, needsLookup, limit: from,
    measure(facts) {
      const list = of(facts)
      if (list.length < size || !when(facts)) return null
      const count = list.filter((item) => is(item, facts)).length
      if (count < min || count / list.length < from) return null
      return {
        excess: Math.max(0, count / (list.length + LUCK) - from),
        rule: rule(percent(count, list.length), count, list.length, facts),
      }
    },
  }
}

/**
 * A number that is at least `from`, or at most `upTo`. `value(facts)` is the number, null
 * when there isn't one, or [number, more], and `rule(number, more, facts)` is the sentence.
 */
export function amount({ id, name, needsLookup = false, when = () => true, value, from, upTo, rule }) {
  return {
    id, name, needsLookup, limit: from ?? upTo,
    measure(facts) {
      if (!facts.entries.length || !when(facts)) return null
      const [number, more] = [value(facts)].flat(1)
      if (number === null || number === undefined) return null
      const excess = from === undefined ? upTo - number : number - from
      return excess < 0 ? null : { excess, rule: rule(number, more, facts) }
    },
  }
}
