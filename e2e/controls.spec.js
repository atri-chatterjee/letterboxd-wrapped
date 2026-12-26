import { button, expect, expectedCards, importZip, onCard, ready, startMovie, story, test } from './helpers.js'

const LONGER_THAN_IT_USED_TO_STAY = 9000

/** The progress bar shows how far the story is: every segment up to the card is filled, the rest empty. */
async function atSegment(page, index) {
  await expect(page.locator('.fill[data-full="true"]')).toHaveCount(index + 1)
  await expect(page.locator('.segment').nth(index).locator('.fill')).toHaveAttribute('data-current', 'true')
}

test('a slide stays until the viewer goes on', async ({ page }) => {
  const [first, second] = await expectedCards(await importZip(page))
  await startMovie(page)
  await page.waitForTimeout(LONGER_THAN_IT_USED_TO_STAY)
  await onCard(page, first.id)
  await atSegment(page, 0)
  await expect(page.getByRole('button', { name: /^(Play|Pause)$/ })).toHaveCount(0)
  await button(page, 'Next').click()
  await onCard(page, second.id)
  await atSegment(page, 1)
})

test('Next and Previous move one slide', async ({ page }) => {
  const [first, second, third] = await expectedCards(await importZip(page))
  await startMovie(page)
  // Disabled and hidden on a computer, not there at all on a phone.
  await expect(button(page, 'Previous')).toHaveCount(0)
  await expect(button(page, 'Next')).toHaveCSS('background-color', 'rgb(0, 172, 28)')
  await button(page, 'Next').click()
  await onCard(page, second.id)
  await expect(page.locator('.progress')).toHaveAttribute('data-settled', 'true')
  await button(page, 'Next').click()
  await onCard(page, third.id)
  await button(page, 'Previous').click()
  await onCard(page, second.id)
  await button(page, 'Previous').click()
  await onCard(page, first.id)
})

test('a click goes on, and on the left third goes back', async ({ page, isMobile }) => {
  test.skip(isMobile, 'phones swipe: see swipe.spec.js')
  const [first, second] = await expectedCards(await importZip(page))
  await startMovie(page)
  const { width, height } = page.viewportSize()
  const tap = (x) => page.mouse.click(x, height / 2)
  await ready(page)
  await tap(width - 20)
  await onCard(page, second.id)
  await tap(20)
  await onCard(page, first.id)
})

test('the arrow keys and space move, and Escape goes to the last page', async ({ page }) => {
  const [first, second, third] = await expectedCards(await importZip(page))
  await startMovie(page)
  await ready(page)
  await page.keyboard.press('ArrowRight')
  await onCard(page, second.id)
  await expect(page.locator('.progress')).toHaveAttribute('data-settled', 'true')
  await ready(page)
  await page.keyboard.press('Space')
  await onCard(page, third.id)
  await page.keyboard.press('ArrowLeft')
  await onCard(page, second.id)
  await page.keyboard.press('ArrowLeft')
  await onCard(page, first.id)
  await page.keyboard.press('Escape')
  await onCard(page, 'summary')
  await expect(story(page)).toBeAttached()
})

test('the credits roll once and stay on their last line', async ({ page }) => {
  const cards = await expectedCards(await importZip(page))
  await startMovie(page)
  const at = cards.findIndex(({ id }) => id === 'credits')
  for (const { id } of cards.slice(1, at + 1)) {
    await button(page, 'Next').click()
    await onCard(page, id)
    await expect(page.locator('.progress')).toHaveAttribute('data-settled', 'true')
  }
  const roll = page.locator('.credits')
  await roll.evaluate((list) => Promise.all(list.getAnimations().map((animation) => animation.finished)))
  await page.waitForTimeout(3000)
  await onCard(page, 'credits')
  await expect(page.locator('.credits-end')).toBeInViewport({ ratio: 1 })
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${test.info().project.name}-credits-end.png` })
  await button(page, 'Next').click()
  await onCard(page, 'summary')
})

test('a finished reveal leaves no filter behind to soften the text', async ({ page }) => {
  const cards = await expectedCards(await importZip(page))
  await startMovie(page)
  for (const { id } of cards.slice(1, cards.findIndex(({ id }) => id === 'top-films') + 1)) {
    await button(page, 'Next').click()
    await onCard(page, id)
    await expect(page.locator('.progress')).toHaveAttribute('data-settled', 'true')
  }
  const first = page.locator('.top-film').first()
  await expect(first).toHaveCSS('filter', 'none')
  await expect(first).toHaveCSS('opacity', '1')
})
