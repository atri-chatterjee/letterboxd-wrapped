import { averageText, starsText } from '../../story/format.js'
import { amount, share } from './define.js'
import { countBy, mean } from './facts.js'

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

/** Splits the rated films in time: whether the later half was rated higher. */
const laterHalf = (f) => {
  const middle = Math.floor(f.rated.length / 2)
  const early = new Set(f.rated.slice(0, middle))
  return compare(f.rated, (entry) => !early.has(entry), 10)
}

export const RATING_TYPES = [
  amount({ id: 'tough-critic', name: 'The Tough Critic', when: (f) => f.rated.length >= 5, value: (f) => f.average, upTo: 2.75, rule: (n) => `Your average rating was ${averageText(n)} stars` }),
  amount({ id: 'easy-crowd', name: 'The Easy Crowd', when: (f) => f.rated.length >= 5, value: (f) => f.average, from: 4, rule: (n) => `Your average rating was ${averageText(n)} stars` }),
  share({ id: 'half-star-assassin', name: 'The Half-Star Assassin', of: rated, is: (e) => e.rating === 0.5, from: 0.05, rule: (_, n) => `You gave ${n} films half a star` }),
  share({ id: 'fence-sitter', name: 'The Fence Sitter', of: rated, is: (e) => e.rating === 3 || e.rating === 3.5, from: 0.56, min: 8, size: 15, rule: (p) => `${p} of your ratings were 3 or 3.5 stars` }),
  share({ id: 'five-star-general', name: 'The Five-Star General', of: rated, is: (e) => e.rating === 5, from: 0.2, min: 4, rule: (p) => `You gave 5 stars to ${p} of the films you rated` }),
  amount({
    id: 'locked-vault', name: 'The Locked Vault', value: (f) => (f.rated.some((e) => e.rating === 5) ? null : f.rated.length), from: 40,
    rule: (n) => `You rated ${n} films and none of them got 5 stars`,
  }),
  amount({
    id: 'full-spectrum', name: 'The Full Spectrum',
    value: (f) => { const steps = countBy(f.rated, (e) => e.rating); return steps.size === 10 ? [Math.min(...steps.values()), f.rated.length] : null },
    from: 1, rule: (_, n) => `Your ${n} ratings used every step from half a star to 5`,
  }),
  amount({
    id: 'love-or-leave', name: 'The Love It or Leave It', when: (f) => f.rated.length >= 15,
    value: (f) => {
      const low = f.rated.filter((e) => e.rating <= 2).length / f.rated.length
      const high = f.rated.filter((e) => e.rating >= 4.5).length / f.rated.length
      return low >= 0.15 && high >= 0.15 ? low + high : null
    },
    from: 0.42, rule: (n) => `${Math.round(n * 100)}% of your ratings were either 2 stars or less, or 4.5 or more`,
  }),
  amount({
    id: 'whole-number', name: 'The Whole Number Purist', value: (f) => (f.rated.every((e) => e.rating % 1 === 0) ? f.rated.length : null), from: 20,
    rule: (n) => `You gave ${n} ratings without a single half star`,
  }),
  share({ id: 'sealed-envelope', name: 'The Sealed Envelope', of: (f) => f.entries, is: (e) => e.rating === null, from: 0.4, min: 5, rule: (p) => `You left ${p} of your films without a rating` }),
  amount({
    id: 'narrow-margin', name: 'The Narrow Margin', when: (f) => f.rated.length >= 20,
    value: (f) => { const all = f.rated.map((e) => e.rating); return [Math.max(...all) - Math.min(...all), [Math.min(...all), Math.max(...all)]] },
    upTo: 2, rule: (_, [low, high]) => (low === high ? `Every film you rated got ${starsText(low)}` : `Every rating you gave was between ${low} and ${high} stars`),
  }),
  amount({ id: 'slow-thaw', name: 'The Slow Thaw', value: laterHalf, from: 0.4, rule: (_, [late, early]) => `Your average rose from ${early} stars early in the year to ${late} later on` }),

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

