import { button, expect, expectedCards, importZip, onCard, startMovie, test } from './helpers.js'

// The slides that open with the shared rule, by one part of each that is there for every made-up year.
const SHARED = ['total', 'month-day', 'ratings', 'top-films', 'year-reviews', 'oldest', 'first-last']

/** When each of the card's arrivals is set to end, in seconds, read from its styles, so a slow computer can't miss one. */
const ends = (page) => page.locator('.card').evaluate((card) => [...card.querySelectorAll('*')].flatMap((part) => {
  const { animationName, animationDelay, animationDuration } = getComputedStyle(part)
  return /^(arrive|rise)/.test(animationName) ? [[animationName, parseFloat(animationDelay) + parseFloat(animationDuration)]] : []
}))

test('slides open picture, headline, small text, and are finished when gone back to', async ({ page }) => {
  const cards = await expectedCards(await importZip(page))
  await startMovie(page)
  const seen = []
  for (const { id } of cards.slice(1, -1)) { // the last page has no way back
    await button(page, 'Next').click()
    await onCard(page, id)
    // The slide before may still be fading out.
    await expect(page.locator(`.card-${id}`)).toHaveCount(1)
    if (!SHARED.includes(id)) continue
    seen.push(id)
    const found = await ends(page)
    expect(found.length, `${id} animates`).toBeGreaterThan(0)
    const longest = Math.max(...found.map(([, end]) => end))
    // Two slides have a second part that follows the first, so they take half a second more.
    expect(longest, id).toBeLessThanOrEqual(['month-day', 'ratings'].includes(id) ? 1.85 : 1.35)
  }
  expect(seen.length).toBeGreaterThan(4)
  // Back onto one of them: nothing moves.
  const to = cards.findLastIndex((card, at) => at <= cards.length - 3 && SHARED.includes(card.id))
  for (let at = cards.length - 3; at >= to; at -= 1) {
    await button(page, 'Previous').click()
    await onCard(page, cards[at].id)
    // The slide before is still fading out for a moment.
    await expect(page.locator(`.card-${cards[at].id}`)).toHaveCount(1)
  }
  // Gone back to, each arrival is set to have ended long ago.
  expect((await ends(page)).filter(([, end]) => end > 0)).toEqual([])
})

test('with reduced motion nothing arrives, it is just there', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await importZip(page)
  await startMovie(page)
  await button(page, 'Next').click()
  await onCard(page, 'total')
  expect(await ends(page)).toEqual([])
})
