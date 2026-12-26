import { button, expect, expectedCards, importZip, onCard, startMovie, test } from './helpers.js'

async function toCinema(page) {
  const cards = (await expectedCards(await importZip(page))).map(({ id }) => id)
  expect(cards.indexOf('cinema')).toBe(cards.indexOf('type') - 1)
  await expect.poll(() => page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('letterboxd-wrapped-films'))?.films ?? {}).length)).toBeGreaterThanOrEqual(15) // every film of the year
  await startMovie(page)
  for (const id of cards.slice(1, cards.indexOf('cinema') + 1)) {
    await button(page, 'Next').click()
    await onCard(page, id)
  }
}

/** Every part is inside the picture, clear of the bottom buttons and of one another. */
async function fits(page) {
  const { width, height } = page.viewportSize()
  const bottom = (await button(page, 'Next').boundingBox()).y
  const boxes = []
  for (const part of ['.cinema-kicker', '.cinema-name', '.cinema-scene', '.cinema-why', '.cinema-joke']) {
    const box = await page.locator(part).boundingBox()
    expect(box.y, part).toBeGreaterThanOrEqual(0)
    expect(box.y + box.height, part).toBeLessThanOrEqual(Math.min(bottom + 1, height))
    expect(box.x, part).toBeGreaterThanOrEqual(0)
    expect(box.x + box.width, part).toBeLessThanOrEqual(width)
    for (const other of boxes) {
      const apart = box.x >= other.x + other.width - 1 || other.x >= box.x + box.width - 1 || box.y >= other.y + other.height - 1 || other.y >= box.y + box.height - 1
      expect(apart, `${part} overlaps`).toBe(true)
    }
    boxes.push(box)
  }
  const scene = boxes[2]
  expect(scene.height).toBeGreaterThan(120)
}

test('the cinema comes before the persona, and everything fits', async ({ page }) => {
  await toCinema(page)
  const card = page.locator('.card-cinema')
  await expect(card).toContainText('Your year belongs in')
  await expect(card.getByRole('heading')).not.toBeEmpty()
  await expect(card.locator('.cinema-scene')).toHaveAttribute('aria-hidden', 'true')
  await page.waitForTimeout(2800) // the last line is in by then
  await fits(page)
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${test.info().project.name}.png` })
  await page.setViewportSize({ width: 844, height: 390 })
  await expect(() => fits(page)).toPass() // the layout takes a few frames to follow
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${test.info().project.name}-side.png` })
  await button(page, 'Next').click()
  await onCard(page, 'type')
  await button(page, 'Previous').click()
  await onCard(page, 'cinema')
})

test('its photo is fetched before the slide, and no other', async ({ page }) => {
  const photos = []
  page.on('request', (request) => /\/assets\/.*\.webp$/.test(request.url()) && photos.push(request.url()))
  await toCinema(page)
  const photo = page.locator('img.cinema-scene')
  await expect.poll(() => photo.evaluate((image) => image.complete && image.naturalWidth)).toBe(1200)
  expect(new Set(photos).size).toBe(1)
})

test('without its photo, the slide shows its words and no gap', async ({ page }) => {
  await page.route('**/assets/*.webp', (route) => route.fulfill({ status: 404 }))
  await toCinema(page)
  await expect(page.locator('.cinema[data-no-photo]')).toBeVisible()
  await expect(page.locator('.cinema-scene')).toHaveCount(0)
  await page.waitForTimeout(2800)
  const why = await page.locator('.cinema-why').boundingBox()
  const name = await page.locator('.cinema-name').boundingBox()
  expect(why.y - (name.y + name.height)).toBeLessThan(60)
})

test.describe('with reduced motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } })
  test('the card is complete at once', async ({ page }) => {
    await toCinema(page)
    await expect(page.locator('.cinema-scene')).toHaveCSS('animation-name', 'none')
    await expect(page.locator('.cinema-joke')).toHaveCSS('opacity', '1')
  })
})
