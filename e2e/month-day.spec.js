import { button, expect, expectedCards, importZip, onCard, startMovie, test } from './helpers.js'

test('one slide tells the month and the day, then the streak has its own', async ({ page }) => {
  const cards = await expectedCards(await importZip(page))
  const ids = cards.map(({ id }) => id)
  const at = ids.indexOf('month-day')
  await startMovie(page)
  for (const id of ids.slice(1, at + 1)) {
    await button(page, 'Next').click()
    await onCard(page, id)
  }
  const halves = page.locator('.month-day > section')
  await expect(halves).toHaveCount(2) // the slide before may still be fading out
  await expect(halves.locator('h2')).toHaveCount((await halves.count()))
  await expect(halves.first()).toContainText('busiest month')
  await expect(page.locator('.month-day .month')).toHaveCount(12)
  await expect(halves.last()).toContainText('favorite day')
  await expect(halves.last().locator('.favorite-days img, .seating').first()).toBeVisible()
  // Nothing is cut off or under the arrows.
  const next = await button(page, 'Next').boundingBox()
  for (const text of await page.locator('.month-day .subtitle, .month-day h2').all()) {
    const box = await text.boundingBox()
    expect(box.y + box.height).toBeLessThanOrEqual(next.y)
  }
  if (ids[at + 1] === 'streak') {
    await button(page, 'Next').click()
    await onCard(page, 'streak')
  }
})
