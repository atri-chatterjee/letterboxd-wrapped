import { SHOW } from './diaries.js'
import { button, expect, expectedCards, importZip, onCard, startMovie, test } from './helpers.js'

/** Goes through the slides with Next, running `check` on each once it is up. */
async function everySlide(page, cards, check) {
  await startMovie(page)
  await button(page, 'Pause').click()
  for (const [i, { id }] of cards.entries()) {
    await onCard(page, id)
    await expect(page.locator(`.card-${id}`)).toHaveCSS('opacity', '1')
    await check(page.locator(`.card-${id}`), id)
    if (i === cards.length - 1) return
    await button(page, 'Next').click()
    if (i === 0) await expect(page.locator('.progress')).toHaveAttribute('data-settled', 'true')
  }
}

/** Waits until no poster on the slide is missing, still loading or broken. */
const noBlankPosters = (card, id) =>
  expect.poll(() => card.evaluate((root) => [
    ...[...root.querySelectorAll('.poster')].filter((tile) => !tile.querySelector('img')).map((tile) => `no image: ${tile.textContent}`),
    ...[...root.querySelectorAll('img')].filter((img) => !img.complete || !img.naturalWidth).map((img) => `not loaded: ${img.src}`),
  ]), { message: `blank posters on ${id}` }).toEqual([])

test('no slide has a blank poster or names a TV series', async ({ page }) => {
  const cards = await expectedCards(await importZip(page))
  await everySlide(page, cards, async (card, id) => {
    await noBlankPosters(card, id)
    const words = await card.evaluate((root) => root.textContent + [...root.querySelectorAll('img')].map((img) => img.alt).join(' '))
    expect(words, `the TV series on ${id}`).not.toContain(SHOW)
  })
})

for (const lookup of ['error', 'offline']) {
  test.describe(`when the poster lookup is ${lookup === 'error' ? 'answering errors' : 'unreachable'}`, () => {
    test.use({ lookup })

    test('every slide still shows, down to the picture', async ({ page }) => {
      const cards = await expectedCards(await importZip(page), { lookup })
      expect(cards.map((card) => card.id)).not.toContain('genres')
      await everySlide(page, cards, async (card, id) => {
        await expect(card, `${id} is empty`).not.toBeEmpty()
        await expect.poll(() => card.evaluate((root) => [...root.querySelectorAll('img')].filter((img) => img.complete && !img.naturalWidth).length)).toBe(0)
      })
      await expect(button(page, 'Share')).toBeEnabled({ timeout: 20_000 })
    })
  })
}
