import { closeToLastPage, expect, expectedCards, importZip, onCard, startMovie, test } from './helpers.js'

test('plays every slide by itself, in order and on time, to the last page', async ({ page }) => {
  test.setTimeout(240_000)
  await page.addInitScript(() => {
    window.slides = []
    new MutationObserver(() => {
      const id = document.querySelector('.story')?.dataset.card
      if (id && id !== window.slides.at(-1)?.id) window.slides.push({ id, at: performance.now() })
    }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-card'] })
  })
  const cards = await expectedCards(await importZip(page))
  await startMovie(page)
  const total = cards.reduce((sum, card) => sum + (card.seconds ?? 0), 0)
  await onCard(page, 'summary', { timeout: (total + 30) * 1000 })

  const slides = await page.evaluate(() => window.slides)
  expect(slides.map((slide) => slide.id)).toEqual(cards.map((card) => card.id))
  for (const [i, { id, seconds }] of cards.slice(0, -1).entries()) {
    const shown = (slides[i + 1].at - slides[i].at) / 1000
    expect.soft(shown, `${id} should stay about ${seconds.toFixed(1)} s`).toBeGreaterThan(seconds - 0.3)
    expect.soft(shown, `${id} should stay about ${seconds.toFixed(1)} s`).toBeLessThan(seconds + 2)
  }
})

test('X goes to the last page', async ({ page }) => {
  await importZip(page)
  await startMovie(page)
  await closeToLastPage(page)
})
