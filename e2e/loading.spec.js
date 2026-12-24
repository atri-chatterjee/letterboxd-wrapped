import { makeZip } from './diaries.js'
import { button, expect, importZip, onCard, story, test } from './helpers.js'

const MOVIE_CODE = '**/assets/StoryPlayer-*.js'
const savedDiary = (page) => page.evaluate(() => localStorage.getItem('letterboxd-wrapped-diary'))

/** Counts the page's loads, and breaks the movie's code while `broken` says so. */
async function breakMovie(page, broken) {
  const loads = { count: 0 }
  page.on('request', (request) => request.isNavigationRequest() && (loads.count += 1))
  await page.route(MOVIE_CODE, (route) => (broken(loads.count) ? route.abort() : route.fallback()))
  return loads
}

test('a click before the code arrives starts the movie as soon as it does', async ({ page }) => {
  let release
  const held = new Promise((resolve) => (release = resolve))
  await page.route(MOVIE_CODE, async (route) => {
    await held
    await route.fallback()
  })
  // Not waiting for the load event, which WebKit holds back for the code too.
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await page.locator('input[type=file]').setInputFiles(await makeZip())
  await button(page, 'Start the movie').click()
  await expect(page.getByRole('status')).toHaveText('Loading the movie.')
  await expect(button(page, 'Start the movie')).toBeVisible() // no blank screen
  await expect(page.locator('.frame')).toHaveAttribute('data-mask', 'open')
  await expect(story(page)).toHaveCount(0)
  release()
  await expect(page.locator('.countdown')).toBeVisible()
  await onCard(page, 'opening', { timeout: 15_000 })
})

test('only a saved diary asks for the code along with the first page', async ({ page }) => {
  const asked = page.locator('head link[rel=modulepreload][href*="StoryPlayer"]')
  const app = '**/assets/index-*.js'
  const holdApp = () => page.route(app, () => {}) // the app itself never arrives, so only the page asks
  const openBare = async () => {
    await page.goto('/', { waitUntil: 'commit' })
    await page.locator('#root').waitFor({ state: 'attached' })
  }
  await holdApp()
  await openBare()
  await expect(asked).toHaveCount(0)
  await page.unroute(app)
  await importZip(page)
  await holdApp()
  await openBare()
  await expect(asked).toHaveCount(1)
})

test('code that fails to load reloads the page and then starts the movie', async ({ page }) => {
  const loads = await breakMovie(page, (count) => count < 2) // as after a new version: only a reload helps
  await importZip(page)
  const diary = await savedDiary(page)
  await button(page, 'Start the movie').click()
  await onCard(page, 'opening', { timeout: 15_000 })
  expect(loads.count).toBe(2)
  expect(await savedDiary(page)).toBe(diary)
})

test('code that never loads reloads only once, and keeps the diary', async ({ page }) => {
  const loads = await breakMovie(page, () => true)
  await importZip(page)
  const diary = await savedDiary(page)
  await button(page, 'Start the movie').click()
  await expect(page.getByRole('status')).toContainText("couldn't be loaded")
  await button(page, 'Start the movie').click()
  await expect(page.getByRole('status')).toContainText("couldn't be loaded")
  await page.waitForTimeout(1500)
  expect(loads.count).toBe(2)
  expect(await savedDiary(page)).toBe(diary)
})

test('offline, the page is not reloaded', async ({ page, context }) => {
  const loads = await breakMovie(page, () => true)
  await importZip(page)
  await context.setOffline(true)
  await button(page, 'Start the movie').click()
  await expect(page.getByRole('status')).toContainText("couldn't be loaded")
  expect(loads.count).toBe(1)
  await context.setOffline(false)
})
