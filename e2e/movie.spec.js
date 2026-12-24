import { button, closeToLastPage, expect, expectedCards, importZip, onCard, startMovie, test } from './helpers.js'

test('goes through every slide in order with Next, to the last page', async ({ page }) => {
  const cards = await expectedCards(await importZip(page))
  await startMovie(page)
  for (const [i, { id }] of cards.entries()) {
    await onCard(page, id)
    if (i === cards.length - 1) return
    await button(page, 'Next').click()
    await expect(page.locator('.progress')).toHaveAttribute('data-settled', 'true')
  }
})

test('X goes to the last page', async ({ page }) => {
  await importZip(page)
  await startMovie(page)
  await closeToLastPage(page)
})
