import { existsSync, readFileSync } from 'node:fs'
import { extname, join } from 'node:path'
import { makeZip } from './diaries.js'
import { button, closeToLastPage, expect, onCard, startMovie, test } from './helpers.js'

// Vercel's build (see playwright.config.js), served from disk at a made-up address: the counter stays off on localhost.
const BUILT = join(import.meta.dirname, '.dist-counted')
const SITE = 'http://app.test'
const SCRIPT = '/_vercel/insights/script.js'
const TYPES = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' }

// Stands in for Vercel's script, in the order that one works: first what was queued, then the visit. A path
// given to it stays for every view after it.
const STAND_IN = `(() => {
  let beforeSend = (event) => event, path = null
  const view = () => {
    const url = new URL(location.href)
    if (path) { url.pathname = path; url.search = '' }
    record(beforeSend({ type: 'pageview', url: url.href }).url)
  }
  const queued = window.vaq || []
  window.va = (name, value) => {
    if (name === 'beforeSend') beforeSend = value
    if (name === 'pageview') { path = value.path; view() }
  }
  queued.forEach(([name, value]) => window.va(name, value))
  view()
})()`

/** Opens the counting build with a diary of two years. `script` answers the request for Vercel's script. */
async function open(page, script = (route) => route.fulfill({ contentType: 'text/javascript', body: STAND_IN }), { importing = true } = {}) {
  const sent = []
  await page.exposeFunction('record', (url) => sent.push(url))
  await page.route(`${SITE}/**`, (route) => {
    const { pathname } = new URL(route.request().url())
    if (pathname === SCRIPT) return script(route)
    if (pathname === '/api/posters') return route.fallback() // answered as for every test
    const file = join(BUILT, pathname === '/' ? 'index.html' : pathname)
    if (!existsSync(file)) return route.fulfill({ status: 404, body: '' })
    return route.fulfill({ contentType: TYPES[extname(file)], body: readFileSync(file) })
  })
  await page.goto(`${SITE}/?name=made-up#diary`, { waitUntil: 'domcontentloaded' }) // a script that never comes holds up `load`
  if (!importing) return sent
  await page.locator('input[type=file]').setInputFiles(await makeZip())
  await expect(button(page, 'Start the movie')).toBeVisible()
  return sent
}

const VISIT = `${SITE}/`
const MOVIE = `${SITE}/movie`

test('the visit and one started movie per page load are sent, and no replay or other year', async ({ page }) => {
  const sent = await open(page)
  await expect.poll(() => sent).toEqual([VISIT])
  const address = page.url()
  await startMovie(page)
  await expect.poll(() => sent).toEqual([VISIT, MOVIE])
  expect(page.url()).toBe(address)
  await closeToLastPage(page)
  await button(page, 'Play again').click()
  await onCard(page, 'opening', { timeout: 15_000 })
  await closeToLastPage(page)
  await page.getByRole('combobox', { name: 'Select a different year' }).selectOption('2024')
  await onCard(page, 'opening', { timeout: 15_000 })
  await page.waitForTimeout(500)
  expect(sent).toEqual([VISIT, MOVIE])

  await page.reload() // a new page load counts again
  await expect.poll(() => sent).toEqual([VISIT, MOVIE, `${SITE}/`])
  await startMovie(page)
  await expect.poll(() => sent).toEqual([VISIT, MOVIE, VISIT, MOVIE])
})

test('a movie started while the counter is still on its way is counted once it arrives', async ({ page }) => {
  let arrive
  const held = new Promise((resolve) => (arrive = resolve))
  const sent = await open(page, async (route) => {
    await held
    await route.fulfill({ contentType: 'text/javascript', body: STAND_IN })
  })
  await startMovie(page)
  expect(sent).toEqual([])
  arrive()
  await expect.poll(() => sent).toEqual([VISIT, MOVIE])
})

test('the example is counted as its own page, once, and never as a movie', async ({ page }) => {
  const sent = await open(page, undefined, { importing: false })
  await expect.poll(() => sent).toEqual([VISIT])
  for (let time = 0; time < 2; time += 1) {
    await button(page, 'See an example').click()
    await onCard(page, 'opening', { timeout: 15_000 })
    await closeToLastPage(page)
    await button(page, 'Make yours').click()
  }
  await expect.poll(() => sent).toEqual([VISIT, `${SITE}/demo`])
  await page.locator('input[type=file]').setInputFiles(await makeZip())
  await startMovie(page)
  await expect.poll(() => sent).toEqual([VISIT, `${SITE}/demo`, MOVIE])
})

for (const [name, script] of [
  ['blocked', (route) => route.abort()],
  ['missing', (route) => route.fulfill({ status: 404, body: '' })],
  ['never arrives', () => {}],
]) {
  test(`the movie starts when the counter is ${name}`, async ({ page }) => {
    const sent = await open(page, script)
    await startMovie(page)
    await expect(button(page, 'Next')).toBeVisible()
    expect(sent).toEqual([])
  })
}
