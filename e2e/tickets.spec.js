import { button, expect, expectedCards, importZip, onCard, startMovie, test } from './helpers.js'

const shot = async (page, name, size) => {
  if (!process.env.SHOTS) return
  await page.waitForTimeout(900)
  await page.screenshot({ path: `${process.env.SHOTS}/${name}-${size}.png` })
}

/** Goes on until the slide before `id`, then one more, to arrive on it going forward. */
async function goTo(page, cards, id) {
  const at = cards.findIndex((card) => card.id === id)
  await expect(page.locator('.progress')).toHaveAttribute('data-settled', 'true')
  for (const card of cards.slice(1, at + 1)) {
    await button(page, 'Next').click()
    await onCard(page, card.id)
  }
}

/** Every ticket is inside the screen, clear of the progress bar, the line under them and each other. */
const fits = (page) => page.evaluate(() => {
  const box = (e) => e.getBoundingClientRect()
  const tickets = [...document.querySelectorAll('.ticket')].map(box)
  const tip = box(document.querySelector('.ticket-tip'))
  const inside = tickets.every((t) => t.left >= 0 && t.right <= innerWidth && t.top >= box(document.querySelector('.progress')).bottom && t.bottom <= tip.top + 1)
  return inside && tickets.every((a, i) => tickets.slice(i + 1).every((b) => a.right <= b.left + 1 || b.right <= a.left + 1 || a.bottom <= b.top + 1 || b.bottom <= a.top + 1))
})

/** The ranks whose poster has any width, so can be seen. */
const showing = (page) => page.locator('.ticket').evaluateAll((tickets) =>
  tickets.filter((ticket) => ticket.querySelector('.ticket-up').getBoundingClientRect().width > 0).map((ticket) => Number(ticket.dataset.rank)))

