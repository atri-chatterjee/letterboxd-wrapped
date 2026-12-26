import { button, closeToLastPage, expect, expectedCards, importZip, onCard, ready, startMovie, story, test } from './helpers.js'

/** A finger from the middle of the screen, `dx` and `dy` px, as touch events the page gets from any browser. */
const swipe = (page, dy, { dx = 0 } = {}) => page.evaluate(async ([dx, dy]) => {
  const x = window.innerWidth / 2
  const y = window.innerHeight / 2
  const target = document.elementFromPoint(x, y)
  const fire = (type, at) => {
    const touch = { clientX: x + dx * at, clientY: y + dy * at }
    const event = new Event(type, { bubbles: true, cancelable: true })
    Object.defineProperties(event, { touches: { value: type === 'touchend' ? [] : [touch] }, changedTouches: { value: [touch] } })
    target.dispatchEvent(event)
  }
  fire('touchstart', 0)
  for (const at of [0.25, 0.5, 0.75, 1]) {
    await new Promise((resolve) => setTimeout(resolve, 60))
    fire('touchmove', at)
  }
  fire('touchend', 1)
}, [dx, dy])

/** Until the slide has arrived and the one before it has gone. */
const settled = async (page) => {
  await expect(page.locator('.card')).toHaveCount(1)
  await expect(page.locator('.card[data-settling]')).toHaveCount(0)
  await ready(page)
}

