import { button, expect, expectedCards, importZip, onCard, openTickets, startMovie, story, test } from './helpers.js'

const next = (page) => button(page, 'Next')
const off = (page) => expect(next(page)).toHaveAttribute('aria-disabled', 'true')
/** Holds the slide's animations still, so a slow computer can't finish them mid-check. */
const hold = (page) => page.addStyleTag({ content: '.card * { animation-play-state: paused !important; }' })
const letGo = (style) => style.evaluate((element) => element.remove())
const on = (page) => expect(next(page)).not.toHaveAttribute('aria-disabled')
/** Whether Next is off at this very moment, with no waiting for it to change. */
const isOff = async (page) => (await next(page).getAttribute('aria-disabled')) === 'true'

/** Goes on as far as the slide before `id`. Clicking waits for Next to be on. */
async function goBefore(page, cards, id) {
  const at = cards.findIndex((card) => card.id === id)
  for (const card of cards.slice(1, at)) {
    await openTickets(page)
    await next(page).click()
    await onCard(page, card.id)
  }
  await openTickets(page)
  await on(page)
}

/** Every way forward, at once. */
async function pushOn(page, isMobile) {
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('Space')
  if (!isMobile) await page.mouse.click(page.viewportSize().width - 20, page.viewportSize().height / 2)
  await next(page).click({ force: true })
}

const swipe = (page, dy) => page.evaluate((dy) => {
  const x = window.innerWidth / 2
  const y = window.innerHeight / 2
  const target = document.elementFromPoint(x, y)
  for (const [type, at] of [['touchstart', 0], ['touchmove', 0.5], ['touchmove', 1], ['touchend', 1]]) {
    const touch = { clientX: x, clientY: y + dy * at }
    const event = new Event(type, { bubbles: true, cancelable: true })
    Object.defineProperties(event, { touches: { value: type === 'touchend' ? [] : [touch] }, changedTouches: { value: [touch] } })
    target.dispatchEvent(event)
  }
}, dy)

test('the rewatches teaser holds every way forward until the films show', async ({ page, isMobile }) => {
  const cards = await expectedCards(await importZip(page))
  await startMovie(page)
  await goBefore(page, cards, 'rewatches')
  const held = await hold(page)
  await next(page).click()
  await expect(page.locator('.tease')).toBeVisible()
  await off(page)
  await pushOn(page, isMobile)
  await page.waitForTimeout(1500)
  await onCard(page, 'rewatches')
  await expect(page.locator('.tease')).toBeVisible()
  await off(page)
  await letGo(held)
  await on(page)
  await expect(page.locator('.rewatched')).toBeVisible()
  await page.waitForTimeout(500) // the early presses were not saved up
  await onCard(page, 'rewatches')
  await next(page).click()
  await expect(story(page)).not.toHaveAttribute('data-card', 'rewatches')
})

test('an ordinary slide is off while it arrives, keeps the focus, and turns green', async ({ page, isMobile }) => {
  await importZip(page)
  await startMovie(page)
  await on(page)
  const held = await hold(page)
  await next(page).click()
  await onCard(page, 'total')
  await off(page)
  await expect(next(page)).not.toHaveCSS('background-color', 'rgb(0, 172, 28)')
  await next(page).focus()
  await page.keyboard.press('Enter')
  await page.keyboard.press('Space')
  await onCard(page, 'total')
  await expect(next(page)).toBeFocused() // off, and still where the keyboard is
  await pushOn(page, isMobile) // (Safari drops the focus on any click)
  await onCard(page, 'total')
  await letGo(held)
  await on(page)
  await expect(next(page)).toHaveCSS('background-color', isMobile ? 'rgb(0, 172, 28)' : /rgb\((0, 172, 28|35, 185, 50)\)/)
})

test('a slide gone back to can be left at once', async ({ page }) => {
  await importZip(page)
  await startMovie(page)
  await next(page).click()
  await onCard(page, 'total')
  await next(page).click()
  await expect(story(page)).not.toHaveAttribute('data-card', 'total')
  await button(page, 'Previous').click() // Back never waits
  await expect(story(page)).toHaveAttribute('data-card', 'total')
  expect(await isOff(page)).toBe(false)
  await page.keyboard.press('ArrowRight')
  await expect(story(page)).not.toHaveAttribute('data-card', 'total')
})

test('with reduced motion Next is never off', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const cards = await expectedCards(await importZip(page))
  await button(page, 'Start the movie').click()
  await onCard(page, 'opening')
  for (const card of cards.slice(1, 5)) {
    expect(await isOff(page)).toBe(false)
    await page.keyboard.press('ArrowRight')
    await onCard(page, card.id)
  }
})

test('a swipe up waits for the slide, and a swipe down never does', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'phones swipe')
  await importZip(page)
  await startMovie(page)
  await on(page)
  const held = await hold(page)
  await swipe(page, -300)
  await onCard(page, 'total')
  await off(page)
  await swipe(page, -300)
  await page.waitForTimeout(400)
  await onCard(page, 'total')
  await swipe(page, 300)
  await onCard(page, 'opening')
  await swipe(page, -300)
  await onCard(page, 'total')
  await off(page)
  await letGo(held)
  await on(page)
  await page.waitForTimeout(400) // the early swipe was not saved up
  await onCard(page, 'total')
})

test('Next comes on even if a slide never finishes', async ({ page }) => {
  await importZip(page)
  await startMovie(page)
  await on(page)
  await page.addStyleTag({ content: '.card * { animation-play-state: paused !important; }' })
  await next(page).click()
  await onCard(page, 'total')
  await off(page)
  await expect(next(page)).not.toHaveAttribute('aria-disabled', 'true', { timeout: 12_000 })
})

test('the credits hold Next until the roll ends, while Back still works', async ({ page }) => {
  const cards = await expectedCards(await importZip(page))
  await startMovie(page)
  await goBefore(page, cards, 'credits')
  await next(page).click()
  await onCard(page, 'credits')
  await page.waitForTimeout(5000) // the roll is longer than this
  await off(page)
  await page.keyboard.press('ArrowRight')
  await onCard(page, 'credits')
  await page.locator('.credits').evaluate((list) => Promise.all(list.getAnimations().map((animation) => animation.finished)))
  await on(page)
  await button(page, 'Previous').click()
  await expect(story(page)).not.toHaveAttribute('data-card', 'credits')
})

for (const [what, answer] of [['that fails', (route) => route.abort()], ['that never comes', () => {}]]) {
  test(`a picture ${what} does not leave Next off`, async ({ page }) => {
    await importZip(page)
    await startMovie(page)
    await on(page)
    // A picture of the test's own on the next slide, asked for as it opens.
    await page.route('https://image.tmdb.org/held.png', answer)
    await next(page).click()
    await onCard(page, 'total')
    await page.locator('.card-total').evaluate((card) => {
      card.append(Object.assign(document.createElement('img'), { src: 'https://image.tmdb.org/held.png', alt: '' }))
    })
    if (what === 'that never comes') {
      await page.waitForTimeout(3000) // all else has arrived
      await off(page)
    }
    await expect(next(page)).not.toHaveAttribute('aria-disabled', 'true', { timeout: 12_000 })
  })
}
