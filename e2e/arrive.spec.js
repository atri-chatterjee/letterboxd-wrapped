import { button, expect, expectedCards, importZip, onCard, startMovie, test } from './helpers.js'

// The slides that open with the shared rule, by one part of each that is there for every made-up year.
const SHARED = ['total', 'month-day', 'ratings', 'top-films', 'year-reviews', 'oldest', 'first-last']

/** When each running or waiting animation of the card ends, in seconds, by name. */
const ends = (page) => page.evaluate(() => document.querySelector('.card').getAnimations({ subtree: true })
  .filter((one) => /^(arrive|rise)/.test(one.animationName))
  .map((one) => [one.animationName, one.effect.getComputedTiming().endTime / 1000]))

test('slides open picture, headline, small text, and are finished when gone back to', async ({ page }) => {
  const cards = await expectedCards(await importZip(page))
  await startMovie(page)
  const seen = []
  for (const { id } of cards.slice(1, -1)) { // the last page has no way back
    await button(page, 'Next').click()
    await onCard(page, id)
    if (!SHARED.includes(id)) continue
    seen.push(id)
    await expect.poll(async () => (await ends(page)).length, { message: `${id} animates` }).toBeGreaterThan(0)
    const longest = Math.max(...(await ends(page)).map(([, end]) => end))
    // The day follows the month, so that slide takes half a second more.
    expect(longest, id).toBeLessThanOrEqual(id === 'month-day' ? 1.85 : 1.35)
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
  expect(await ends(page)).toEqual([])
})

test('with reduced motion nothing arrives, it is just there', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await importZip(page)
  await startMovie(page)
  await button(page, 'Next').click()
  await onCard(page, 'total')
  expect(await ends(page)).toEqual([])
})