for (const [name, viewport] of [['upright', { width: 390, height: 664 }], ['on its side', { width: 844, height: 390 }]]) {
  test.describe(`a phone ${name}`, () => {
    test.use({ viewport })
    test.beforeEach(({ isMobile }) => test.skip(!isMobile, 'computers click: see controls.spec.js'))

    test('swipes up and down, one slide at a time, and never sideways', async ({ page }) => {
      const [first, second, third] = await expectedCards(await importZip(page))
      await startMovie(page)
      await expect(page.getByText('Swipe up')).toBeVisible()
      await expect(page.getByText('Swipe up')).toHaveAttribute('aria-hidden', 'true')
      await expect(page.getByRole('button', { name: 'Previous slide' })).toHaveCount(0)
      await swipe(page, 250) // down on the first slide
      await swipe(page, -30) // too short
      await swipe(page, 0, { dx: -200 })
      await page.touchscreen.tap(viewport.width - 20, viewport.height / 2)
      await page.touchscreen.tap(20, viewport.height / 2)
      await page.waitForTimeout(600)
      await onCard(page, first.id)
      await settled(page)
      await swipe(page, -viewport.height * 0.4)
      await onCard(page, second.id)
      await expect(page.getByText('Swipe up')).toHaveCount(0)
      await expect(page.locator('.progress')).toHaveAttribute('data-settled', 'true')
      await settled(page)
      await swipe(page, -viewport.height) // however long, one slide
      await onCard(page, third.id)
      await settled(page)
      await swipe(page, viewport.height * 0.4)
      await onCard(page, second.id)
      for (const arrow of ['Previous slide', 'Next slide']) {
        const box = await page.getByRole('button', { name: arrow }).boundingBox()
        expect(Math.min(box.width, box.height), arrow).toBeGreaterThanOrEqual(44)
        expect(box.y + box.height, arrow).toBeLessThanOrEqual(viewport.height)
      }
      await settled(page)
      await button(page, 'Next').click()
      await onCard(page, third.id)
    })

    test('has only the up arrow on the last page, clear of everything on it', async ({ page }) => {
      await importZip(page)
      await startMovie(page)
      await closeToLastPage(page)
      await settled(page)
      await expect(page.getByRole('button', { name: 'Next slide' })).toHaveCount(0)
      await page.waitForTimeout(1500)
      if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/last-${viewport.width}.png` })
      const arrow = await page.getByRole('button', { name: 'Previous slide' }).boundingBox()
      for (const other of ['.summary-actions .button', '.year-select', '.actions .text-button', '.other-file', '.summary-side img', '.tmdb-credit img']) {
        for (const item of await page.locator(other).all()) {
          const box = await item.boundingBox()
          const apart = !box || box.x + box.width <= arrow.x || arrow.x + arrow.width <= box.x || box.y + box.height <= arrow.y || arrow.y + arrow.height <= box.y
          expect(apart, `${other} is under the arrow`).toBe(true)
        }
      }
      await swipe(page, -viewport.height * 0.6)
      await page.waitForTimeout(500)
      await onCard(page, 'summary')
      await swipe(page, viewport.height * 0.6)
      await expect(story(page)).not.toHaveAttribute('data-card', 'summary')
    })

    test('changes slides without the movement when motion is reduced', async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' })
      const [, second] = await expectedCards(await importZip(page))
      await button(page, 'Start the movie').click()
      await onCard(page, 'opening')
      await settled(page)
      await swipe(page, -viewport.height * 0.4)
      await onCard(page, second.id)
      expect(await page.locator('.card').evaluate((card) => [card.style.translate, getComputedStyle(card).transform, card.dataset.settling ?? null])).toEqual(['', 'none', null])
      await expect(page.locator('.swipe-words')).toHaveCount(0)
    })
  })
}

test('a computer has no swipe hint, only a nudge on the first Next', async ({ page, isMobile }) => {
  test.skip(isMobile, 'computers only')
  await importZip(page)
  await startMovie(page)
  await expect(button(page, 'Next')).toHaveCSS('animation-name', 'nudge-right')
  await expect(page.getByText('Swipe up')).toHaveCount(0)
  if (process.env.SHOTS) {
    await page.waitForTimeout(3000)
    await page.screenshot({ path: `${process.env.SHOTS}/first-desktop.png` })
  }
  await button(page, 'Next').click()
  await expect(button(page, 'Next')).toHaveCSS('animation-name', 'none')
})

/** Which way an arrow points, from where its middle point is against its ends. */
const points = (icon) => icon.locator('path').evaluate((path) => {
  const at = (part) => path.getPointAtLength(path.getTotalLength() * part)
  const [start, tip, end] = [at(0), at(0.5), at(1)]
  const x = tip.x - (start.x + end.x) / 2
  const y = tip.y - (start.y + end.y) / 2
  if (Math.abs(x) > Math.abs(y)) return x > 0 ? 'right' : 'left'
  return y > 0 ? 'down' : 'up'
})

test('the arrows point the way the story goes: down and up on phones, right and left elsewhere', async ({ page, isMobile }) => {
  await importZip(page)
  await startMovie(page)
  if (!isMobile) {
    await expect(page.locator('.swipe-words')).toHaveCount(0)
    expect(await points(button(page, 'Next'))).toBe('right')
    await button(page, 'Next').click() // the first slide has no Previous
    await onCard(page, 'total')
    expect(await points(button(page, 'Previous'))).toBe('left')
    return
  }
  const next = page.getByRole('button', { name: 'Next slide' })
  expect(await points(next)).toBe('down')
  // The words rise, with no arrow of their own; the button under them stays still.
  await expect(page.locator('.swipe-words')).toHaveText('Swipe up')
  await expect(page.locator('.swipe-words svg')).toHaveCount(0)
  await expect(page.locator('.swipe-words')).toHaveCSS('animation-name', 'cut-in, nudge-up')
  const middle = async (locator) => { const { x, width } = await locator.boundingBox(); return x + width / 2 }
  expect(Math.abs(await middle(page.locator('.swipe-words')) - await middle(next))).toBeLessThanOrEqual(1)
  for (const still of [next, page.locator('.swipe-next')]) await expect(still).toHaveCSS('animation-name', 'none')
  await next.click()
  await onCard(page, 'total')
  await expect(page.locator('.card')).toHaveCount(1)
  const previous = page.getByRole('button', { name: 'Previous slide' })
  expect(await points(previous)).toBe('up')
  expect(await points(next)).toBe('down')
  await closeToLastPage(page)
  expect(await points(previous)).toBe('up')
})

test('with reduced motion the swipe words are still', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'phones only')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await importZip(page)
  await button(page, 'Start the movie').click()
  await expect(page.locator('.swipe-words')).toHaveCSS('animation-name', 'none')
})
