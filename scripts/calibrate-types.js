// Measures how rare each moviegoer type's habit is among made-up viewers, and saves the
// result for the app to score with. Run it again after changing a type:
//   npm run calibrate-types          measure and save
//   npm run calibrate-types -- check only print how the types are spread
import { writeFileSync } from 'node:fs'
import { getStats } from '../src/stats/getStats.js'
import { rankTypes, TYPES } from '../src/stats/moviegoerType.js'
import { makeFilms, makeViewer, toEntries } from '../tests/madeUpDiaries.js'

const YEAR = 2025
const VIEWERS = 8000
const films = makeFilms(YEAR)
const statsOf = (seed) => {
  const { rows, details } = makeViewer(seed, films, YEAR)
  return [getStats(toEntries(rows), YEAR), details]
}

if (process.argv[2] !== 'check') {
  const excesses = Object.fromEntries(TYPES.map(({ id }) => [id, []]))
  for (let seed = 0; seed < VIEWERS; seed += 1) {
    for (const { id, excess } of rankTypes(...statsOf(seed))) excesses[id].push(excess)
  }
  const lines = TYPES.filter(({ limit }) => limit !== undefined).map(({ id, limit }) => {
    const list = excesses[id]
    // Half a viewer, so a habit nobody had still counts as rare instead of impossible.
    const reached = Math.max(list.length, 0.5) / VIEWERS
    // At least 5% of the limit: when few got there, the average says little.
    const usual = list.reduce((sum, excess) => sum + excess, 0) / Math.max(1, list.length)
    return `  '${id}': [${Number(reached.toPrecision(3))}, ${Number(Math.max(usual, limit * 0.05).toPrecision(3))}],`
  })
  writeFileSync(new URL('../src/stats/types/rarity.js', import.meta.url), `// Made by scripts/calibrate-types.js from ${VIEWERS} made-up viewers. Don't edit by hand.
// id: [share of viewers who reach the type's limit, how far past it they go on average]
export const RARITY = {
${lines.join('\n')}
}
`)
  console.log('Saved. Now run: npm run calibrate-types -- check')
} else {
  for (const lookup of [true, false]) {
    const counts = new Map(TYPES.filter((type) => lookup || !type.needsLookup).map(({ id }) => [id, 0]))
    const viewers = 3000
    for (let seed = VIEWERS; seed < VIEWERS + viewers; seed += 1) {
      const [stats, details] = statsOf(seed)
      const { id } = rankTypes(stats, lookup ? details : null)[0]
      counts.set(id, counts.get(id) + 1)
    }
    const sorted = [...counts].sort((a, b) => b[1] - a[1])
    const never = sorted.filter(([, n]) => n === 0).map(([id]) => id)
    console.log(`\n${lookup ? 'With' : 'Without'} film details: ${counts.size} types, ${viewers} viewers. Never came up: ${never.length}${never.length ? ` (${never.join(', ')})` : ''}`)
    console.log(sorted.filter(([, n]) => n).map(([id, n]) => `${id} ${((100 * n) / viewers).toFixed(1)}%`).join(', '))
  }
}
