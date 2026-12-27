import { ARRIVAL, button, expect, expectedCards, goNext, importZip, onCard, ready, startMovie, story, test } from './helpers.js'

test.beforeEach(async ({ page, isMobile }) => {
  if (isMobile) await page.setViewportSize({ width: 402, height: 700 })
})

const replay = (page) => page.getByRole('button', { name: 'Replay this slide' })
const shot = async (page, isMobile, name) => {
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${isMobile ? 'phone' : 'desktop'}-${name}.png` })
}
const progress = (page) => page.locator('.progress').getAttribute('aria-label')

/** Imports, starts, and walks to the card `id`, waiting until it has shown everything. */
async function open(page, id) {
  const cards = await expectedCards(await importZip(page))
  await startMovie(page)
  await expect(page.locator('.progress')).toHaveAttribute('data-settled', 'true')
  for (const card of cards.slice(1, cards.findIndex((card) => card.id === id) + 1)) {
    await goNext(page)
    await onCard(page, card.id)
  }
  // The tickets keep Next off until they are opened; Replay is there once the pack has arrived.
  if (id === 'tickets') await expect(replay(page)).toBeVisible()
  else await ready(page)
}

/** Holds the card element now on screen, to tell a replay from it: a new one takes its place. */
const mark = (page) => page.locator('.card').evaluate((card) => card.setAttribute('data-old', ''))
const replayed = async (page, id) => {
  await expect(page.locator('.card[data-old]')).toHaveCount(0)
  await onCard(page, id)
}

test('an ordinary slide plays again, and Next waits for it', async ({ page, isMobile }) => {
  await open(page, 'total')
  const box = await replay(page).boundingBox()
  const close = await button(page, 'Close').boundingBox()
  expect(box.width).toBeGreaterThanOrEqual(44)
  expect(box.height).toBeGreaterThanOrEqual(44)
  expect(box.y).toBe(close.y)
  expect(box.x).toBeGreaterThan(page.viewportSize().width / 2)
  await shot(page, isMobile, 'total')
  const before = await progress(page)
  await mark(page)
  await replay(page).click()
  await replayed(page, 'total')
  await expect(page.locator('.card[data-back]')).toHaveCount(0)
  await expect(replay(page)).toHaveCount(0)
  await expect(page.locator('.story-bottom [aria-disabled]')).toHaveCount(1)
  await ready(page)
  await expect(replay(page)).toBeVisible()
  expect(await progress(page)).toBe(before)
})

test('pressing it twice quickly does not go on', async ({ page }) => {
  await open(page, 'total')
  const box = await replay(page).boundingBox()
  await mark(page)
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2]
  await page.mouse.click(x, y)
  await page.mouse.click(x, y)
  await replayed(page, 'total')
  await ready(page)
  await page.mouse.click(x, y)
  await page.mouse.click(x, y)
  await page.waitForTimeout(800)
  await onCard(page, 'total')
})

test('from the keyboard, focus moves to Next', async ({ page }) => {
  await open(page, 'total')
  await replay(page).focus()
  await page.keyboard.press('Enter')
  await expect(button(page, 'Next')).toBeFocused()
  await ready(page)
  await expect(button(page, 'Next')).toBeFocused()
  await onCard(page, 'total')
})

test('a teased slide shows its line again', async ({ page, isMobile }) => {
  await open(page, 'rewatches')
  await mark(page)
  await replay(page).click()
  await expect(page.locator('.tease')).toBeVisible()
  await expect(replay(page)).toHaveCount(0)
  await ready(page)
  await expect(page.locator('.tease')).toHaveCount(0)
  await shot(page, isMobile, 'rewatches')
})

test('the tickets close again, with the same five, and Replay waits until all are open', async ({ page, isMobile }) => {
  await open(page, 'tickets')
  const five = () => page.locator('.ticket').evaluateAll((tickets) => tickets.map((ticket) => ticket.getAttribute('aria-label')))
  const next = page.locator('.story-bottom [aria-label^="Next"]')
  const tap = () => page.mouse.click(12, page.viewportSize().height / 2) // bare background
  /** One tap tears, and one more for each ticket. */
  const openAll = async () => {
    await tap()
    await expect(page.locator('.ticket')).toHaveCount(5)
    await expect(replay(page)).toHaveCount(0)
    await page.waitForTimeout(900) // the pack takes no tap while it tears
    for (let count = 1; count <= 5; count++) {
      await expect(next).toHaveAttribute('aria-disabled', 'true')
      await page.waitForTimeout(450)
      await tap()
      await expect(page.locator('.ticket[data-turned]')).toHaveCount(count)
      if (count < 5) await expect(replay(page)).toHaveCount(0)
    }
    await expect(replay(page)).toBeVisible({ timeout: 10_000 }) // once number 1 has settled
    await expect(next).not.toHaveAttribute('aria-disabled', 'true')
    return five()
  }
  // The progress bar doesn't open them.
  await page.locator('.progress').click()
  await page.waitForTimeout(300)
  await expect(page.locator('.ticket')).toHaveCount(0)
  const first = await openAll()
  await shot(page, isMobile, 'tickets-open')
  await replay(page).click()
  await expect(page.locator('.tease')).toBeVisible()
  await expect(page.locator('.tease')).toHaveCount(0, ARRIVAL)
  await expect(replay(page)).toBeVisible()
  await expect(next).toHaveAttribute('aria-disabled', 'true') // off again
  await expect(page.locator('.ticket')).toHaveCount(0) // the tap on Replay opened nothing
  await onCard(page, 'tickets')
  await shot(page, isMobile, 'tickets-again')
  expect(await openAll()).toEqual(first)
})

test('a slide gone back to has it, and plays from the start', async ({ page }) => {
  await open(page, 'rewatches')
  await goNext(page)
  await ready(page)
  await button(page, 'Previous').click()
  await onCard(page, 'rewatches')
  await expect(page.locator('.card[data-back]')).toHaveCount(1)
  await replay(page).click()
  await expect(page.locator('.tease')).toBeVisible()
  await expect(page.locator('.card[data-back]')).toHaveCount(0)
})

test('not on the guess slide or the last page', async ({ page }) => {
  const cards = await expectedCards(await importZip(page))
  await startMovie(page)
  await expect(page.locator('.progress')).toHaveAttribute('data-settled', 'true')
  for (const card of cards.slice(1, cards.findIndex((card) => card.id === 'guess') + 1)) {
    await goNext(page)
    await onCard(page, card.id)
  }
  await ready(page)
  await expect(replay(page)).toHaveCount(0)
  await button(page, 'Close').click()
  await onCard(page, 'summary')
  await expect(replay(page)).toHaveCount(0)
})

test('not with reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await importZip(page)
  await button(page, 'Start the movie').click()
  await onCard(page, 'opening')
  await goNext(page)
  await onCard(page, 'total')
  await expect(story(page)).toHaveAttribute('data-card', 'total')
  await expect(replay(page)).toHaveCount(0)
})
