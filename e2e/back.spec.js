import { ARRIVAL, button, expect, expectedCards, goNext, importZip, onCard, openTickets, ready, startMovie, story, test } from './helpers.js'

/** The card's CSS animations and fades that have not reached their end, leaving out the loops that never do. */
const moving = (page) => page.evaluate(() => document.querySelector('.card').getAnimations({ subtree: true })
  .filter((one) => one.animationName ?? one.transitionProperty) // not the card itself fading in
  .filter((one) => {
    const { endTime, iterations } = one.effect.getComputedTiming()
    return iterations !== Infinity && (one.currentTime ?? 0) < endTime
  })
  .map((one) => `${one.animationName ?? one.transitionProperty} on ${one.effect.target.className}`))

test('every slide gone back to is simply there, finished', async ({ page, isMobile }) => {
  test.setTimeout(120_000)
  const cards = await expectedCards(await importZip(page))
  await startMovie(page)
  let answer
  for (const { id } of cards.slice(1)) {
    await openTickets(page)
    await ready(page)
    if (id === 'summary') await page.keyboard.press('ArrowRight')
    else await goNext(page)
    await onCard(page, id)
    if (id === 'guess') {
      await page.locator('.guess-choices button').first().click()
      answer = await page.locator('.guess-line .guess-said').textContent()
    }
    // A teased slide is left once its own slide is up, so coming back isn't the only reason it is finished.
    if (id === 'tickets' || id === 'rewatches') await expect(page.locator('.tease')).toHaveCount(0, ARRIVAL)
  }

  const counted = []
  for (let at = cards.length - 2; at >= 0; at -= 1) {
    const { id } = cards[at]
    if (at === cards.length - 2 && !isMobile) await page.keyboard.press('ArrowLeft')
    else await button(page, 'Previous').click()
    await onCard(page, id)
    // The one before is fading out until then. Only a card gone back to is marked.
    await expect(page.locator(`.card-${id}[data-back]`)).toHaveCount(1)
    await expect(page.locator('.card')).toHaveCount(1)
    await expect(page.locator('.card[data-settling]')).toHaveCount(0) // a phone's card has arrived
    await expect(page.locator('.tease'), id).toHaveCount(0)
    expect(await moving(page), id).toEqual([])
    for (const number of await page.locator('.card .tally-number:has(.tally-total)').all()) {
      await expect(number.locator('.tally-now'), id).toHaveText(await number.locator('.tally-total').textContent())
      counted.push(id)
    }
    if (id === 'guess') await expect(page.locator('.guess-line .guess-said')).toHaveText(answer)
    if (id === 'tickets') await expect(page.locator('.ticket:not([data-turned])')).toHaveCount(0)
    if (id === 'credits') await expect(page.locator('.credits-end')).toBeInViewport()
    if (id === 'opening') {
      // The curtain is already open.
      const curtain = await page.locator('.card').evaluate((card) => getComputedStyle(card, '::before').transform)
      expect(curtain).not.toBe('none')
    }
  }
  expect(counted.length).toBeGreaterThan(0)
  await expect(story(page)).toHaveAttribute('data-card', 'opening')
})
