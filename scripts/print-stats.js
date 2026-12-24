// Prints one year's stats from a real export, for checking by hand.
// Usage: npm run stats -- [export.zip] [year]
import { readdirSync, readFileSync } from 'node:fs'
import { parseExport } from '../src/data/parseExport.js'
import { getStats, getYears } from '../src/stats/getStats.js'

const args = process.argv.slice(2)
const zipPath =
  args.find((arg) => arg.endsWith('.zip')) ??
  readdirSync('.').filter((name) => name.endsWith('.zip')).sort().at(-1)
if (!zipPath) {
  console.error('No ZIP found. Usage: npm run stats -- export.zip [year]')
  process.exit(1)
}
const { entries, skipped } = await parseExport(readFileSync(zipPath))
const years = getYears(entries)
const year = Number(args.find((arg) => /^\d{4}$/.test(arg)) ?? years[0])
const { credits, ...stats } = getStats(entries, year)
console.log(JSON.stringify({ diaryEntries: entries.length, skipped, years, credits: credits.length, ...stats }, null, 2))
