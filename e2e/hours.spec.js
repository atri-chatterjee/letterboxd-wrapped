import { button, expect, importZip, onCard, startMovie, story, test } from './helpers.js'

const LONGEST = 'The Ninth Ferry'
// The sample year's entries once the show is out.
const ENTRIES = 15

// Films watched once each.
const ONCE = ['Paper Lanterns', 'Salt and Static', 'A Quiet Meridian', 'Marigold Run', 'Ashfall Motel', 'Blue Hour Diner']

/** Every film runs 100 minutes and LONGEST 192. The first `unknown` of ONCE have no running time. */
async function fakeDetails(page, { unknown = 0 } = {}) {
  const ids = new Map()
  const sent = []
  await page.route('**/api/posters', (route) => {
    const items = route.request().postDataJSON()
    sent.push(...items)
    return route.fulfill({
      json: items.map((item) => {
        if (item.title === undefined) {
          const title = [...ids].find(([, id]) => id === item.id)[0]
          const without = ONCE.slice(0, unknown).includes(title)
          return { directors: [], runtime: without ? null : title === LONGEST ? 192 : 100, cast: [], countries: ['US'] }
        }
        if (!ids.has(item.title)) ids.set(item.title, ids.size + 1)
        return {
          poster: `https://image.tmdb.org/t/p/w342/${ids.get(item.title)}.png`, genres: ['Drama'], language: 'en',
          average: 7, votes: 500, released: item.year, id: ids.get(item.title), ...(item.title === 'The Long Hallway' && { isShow: true }),
        }
      }),
    })
  })
  return sent
}

/** Goes to the hours slide, or to the persona, which follows its place. */
async function toHours(page) {
  await startMovie(page)
  await expect(page.locator('.progress')).toHaveAttribute('data-settled', 'true')
  for (let i = 0; i < 20; i++) {
    const at = await story(page).getAttribute('data-card')
    if (at === 'hours' || at === 'type') return at
    await button(page, 'Next').click()
    await expect(story(page)).not.toHaveAttribute('data-card', at)
  }
  throw new Error('No persona card')
}

const saved = (page) => page.evaluate(() => Object.values(JSON.parse(localStorage.getItem('letterboxd-wrapped-films'))?.films ?? {}).filter((row) => row[10]).length)

/** Everything on the slide is inside the picture: under the progress bar and above the buttons. */
async function expectInside(page) {
  const picture = await page.locator('.picture').boundingBox()
  for (const part of ['.hours-total', '.hours-longest']) {
    {
      const box = await page.locator(part).boundingBox()
      expect(box.y, part).toBeGreaterThanOrEqual(picture.y - 1)
      expect(box.y + box.height, part).toBeLessThanOrEqual(picture.y + picture.height + 1)
      expect(box.x, part).toBeGreaterThanOrEqual(0)
      expect(box.x + box.width, part).toBeLessThanOrEqual(page.viewportSize().width)
    }
  }
}

/** The black bars take a moment to move to their new height. */
async function resize(page, width, height) {
  await page.setViewportSize({ width, height })
  await page.waitForTimeout(1200)
}

test('the hours count up, then the longest film shows', async ({ page }, info) => {
  const sent = await fakeDetails(page)
  await importZip(page)
  await expect.poll(() => saved(page)).toBeGreaterThanOrEqual(13)
  expect(await toHours(page)).toBe('hours')
  const card = page.locator('.card-hours')
  // 14 films of 100 minutes and one of 192.
  await expect(card.getByRole('heading')).toContainText('26 hours watched')
  await expect(card.locator('.tally-now')).toHaveText('26')
  await expect(card.locator('.hours-unit')).toHaveText('hours watched')
  await expect(card.locator('.hours-title')).toHaveText(LONGEST)
  await expect(card.locator('.hours-length')).toHaveText('3 h 12 min')
  await expect(card.locator('.hours-longest img')).toBeVisible()
  await page.waitForTimeout(3000)
  await expectInside(page)
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${info.project.name}-hours.png` })
  await resize(page, 844, 390)
  await expectInside(page)
  // Asked once per film, by id alone.
  const asked = sent.filter((item) => item.title === undefined)
  expect(asked.every((item) => Object.keys(item).join() === 'id')).toBe(true)
  expect(new Set(asked.map((item) => item.id)).size).toBe(asked.length)
  await button(page, 'Previous').click()
  await expect(story(page)).not.toHaveAttribute('data-card', 'hours')
  await button(page, 'Next').click()
  await onCard(page, 'hours')
})

test('a total that misses a film says so', async ({ page }, info) => {
  await fakeDetails(page, { unknown: 1 })
  await importZip(page)
  await expect.poll(() => saved(page)).toBeGreaterThanOrEqual(13)
  expect(await toHours(page)).toBe('hours')
  await expect(page.locator('.hours-unit')).toHaveText('hours watched')
  await expect(page.locator('.hours .tally-now')).toHaveText('24+')
  await expect(page.locator('.card-hours').getByRole('heading')).toContainText('more than 24 hours watched')
  await page.waitForTimeout(3500)
  await expectInside(page)
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${info.project.name}-hours-partial.png` })
  for (const height of [390, 340]) {
    await resize(page, 844, height)
    await expectInside(page)
  }
})

test('no hours slide when more than one in ten has no running time', async ({ page }) => {
  await fakeDetails(page, { unknown: 6 })
  await importZip(page)
  await expect.poll(() => saved(page)).toBeGreaterThanOrEqual(8)
  expect(await toHours(page)).toBe('type')
})

test.describe('with reduced motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } })
  test('the slide is complete at once', async ({ page }) => {
    await fakeDetails(page)
    await importZip(page)
    await expect.poll(() => saved(page)).toBeGreaterThanOrEqual(13)
    await toHours(page)
    await expect(page.locator('.hours .tally-now')).toHaveText('26', { timeout: 200 })
    await expect(page.locator('.hours-longest')).toHaveCSS('animation-name', 'none')
    await expect(page.locator('.hours-longest')).toHaveCSS('opacity', '1')
  })
})
