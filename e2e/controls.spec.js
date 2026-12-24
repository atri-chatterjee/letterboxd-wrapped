import { button, expect, expectedCards, importZip, onCard, startMovie, story, test } from './helpers.js'

test('Pause holds the slide and Play moves on', async ({ page }) => {
  const [first, second] = await expectedCards(await importZip(page))
  await startMovie(page)
  await button(page, 'Pause').click()
  await expect(story(page)).toHaveAttribute('data-running', 'false')
  await page.waitForTimeout((first.seconds + 1) * 1000)
  await onCard(page, first.id)
  await button(page, 'Play').click()
  await onCard(page, second.id, { timeout: (first.seconds + 3) * 1000 })
})

test('Next and Previous move one slide', async ({ page }) => {
  const [first, second, third] = await expectedCards(await importZip(page))
  await startMovie(page)
  await button(page, 'Pause').click()
  // Disabled it is also hidden, so it can't be found by its role.
  await expect(page.locator('button[aria-label="Previous"]')).toBeDisabled()
  await button(page, 'Next').click()
  await onCard(page, second.id)
  await expect(page.locator('.progress')).toHaveAttribute('data-settled', 'true')
  await button(page, 'Next').click()
  await onCard(page, third.id)
  await button(page, 'Previous').click()
  await onCard(page, second.id)
})
