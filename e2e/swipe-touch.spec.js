import { devices } from '@playwright/test'
import { expect, expectedCards, importZip, onCard, ready, startMovie, test } from './helpers.js'

// Real touches, handled by the browser itself. Only Chromium lets a test make them.
test.use({ ...devices['Pixel 7'], viewport: { width: 390, height: 664 } })

test('a real finger swipes through the slides, and a tap does not', async ({ page, context }, info) => {
  test.skip(info.project.name !== 'phone', 'once is enough')
  const [first, second, third] = await expectedCards(await importZip(page))
  await startMovie(page)
  const finger = await context.newCDPSession(page)
  const touch = (type, y) => finger.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: 195, y }] })
  const swipe = async (from, to) => {
    await expect(page.locator('.card')).toHaveCount(1)
    await expect(page.locator('.card[data-settling]')).toHaveCount(0)
    await ready(page)
    await touch('touchStart', from)
    for (let i = 1; i <= 8; i += 1) await touch('touchMove', from + ((to - from) * i) / 8)
    await touch('touchEnd')
  }
  await page.waitForTimeout(2800)
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/first-390.png` })
  await swipe(400, 400)
  await onCard(page, first.id)
  await swipe(520, 180)
  await onCard(page, second.id)
  await expect(page.locator('.progress')).toHaveAttribute('data-settled', 'true')
  await swipe(520, 180)
  await onCard(page, third.id)
  await swipe(180, 520)
  await onCard(page, second.id)
  if (process.env.SHOTS) {
    await page.waitForTimeout(2500)
    await page.screenshot({ path: `${process.env.SHOTS}/second-390.png` })
    await page.setViewportSize({ width: 844, height: 390 })
    await page.waitForTimeout(800)
    await page.screenshot({ path: `${process.env.SHOTS}/second-844.png` })
  }
})

test('a real tap opens the tickets, and a real swipe across them only moves on', async ({ page, context }, info) => {
  test.skip(info.project.name !== 'phone', 'once is enough')
  const cards = await expectedCards(await importZip(page))
  await startMovie(page)
  await expect(page.locator('.progress')).toHaveAttribute('data-settled', 'true')
  for (const { id } of cards.slice(1, cards.findIndex((card) => card.id === 'tickets') + 1)) {
    await page.getByRole('button', { name: 'Next slide' }).click()
    await onCard(page, id)
  }
  const finger = await context.newCDPSession(page)
  const touch = (type, y) => finger.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: 195, y }] })
  const move = async (from, to) => {
    await expect(page.locator('.card[data-settling]')).toHaveCount(0)
    await ready(page)
    await touch('touchStart', from)
    for (let i = 1; i <= 8; i += 1) await touch('touchMove', from + ((to - from) * i) / 8)
    await touch('touchEnd')
  }
  const pack = page.getByRole('button', { name: /^Tear open/ })
  await expect(pack).toBeVisible()
  // A sideways swipe is not a tap.
  await finger.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 60, y: 300 }] })
  for (let x = 90; x <= 300; x += 30) await finger.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: 300 }] })
  await touch('touchEnd')
  await page.waitForTimeout(400)
  await expect(page.locator('.ticket')).toHaveCount(0)
  await move(330, 330) // no movement: a tap, on bare background
  await expect(page.locator('.ticket')).toHaveCount(5)
  await onCard(page, 'tickets')
  await page.waitForTimeout(1200) // the pack is gone
  await move(420, 180) // a swipe over the face down tickets only goes on
  await onCard(page, 'top-films')
  await move(180, 520)
  await onCard(page, 'tickets')
  await move(520, 180)
  await onCard(page, 'top-films')
})
