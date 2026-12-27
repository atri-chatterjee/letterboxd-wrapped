import { crc32, deflateSync } from 'node:zlib'
import { expect, test as base } from '@playwright/test'
import { withoutShows, withPosters } from '../src/data/posters.js'
import { parseExport } from '../src/data/parseExport.js'
import { getStats } from '../src/stats/getStats.js'
import { settleType } from '../src/stats/settleType.js'
import { getCards } from '../src/story/cards.js'
import { BROKEN_POSTER, makeZip, NO_POSTER, SHOW } from './diaries.js'

/** A plain 2 by 3 PNG, for every made-up poster. */
function png() {
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data])
    const out = Buffer.alloc(body.length + 8)
    out.writeUInt32BE(data.length, 0)
    body.copy(out, 4)
    out.writeUInt32BE(crc32(body), body.length + 4)
    return out
  }
  const header = Buffer.from([0, 0, 0, 2, 0, 0, 0, 3, 8, 2, 0, 0, 0])
  const rows = Buffer.concat(Array.from({ length: 3 }, () => Buffer.from([0, 90, 60, 140, 90, 60, 140])))
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', header), chunk('IDAT', deflateSync(rows)), chunk('IEND', Buffer.alloc(0))])
}
const POSTER = png()

const GENRES = [['Drama'], ['Comedy'], ['Horror'], ['Romance', 'Drama'], ['Thriller'], ['Science Fiction'], ['Western']]

/** What the pretend lookup knows about a film. The same film always gets the same answer. */
function answer({ title, year }) {
  const n = [...title].reduce((sum, letter) => sum + letter.charCodeAt(0), 0)
  return {
    poster: title === NO_POSTER ? null : `https://image.tmdb.org/t/p/w342/${title.replace(/\W+/g, '_')}.png`,
    genres: GENRES[n % GENRES.length],
    language: 'en',
    average: 7,
    votes: 500,
    released: year,
    ...(title === SHOW && { isShow: true }),
  }
}

/**
 * Every test's page answers the lookup and the posters itself and reaches nothing else outside,
 * and any error in the page fails the test. Set `lookup` to 'error' or 'offline' to break the lookup.
 */
export const test = base.extend({
  lookup: ['ok', { option: true }],
  page: async ({ page, lookup, baseURL }, use) => {
    const errors = []
    page.on('pageerror', (error) => errors.push(error.message))
    await page.route((url) => !url.href.startsWith(baseURL) && /^https?:/.test(url.href), (route) => route.abort())
    await page.route('https://image.tmdb.org/**', (route) =>
      route.request().url().includes(BROKEN_POSTER.replace(' ', '_'))
        ? route.fulfill({ status: 404, headers: { 'Access-Control-Allow-Origin': '*' } })
        : route.fulfill({ body: POSTER, contentType: 'image/png', headers: { 'Access-Control-Allow-Origin': '*' } }))
    await page.route('**/api/posters', (route) => {
      if (lookup === 'offline') return route.abort()
      if (lookup === 'error') return route.fulfill({ status: 502, json: { error: 'Made-up failure.' } })
      return route.fulfill({ json: route.request().postDataJSON().map(answer) })
    })
    await use(page)
    expect(errors, 'errors thrown in the page').toEqual([])
  },
})
export { expect }

/** The slides the app's own rules give this diary's year, with their seconds on screen. */
export async function expectedCards(file, { year = 2025, lookup = 'ok' } = {}) {
  const { entries, reviews } = await parseExport(file.buffer)
  const details = Object.fromEntries(entries.map((entry) => {
    if (lookup !== 'ok') return [entry.filmKey, null]
    const found = answer(entry)
    return [entry.filmKey, entry.title === BROKEN_POSTER ? { ...found, poster: null } : found]
  }))
  const kept = withoutShows(entries, details)
  const { type } = settleType(getStats(kept, year, details), details, {}, { finished: true, hasLookup: true })
  return getCards(withPosters({ ...getStats(kept, year, details, reviews), moviegoerType: type }, details))
}

export const story = (page) => page.locator('.story')
export async function onCard(page, id, options) {
  await expect(story(page)).toHaveAttribute('data-card', id, options)
  // On a phone the slide before is still leaving for a moment.
  await expect(page.locator('.card')).toHaveCount(1)
}
// On phones the story's arrows are called "Next slide" and "Previous slide".
export const button = (page, name) => page.getByRole('button', /^(Next|Previous)$/.test(name) ? { name: new RegExp(`^${name}( slide)?$`) } : { name, exact: true })

/** For what comes by itself in a few seconds. The app holds Next about 8 at most; a slow computer needs more than the usual 5. */
export const ARRIVAL = { timeout: 15_000 }

/** Until the slide has shown everything: keys, clicks and swipes are ignored going forward until then. A click on Next waits by itself. */
export const ready = (page) => expect(page.locator('.story-bottom [aria-disabled]')).toHaveCount(0, { timeout: 30_000 }) // the credits roll takes up to about 20 seconds

/** Opens the tickets if the story is on them and any is still closed: until then it can't go on. */
export async function openTickets(page) {
  if (await story(page).getAttribute('data-card') !== 'tickets') return
  const tickets = page.locator('.card .tickets')
  await expect(tickets).toHaveCount(1, ARRIVAL) // after the teaser
  await expect(async () => {
    // Looked and clicked in one step: once all are open, a click on the slide goes back or on.
    await page.locator('.card').evaluate((card) => card.querySelector('.tickets[data-waiting]') && card.click())
    await expect(page.locator('.tickets[data-waiting]')).toHaveCount(0, { timeout: 100 })
  }).toPass({ intervals: [450], timeout: 30_000 })
}

/** Next, opening the tickets first if the story is on them. */
export async function goNext(page) {
  await openTickets(page)
  await button(page, 'Next').click()
}

export async function importZip(page, options) {
  const file = await makeZip(options)
  await page.goto('/')
  await page.locator('input[type=file]').setInputFiles(file)
  await expect(button(page, 'Start the movie')).toBeVisible()
  return file
}

/** Starts the movie and waits for its first slide, after the countdown. */
export async function startMovie(page) {
  await button(page, 'Start the movie').click()
  await onCard(page, 'opening', { timeout: 15_000 })
}

/** Jumps to the last page, once the slides are known. */
export async function closeToLastPage(page) {
  await expect(page.locator('.progress')).toHaveAttribute('data-settled', 'true')
  await button(page, 'Close').click()
  await onCard(page, 'summary')
}
