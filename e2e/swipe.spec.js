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

    test('has only the down arrow on the last page, clear of everything on it', async ({ page }) => {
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
