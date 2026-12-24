import { averageText } from '../../story/format.js'
import { amount, share } from './define.js'
import { mean } from './facts.js'

const rated = (f) => f.rated
const averageOf = (entries) => mean(entries.map((entry) => entry.rating))

/** The averages of two groups of rated films, as [how much higher the first is, [first, second]]. */
function compare(entries, isFirst, min) {
  const first = entries.filter(isFirst)
  const second = entries.filter((entry) => !isFirst(entry))
  if (first.length < min || second.length < min) return null
  const averages = [averageOf(first), averageOf(second)]
  return [averages[0] - averages[1], averages.map(averageText)]
}

export const RATING_TYPES = [
  amount({ id: 'tough-critic', name: 'The Tough Critic', when: (f) => f.rated.length >= 5, value: (f) => f.average, upTo: 2.75, rule: (n) => `Your average rating was ${averageText(n)} stars` }),
  amount({ id: 'easy-crowd', name: 'The Easy Crowd', when: (f) => f.rated.length >= 5, value: (f) => f.average, from: 4, rule: (n) => `Your average rating was ${averageText(n)} stars` }),
  share({ id: 'half-star-assassin', name: 'The Half-Star Assassin', of: rated, is: (e) => e.rating === 0.5, from: 0.05, rule: (_, n) => `You gave ${n} films half a star` }),
  share({ id: 'fence-sitter', name: 'The Fence Sitter', of: rated, is: (e) => e.rating === 3 || e.rating === 3.5, from: 0.56, min: 8, size: 15, rule: (p) => `${p} of your ratings were 3 or 3.5 stars` }),
  share({ id: 'sealed-envelope', name: 'The Sealed Envelope', of: (f) => f.entries, is: (e) => e.rating === null, from: 0.4, min: 5, rule: (p) => `You left ${p} of your films without a rating` }),

  // Against the crowd
  amount({
    id: 'contrarian', name: 'The Contrarian', needsLookup: true,
    value: (f) => { const both = f.rated.filter((e) => e.crowd !== null); return both.length >= 15 ? mean(both.map((e) => Math.abs(e.rating - e.crowd))) : null },
    from: 0.95, rule: (n) => `Your ratings were ${averageText(n)} stars away from the crowd's on average`,
  }),
  amount({
    id: 'consensus-builder', name: 'The Consensus Builder', needsLookup: true,
    value: (f) => { const both = f.rated.filter((e) => e.crowd !== null); return both.length >= 15 ? mean(both.map((e) => Math.abs(e.rating - e.crowd))) : null },
    upTo: 0.45, rule: (n) => `Your ratings were only ${averageText(n)} stars away from the crowd's on average`,
  }),
  share({
    id: 'defense-attorney', name: 'The Defense Attorney', needsLookup: true, of: (f) => f.rated.filter((e) => e.crowd !== null), is: (e) => e.rating >= e.crowd + 1,
    from: 0.25, min: 5, size: 15, rule: (_, n) => `You rated ${n} films at least a full star above the crowd`,
  }),
  share({
    id: 'hype-inspector', name: 'The Hype Inspector', needsLookup: true, of: (f) => f.rated.filter((e) => e.crowd !== null), is: (e) => e.rating <= e.crowd - 1,
    from: 0.3, min: 5, size: 15, rule: (_, n) => `You rated ${n} films at least a full star below the crowd`,
  }),
  amount({
    id: 'five-star-scream', name: 'The Five-Star Scream', needsLookup: true, value: (f) => compare(f.rated, (e) => e.genres.includes('Horror'), 5), from: 0.4,
    rule: (_, [those, rest]) => `You gave horror ${those} stars on average, and everything else ${rest}`,
  }),
]

