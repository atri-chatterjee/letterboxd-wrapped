import { button, expect, expectedCards, importZip, onCard, startMovie, test } from './helpers.js'

/** Starts the movie and goes on with Next to the slide before the reviews, leaving it running. */
async function upToReviews(page, options) {
  const cards = await expectedCards(await importZip(page, options))
  const at = cards.findIndex((card) => card.id === 'year-reviews')
  expect(at, 'the diary should get the reviews slide').toBeGreaterThan(0)
  await startMovie(page)
  for (const { id } of cards.slice(1, at)) {
    await button(page, 'Next').click()
    await onCard(page, id)
    await expect(page.locator('.progress')).toHaveAttribute('data-settled', 'true')
  }
}

/** Notes, frame by frame, when each review's poster and each of its words can first be seen. */
const watchReviews = (page) => page.evaluate(() => {
  const seen = (element) => {
    for (let node = element; node; node = node.parentElement) {
      const style = getComputedStyle(node)
      if (style.visibility === 'hidden' || Number(style.opacity) < 0.05) return false
    }
    return true
  }
  window.reviews = []
  const look = (now) => {
    document.querySelectorAll('.card-year-reviews .year-reviews-entry').forEach((entry, i) => {
      const review = (window.reviews[i] ??= { poster: null, words: [] })
      const poster = entry.querySelector('.poster img')
      if (poster && seen(poster)) review.poster ??= now
      entry.querySelectorAll('.year-reviews-word').forEach((word, k) => {
        review.words[k] ??= null
        if (seen(word)) review.words[k] ??= now
      })
    })
    requestAnimationFrame(look)
  }
  requestAnimationFrame(look)
})
const allShown = () => window.reviews.length === 2 && window.reviews.every((review) => review.words.every(Boolean))

test('two reviews: both posters together, then the shortest and the longest, word by word', async ({ page, isMobile }) => {
  await upToReviews(page)
  await watchReviews(page)
  await button(page, 'Next').click()
  await onCard(page, 'year-reviews')
  // Before the slide moves on by itself.
  await page.waitForFunction(allShown, null, { timeout: 5800 })

  const [shortest, longest] = await page.evaluate(() => window.reviews)
  expect(Math.abs(shortest.poster - longest.poster), 'ms between the two posters').toBeLessThan(100)
  for (const { words } of [shortest, longest]) {
    expect(words, 'one word after another').toEqual([...words].sort((a, b) => a - b))
    expect(words.at(-1) - words[0], 'ms from the first word to the last').toBeGreaterThan(200)
  }
  expect(longest.words[0], 'the longest starts after the shortest has').toBeGreaterThan(shortest.words.at(-1))

  const entries = page.locator('.card-year-reviews .year-reviews-entry')
  await expect(entries.locator('h3')).toHaveText(['Copper Harbor', 'Marigold Run'])
  await expect(entries.nth(0)).toContainText('Shortest, 3 words')
  await expect(entries.nth(1)).toContainText(/Longest, \d+ words/)
  const [first, second] = [await entries.nth(0).boundingBox(), await entries.nth(1).boundingBox()]
  if (isMobile) expect(first.y + first.height, 'stacked, shortest on top').toBeLessThanOrEqual(second.y)
  else expect(first.x + first.width, 'side by side, shortest on the left').toBeLessThanOrEqual(second.x)
})

for (const { reviews, what, title, quoted } of [
  { reviews: 'one', what: 'one review is shown alone, with its quote', title: 'Marigold Run', quoted: true },
  { reviews: 'oneOfTopFilm', what: 'one review the top films slide quoted is not quoted again', title: 'Copper Harbor', quoted: false },
]) {
  test(what, async ({ page }) => {
    await upToReviews(page, { reviews })
    await button(page, 'Next').click()
    await onCard(page, 'year-reviews')
    const card = page.locator('.card-year-reviews')
    await expect(card.locator('.year-reviews-single h3')).toHaveText(title)
    await expect(card.locator('.year-reviews-single .poster img')).toBeVisible()
    await expect(card.locator('.year-reviews-entry')).toHaveCount(0)
    await expect(card).not.toContainText(/Shortest|Longest/)
    await expect(card.locator('blockquote')).toHaveCount(quoted ? 1 : 0)
  })
}

test('with no reviews there is no reviews slide', async ({ page }) => {
  const cards = await expectedCards(await importZip(page, { reviews: 'none' }))
  expect(cards.map((card) => card.id)).not.toContain('year-reviews')
  await startMovie(page)
  for (const { id } of cards.slice(1)) {
    await button(page, 'Next').click()
    await onCard(page, id)
    await expect(page.locator('.progress')).toHaveAttribute('data-settled', 'true')
  }
})