/** Turns a ticket and holds the turn at moments along the way: never may both sides show. */
async function midFlip(page, ticket, size) {
  // Clicked and held in one go, so a slow machine can't finish the turn first.
  await ticket.evaluate(async (button) => {
    button.click()
    await Promise.resolve()
    button.turns = [...button.querySelectorAll('.ticket-face')].flatMap((face) => face.getAnimations())
    button.turns.forEach((turn) => turn.pause())
  })
  const at = (time) => page.locator('.ticket[data-turned]').evaluate((button, time) => {
    button.turns.forEach((turn) => { turn.currentTime = time })
    return [...button.querySelectorAll('.ticket-face')].map((face) => face.getBoundingClientRect().width > 1)
  }, time)
  for (const [time, down, up] of [[120, true, false], [380, false, true]]) {
    expect(await at(time), `at ${time} ms`).toEqual([down, up])
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/flip${time}-${size}.png` })
  }
  await page.locator('.ticket[data-turned]').evaluate((button) => button.turns.forEach((turn) => turn.finish()))
}

/** For the pictures only: a drawn poster per film, each its own color, with its title. */
const drawn = (page) => page.route('https://image.tmdb.org/**', (route) => {
  const name = decodeURIComponent(route.request().url().split('/').pop().replace('.png', ''))
  const hue = [...name].reduce((sum, letter) => sum * 31 + letter.charCodeAt(0), 7) % 360
  const words = name.split('_').filter(Boolean)
  const text = words.map((word, i) => `<text x="100" y="${182 + i * 26}" text-anchor="middle" font-family="Georgia" font-size="24" font-weight="bold" fill="#fff">${word}</text>`).join('')
  route.fulfill({
    contentType: 'image/svg+xml',
    headers: { 'Access-Control-Allow-Origin': '*' },
    body: `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="300"><rect width="200" height="300" fill="hsl(${hue},55%,32%)"/><circle cx="100" cy="95" r="52" fill="hsl(${(hue + 150) % 360},75%,62%)"/>${text}</svg>`,
  })
})

for (const [size, viewport] of [['1440', { width: 1440, height: 900 }], ['390', { width: 390, height: 664 }], ['844', { width: 844, height: 390 }]]) {
  test(`the tickets at ${size}: teased, torn open, turned from five to one`, async ({ page, isMobile }) => {
    test.skip(isMobile === (size === '1440'), 'the computer project for the wide screen, the phone one for the rest')
    await page.setViewportSize(viewport)
    if (process.env.SHOTS) await drawn(page)
    const cards = await expectedCards(await importZip(page))
    await startMovie(page)
    await goTo(page, cards, 'tickets')
    await expect(page.getByText('Five films stayed with you.')).toBeVisible()
    const pack = page.getByRole('button', { name: 'Tear open your top five' })
    await expect(pack).toBeVisible()
    await expect(page.locator('.ticket-tip')).toHaveText('Tap to tear it open')
    await shot(page, 'pack', size)
    if (!isMobile) {
      await page.mouse.click(viewport.width - 30, viewport.height / 2) // a miss
      await page.mouse.click(30, viewport.height / 2)
      await onCard(page, 'tickets')
    }
    await pack.click()
    await expect(page.locator('.ticket')).toHaveCount(5)
    await expect(page.locator('.ticket-tip')).toHaveText('Tap the next ticket')
    expect(await showing(page)).toEqual([])
    expect(await fits(page)).toBe(true)
    await page.waitForTimeout(600) // the pack is gone
    await shot(page, 'down', size)
    await page.locator('.ticket[data-rank="1"]').click({ force: true }) // not its turn
    expect(await showing(page)).toEqual([])
    for (const rank of [5, 4, 3, 2, 1]) {
      const down = page.getByRole('button', { name: `Number ${rank}, face down. Turn it over` })
      if (rank === 5) await midFlip(page, down, size)
      else await down.click()
      await expect(page.getByRole('button', { name: new RegExp(`^Number ${rank}: \\S`) })).toBeVisible()
      await page.waitForTimeout(700)
      expect(await showing(page)).toEqual([1, 2, 3, 4, 5].filter((other) => other >= rank))
      if (rank === 3) await shot(page, 'halfway', size)
    }
    await expect(page.locator('.ticket-tip')).toHaveText(/^\s*$/)
    expect(await fits(page)).toBe(true)
    await shot(page, 'finished', size)
    await onCard(page, 'tickets')
  })
}

test('Next always works, and coming back shows the finished slide', async ({ page }) => {
  const cards = await expectedCards(await importZip(page))
  await startMovie(page)
  await goTo(page, cards, 'tickets')
  await expect(page.locator('.tease')).toBeVisible()
  await button(page, 'Next').click() // during the teaser
  await onCard(page, 'top-films')
  await button(page, 'Previous').click()
  await onCard(page, 'tickets')
  await expect(page.locator('.tease')).toHaveCount(0)
  await expect(page.getByRole('button', { name: /^Tear open/ })).toHaveCount(0)
  await expect(page.locator('.ticket[data-turned]')).toHaveCount(5)
})

test('the tickets can be done with the keyboard', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keys are for computers')
  const cards = await expectedCards(await importZip(page))
  await startMovie(page)
  await goTo(page, cards, 'tickets')
  await page.getByRole('button', { name: /^Tear open/ }).focus()
  for (let i = 0; i < 6; i++) await page.keyboard.press('Enter')
  await expect(page.locator('.ticket[data-turned]')).toHaveCount(5)
  await onCard(page, 'tickets')
})

test('rewatches are teased first, unless motion is reduced', async ({ page }) => {
  const cards = await expectedCards(await importZip(page))
  await startMovie(page)
  await goTo(page, cards, 'rewatches')
  await expect(page.locator('.tease')).toHaveText("One film wouldn't let you go.")
  await expect(page.locator('.rewatched')).toHaveCount(0)
  await expect(page.locator('.rewatched')).toBeVisible({ timeout: 8000 })
  await expect(page.locator('.tease')).toHaveCount(0)
})

test('reduced motion shows the answer at once', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const cards = await expectedCards(await importZip(page))
  await startMovie(page)
  await goTo(page, cards, 'tickets')
  await expect(page.locator('.tease')).toHaveCount(0)
  await expect(page.getByRole('button', { name: /^Tear open/ })).toBeVisible()
})
