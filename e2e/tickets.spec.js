import { button, closeToLastPage, expect, expectedCards, importZip, goNext, onCard, startMovie, test } from './helpers.js'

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

/** A tap on bare background, at the left edge. */
const tap = (page) => page.mouse.click(12, page.viewportSize().height / 2)

/** Tears the pack open with a tap, and waits long enough that the next one counts. */
async function tear(page, count = 5) {
  await page.getByRole('button', { name: /^Tear open/ }).waitFor()
  await tap(page)
  await expect(page.locator('.ticket')).toHaveCount(count)
  await page.waitForTimeout(900)
}

const turned = (page) => page.locator('.ticket[data-turned]')

/** One tap for each ticket from `from` down to `to`, checking each turns just that one. */
async function turn(page, from, to, count = 5) {
  for (let rank = from; rank >= to; rank--) {
    await tap(page)
    await expect(turned(page)).toHaveCount(count - rank + 1)
    if (rank > 1) await page.waitForTimeout(450)
  }
}

const next = (page) => page.getByRole('button', { name: /^Next/ })

/** Turns number 5 and holds its turn at moments along the way: never may both sides show. */
async function midFlip(page, ticket, size) {
  // Clicked and held in one go, so a slow machine can't finish the turn first.
  await ticket.evaluate(async (button) => {
    button.click()
    await new Promise((done) => setTimeout(done))
    button.turns = [...button.querySelectorAll('.ticket-face')].flatMap((face) => face.getAnimations())
    button.turns.forEach((turn) => turn.pause())
  })
  const at = (time) => ticket.evaluate((button, time) => {
    button.turns.forEach((turn) => { turn.currentTime = time })
    return [...button.querySelectorAll('.ticket-face')].map((face) => face.getBoundingClientRect().width > 1)
  }, time)
  for (const [time, down, up] of [[120, true, false], [380, false, true]]) {
    expect(await at(time), `at ${time} ms`).toEqual([down, up])
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/flip${time}-${size}.png` })
  }
  await ticket.evaluate((button) => button.turns.forEach((turn) => turn.finish()))
}

/** Holds every animation of the slide at one moment. */
const hold = (page, time) => page.evaluate((time) => document.querySelector('.ticket-table').getAnimations({ subtree: true })
  .forEach((animation) => { animation.pause(); animation.currentTime = time }), time)

/** Taps, and holds the slide the moment number 1's stubs appear, both in the page, so a slow machine can't finish the burst first. */
const catchBurst = (page) => page.evaluate(() => new Promise((done) => {
  const watch = new MutationObserver(() => {
    if (!document.querySelector('.ticket-stub')) return
    watch.disconnect()
    requestAnimationFrame(() => {
      document.querySelector('.ticket-table').getAnimations({ subtree: true }).forEach((animation) => animation.pause())
      done()
    })
  })
  watch.observe(document.querySelector('.ticket-table'), { subtree: true, childList: true })
  document.querySelector('.card-tickets').click()
}))

/**
 * Holds number 1's burst at moments along the way, once the tickets are turning: the stubs stay behind the
 * ticket, take no taps and make nothing scroll. Then lets it finish, and it leaves nothing behind.
 */
async function midBurst(page, size) {
  await catchBurst(page) // turns number 1
  await expect(page.locator('.ticket-stub')).toHaveCount(34)
  for (const time of [400, 1100, 1600, 2000]) {
    await hold(page, time)
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/burst${time}-${size}.png` })
    const wrong = await page.evaluate(() => {
      const found = []
      const at = (element, x, y) => element.contains(document.elementFromPoint(x, y))
      const middle = (element) => { const b = element.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2] }
      const first = document.querySelector('.ticket[data-rank="1"]')
      const { left, top, width, height } = first.getBoundingClientRect()
      // Stubs take taps nowhere, so they are asked for them, to see what lies on top.
      document.querySelectorAll('.ticket-stub').forEach((stub) => { stub.style.pointerEvents = 'auto' })
      if (width > 8) for (const x of [0.2, 0.5, 0.8]) for (const y of [0.2, 0.5, 0.8]) if (!at(first, left + width * x, top + height * y)) found.push(`a stub over the poster at ${x} ${y}`)
      document.querySelectorAll('.ticket-stub').forEach((stub) => { stub.style.pointerEvents = '' })
      for (const button of document.querySelectorAll('.story button:not(.ticket):not(.pack):not([disabled])')) if (!at(button, ...middle(button))) found.push(`covered: ${button.ariaLabel}`)
      const card = document.querySelector('.card')
      card.scrollTo(99, 99)
      if (card.scrollTop || card.scrollLeft || scrollX || scrollY) found.push('it scrolls')
      return found
    })
    expect(wrong, `at ${time} ms`).toEqual([])
  }
  await page.evaluate(() => document.querySelector('.ticket-table').getAnimations({ subtree: true }).forEach((animation) => animation.finish()))
  await expect(page.locator('.ticket-burst')).toHaveCount(0)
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
    await expect(page.locator('.ticket-tip')).toHaveText('Tap anywhere to open')
    await shot(page, 'pack', size)
    await tear(page)
    await expect(page.locator('.ticket-tip')).toHaveText('Tap anywhere for the next one')
    expect(await showing(page)).toEqual([])
    expect(await fits(page)).toBe(true)
    await shot(page, 'down', size)
    await midFlip(page, page.locator('.ticket[data-rank="5"]'), size)
    await page.waitForTimeout(500)
    expect(await showing(page)).toEqual([5])
    await turn(page, 4, 3)
    await shot(page, 'halfway', size)
    await turn(page, 2, 2)
    await midBurst(page, size)
    await expect(page.locator('.ticket-tip')).toHaveText(/^\s*$/)
    expect(await showing(page)).toEqual([1, 2, 3, 4, 5])
    expect(await fits(page)).toBe(true)
    await shot(page, 'finished', size)
    await onCard(page, 'tickets')
  })
}

for (const [where, x, y] of [['top left', 3, 90], ['top right', -3, 90], ['bottom left', 3, -90], ['bottom right', -3, -90], ['the middle of the pack', 0.5, 0.5]]) {
  test(`a tap in ${where} tears, and five more open the five`, async ({ page }) => {
    const cards = await expectedCards(await importZip(page))
    await startMovie(page)
    await goTo(page, cards, 'tickets')
    await page.getByRole('button', { name: /^Tear open/ }).waitFor()
    const { width, height } = page.viewportSize()
    const point = (n, size) => (n === 0.5 ? size / 2 : n < 0 ? size + n : n)
    const press = () => page.mouse.click(point(x, width), point(y, height))
    await press()
    await expect(page.locator('.ticket')).toHaveCount(5)
    await page.waitForTimeout(900)
    for (let count = 1; count <= 5; count++) {
      await press()
      await expect(turned(page)).toHaveCount(count)
      await page.waitForTimeout(450)
    }
    await onCard(page, 'tickets')
  })
}

test('a double tap counts once, wherever it lands, and nothing turns by itself', async ({ page }) => {
  const cards = await expectedCards(await importZip(page))
  await startMovie(page)
  await goTo(page, cards, 'tickets')
  await page.getByRole('button', { name: /^Tear open/ }).waitFor()
  await expect(next(page)).toHaveAttribute('aria-disabled', 'true')
  const { width, height } = page.viewportSize()
  await page.mouse.dblclick(width / 2, height / 2)
  await page.waitForTimeout(1500)
  await expect(page.locator('.ticket')).toHaveCount(5)
  await expect(turned(page)).toHaveCount(0)
  await expect(next(page)).toHaveAttribute('aria-disabled', 'true')
  const box = await page.locator('.ticket[data-rank="1"]').boundingBox() // not its turn
  const onNumberOne = () => page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
  await onNumberOne()
  await onNumberOne()
  await page.waitForTimeout(1500)
  expect(await showing(page)).toEqual([5])
  await onNumberOne()
  await onCard(page, 'tickets')
  await expect(turned(page)).toHaveCount(2)
})

/** Clicks the slide `taps` times, `gap` ms apart, on the page's own clock. */
const rapid = (page, taps, gap) => page.evaluate(async ([taps, gap]) => {
  for (let i = 0; i < taps; i++) {
    document.querySelector('.card-tickets').click()
    await new Promise((done) => setTimeout(done, gap))
  }
}, [taps, gap])

test('taps 420 ms apart all count, and ones while a ticket turns do not', async ({ page }) => {
  const cards = await expectedCards(await importZip(page))
  await startMovie(page)
  await goTo(page, cards, 'tickets')
  await tear(page)
  await rapid(page, 2, 250)
  await expect(turned(page)).toHaveCount(1)
  await page.waitForTimeout(500)
  await rapid(page, 3, 420)
  await expect(turned(page)).toHaveCount(4)
})

/** Notes each time Next changes between off and on, from now. */
const watchNext = (page) => page.evaluate(() => {
  const button = [...document.querySelectorAll('.story-bottom button')].find((b) => b.ariaLabel.startsWith('Next'))
  window.changes = []
  new MutationObserver(() => window.changes.push({ on: !button.hasAttribute('aria-disabled'), turned: document.querySelectorAll('.ticket[data-turned]').length, burst: Boolean(document.querySelector('.ticket-burst')) }))
    .observe(button, { attributes: true, attributeFilter: ['aria-disabled'] })
})

test('Next is off from the start until number 1 has settled, then comes on once', async ({ page, isMobile }) => {
  const cards = await expectedCards(await importZip(page))
  await startMovie(page)
  await goTo(page, cards, 'tickets')
  const off = () => expect(next(page)).toHaveAttribute('aria-disabled', 'true', { timeout: 0 })
  await off() // as the slide opens, during the teaser
  await watchNext(page)
  await page.getByRole('button', { name: /^Tear open/ }).waitFor()
  await page.waitForTimeout(9000) // longer than the limit on a slide that never finishes
  await off()
  const tryOn = async () => {
    await page.keyboard.press('ArrowRight')
    await next(page).click({ force: true })
    if (isMobile) {
      await page.evaluate(() => {
        const target = document.querySelector('.card')
        for (const [type, y] of [['touchstart', 500], ['touchmove', 300], ['touchmove', 100], ['touchend', 100]]) {
          const touch = { clientX: 200, clientY: y }
          const event = new Event(type, { bubbles: true, cancelable: true })
          Object.defineProperties(event, { touches: { value: type === 'touchend' ? [] : [touch] }, changedTouches: { value: [touch] } })
          target.dispatchEvent(event)
        }
      })
    }
    await page.waitForTimeout(450)
    await onCard(page, 'tickets')
  }
  await tryOn()
  await expect(page.locator('.ticket')).toHaveCount(0) // an early swipe or arrow opens nothing
  await tear(page)
  await off()
  await tryOn()
  for (let count = 1; count <= 4; count++) {
    await turn(page, 6 - count, 6 - count)
    await off()
    await tryOn()
    await expect(turned(page)).toHaveCount(count)
  }
  await tap(page)
  await off() // number 1's burst
  await expect(next(page)).not.toHaveAttribute('aria-disabled', 'true', { timeout: 15_000 })
  expect(await page.evaluate(() => window.changes)).toEqual([{ on: true, turned: 5, burst: false }])
})

test('Enter and Space on a dimmed Next open the tickets, then go on', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keys are for computers')
  const cards = await expectedCards(await importZip(page))
  await startMovie(page)
  await goTo(page, cards, 'tickets')
  await page.getByRole('button', { name: /^Tear open/ }).waitFor()
  await next(page).focus()
  await page.keyboard.press('Enter')
  await expect(page.locator('.ticket')).toHaveCount(5)
  await page.waitForTimeout(900)
  for (let count = 1; count <= 5; count++) {
    await page.keyboard.press(count % 2 ? ' ' : 'Enter')
    await expect(turned(page)).toHaveCount(count)
    await page.waitForTimeout(450)
  }
  await expect(next(page)).not.toHaveAttribute('aria-disabled', 'true', { timeout: 15_000 })
  await expect(next(page)).toBeFocused()
  await onCard(page, 'tickets')
  await page.keyboard.press('Enter')
  await onCard(page, 'top-films')
})

test('once all are open a click on a computer goes on, and the left third back', async ({ page, isMobile }) => {
  test.skip(isMobile, 'phones swipe')
  const cards = await expectedCards(await importZip(page))
  await startMovie(page)
  await goTo(page, cards, 'tickets')
  await tear(page)
  await turn(page, 5, 1)
  await expect(page.locator('.ticket-burst')).toHaveCount(0, { timeout: 15_000 })
  await expect(next(page)).not.toHaveAttribute('aria-disabled', 'true')
  const first = await page.locator('.ticket[data-rank="1"]').boundingBox()
  await page.mouse.click(first.x + first.width / 2, first.y + first.height / 2) // a click on a ticket goes on too
  await onCard(page, 'top-films')
  await button(page, 'Previous').click()
  await onCard(page, 'tickets')
  await expect(page.locator('.card')).toHaveCount(1)
  await tap(page)
  await onCard(page, cards[cards.findIndex((card) => card.id === 'tickets') - 1].id)
})

test('the bar, the arrows and X are not taps on the slide', async ({ page }) => {
  const cards = await expectedCards(await importZip(page))
  await startMovie(page)
  await goTo(page, cards, 'tickets')
  await page.getByRole('button', { name: /^Tear open/ }).waitFor()
  await page.locator('.progress').click()
  await expect(page.locator('.ticket')).toHaveCount(0)
  await button(page, 'Previous').click()
  await onCard(page, cards[cards.findIndex((card) => card.id === 'tickets') - 1].id)
})

test('Back works over a closed pack, and a finished slide gone back to has Next on at once', async ({ page }) => {
  const cards = await expectedCards(await importZip(page))
  await startMovie(page)
  await goTo(page, cards, 'tickets')
  await expect(page.locator('.tease')).toBeVisible()
  await button(page, 'Previous').click() // during the teaser
  await onCard(page, cards[cards.findIndex((card) => card.id === 'tickets') - 1].id)
  await goNext(page)
  await onCard(page, 'tickets')
  await goNext(page) // opens them first
  await onCard(page, 'top-films')
  await button(page, 'Previous').click()
  await onCard(page, 'tickets')
  await expect(next(page)).not.toHaveAttribute('aria-disabled', 'true', { timeout: 0 })
  await expect(page.getByRole('button', { name: /^Tear open/ })).toHaveCount(0)
  await expect(page.locator('.ticket[data-turned]')).toHaveCount(5)
})

/** Answers the lookup with no poster for some films, so fewer get a ticket. */
const withoutPosters = (page, without) => page.route('**/api/posters', (route) => route.fulfill({
  json: route.request().postDataJSON().map(({ title, year }) => ({
    poster: without.includes(title) ? null : `https://image.tmdb.org/t/p/w342/${title.replace(/\W+/g, '_')}.png`,
    genres: ['Drama'], language: 'en', average: 7, votes: 500, released: year,
  })),
}))

/** Goes on until the tickets, whatever comes before them, and waits for the pack. */
async function arrive(page) {
  await expect(page.locator('.progress')).toHaveAttribute('data-settled', 'true')
  while (await page.locator('.story').getAttribute('data-card') !== 'tickets') {
    const before = await page.locator('.story').getAttribute('data-card')
    await button(page, 'Next').click()
    await expect(page.locator('.story')).not.toHaveAttribute('data-card', before)
    await expect(page.locator('.card')).toHaveCount(1)
  }
  await page.getByRole('button', { name: /^Tear open/ }).waitFor()
}

/** Tears the pack and turns all but number 1. */
async function toNumberOne(page, count) {
  await arrive(page)
  await tear(page, count)
  await turn(page, count, 2, count)
}

for (const [count, without] of [[3, ['The Long Hallway', 'Paper Lanterns', 'Salt and Static', 'A Quiet Meridian']], [4, ['The Long Hallway', 'Salt and Static', 'A Quiet Meridian']]]) {
  test(`number 1 bursts with ${count} tickets too`, async ({ page }) => {
    await withoutPosters(page, without)
    await importZip(page)
    await startMovie(page)
    await toNumberOne(page, count)
    await midBurst(page, `${count}tickets`)
    await expect(page.locator('.ticket[data-turned]')).toHaveCount(count)
  })
}

test('the burst plays again after Play again, and not on the way back', async ({ page }) => {
  await importZip(page)
  await startMovie(page)
  for (let play = 0; play < 2; play++) {
    await toNumberOne(page, 5)
    await tap(page)
    await expect(page.locator('.ticket-stub')).toHaveCount(34)
    await expect(next(page)).toHaveAttribute('aria-disabled', 'true') // in the middle of it
    await expect(next(page)).not.toHaveAttribute('aria-disabled', 'true', { timeout: 15_000 })
    await button(page, 'Next').click()
    await onCard(page, 'top-films')
    await button(page, 'Previous').click()
    await onCard(page, 'tickets')
    await expect(page.locator('.ticket[data-turned]')).toHaveCount(5)
    await expect(page.locator('.ticket-burst')).toHaveCount(0)
    await closeToLastPage(page)
    await button(page, 'Play again').click()
    await onCard(page, 'opening', { timeout: 15_000 })
  }
})

/**
 * The least room between the tickets, or the pack, and the line under them; with every animation held at
 * `time` if given. The pack is cut off at the bottom of its slot.
 */
const room = (page, time) => page.evaluate(async (time) => {
  await new Promise((done) => setTimeout(done))
  if (time !== undefined) document.querySelector('.tickets').getAnimations({ subtree: true }).forEach((animation) => { animation.pause(); animation.currentTime = time })
  const bottoms = [...document.querySelectorAll('.ticket')].map((ticket) => ticket.getBoundingClientRect().bottom)
  const pack = document.querySelector('.pack')
  if (pack && getComputedStyle(pack).visibility === 'visible') {
    bottoms.push(Math.min(pack.getBoundingClientRect().bottom, document.querySelector('.pack-slot').getBoundingClientRect().bottom))
  }
  const tip = document.querySelector('.ticket-tip').getBoundingClientRect()
  const arrows = Math.min(...[...document.querySelectorAll('.story-bottom button')].map((arrow) => arrow.getBoundingClientRect().top))
  return Math.min(tip.top - Math.max(...bottoms), arrows - tip.bottom)
}, time)
const finishAll = (page) => page.evaluate(() => document.querySelector('.tickets').getAnimations({ subtree: true }).forEach((animation) => animation.finish()))

// An iPhone's screen is 402 points wide, and Safari's bars leave it less than its 874 of height.
for (const [width, height] of [[402, 874], [402, 700], [402, 620], [375, 553], [390, 664], [430, 740]]) {
  for (const [count, without] of [[5, []], [4, ['The Long Hallway', 'Salt and Static', 'A Quiet Meridian']], [3, ['The Long Hallway', 'Paper Lanterns', 'Salt and Static', 'A Quiet Meridian']]]) {
    test(`nothing touches the line under ${count} tickets at ${width}x${height}`, async ({ page, isMobile }) => {
      test.skip(!isMobile, 'phone sizes')
      await page.setViewportSize({ width, height })
      await withoutPosters(page, count === 5 ? ['The Long Hallway'] : without)
      await importZip(page)
      await startMovie(page)
      await arrive(page)
      const gaps = {}
      for (const time of [0, 300]) gaps[`pack arriving ${time}`] = await room(page, time)
      await finishAll(page)
      gaps.pack = await room(page)
      await page.getByRole('button', { name: /^Tear open/ }).click()
      for (const time of [300, 500, 700]) gaps[`tearing ${time}`] = await room(page, time)
      await finishAll(page)
      await expect(page.locator('.ticket')).toHaveCount(count)
      gaps.down = await room(page)
      // Number 1 keeps the first line, and all the others share the second.
      expect(await page.locator('.ticket').evaluateAll((tickets) => new Set(tickets.map((t) => Math.round(t.getBoundingClientRect().top))).size)).toBe(2)
      await page.waitForTimeout(900)
      for (let rank = count; rank > 1; rank--) {
        await tap(page)
        await expect(page.locator(`.ticket[data-rank="${rank}"][data-turned]`)).toHaveCount(1)
        gaps[`turning ${rank}`] = await room(page, 200)
        await finishAll(page)
        await page.waitForTimeout(450)
      }
      await tap(page)
      await page.locator('.ticket-stub').first().waitFor({ state: 'attached' })
      for (const time of [200, 500, 700, 950, 1600, 2000]) gaps[`burst ${time}`] = await room(page, time)
      for (const [moment, gap] of Object.entries(gaps)) expect(gap, moment).toBeGreaterThanOrEqual(8)
    })
  }
}

test('the tickets can be done with the keyboard', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keys are for computers')
  const cards = await expectedCards(await importZip(page))
  await startMovie(page)
  await goTo(page, cards, 'tickets')
  await page.getByRole('button', { name: /^Tear open/ }).waitFor()
  const [enter, space] = [() => page.keyboard.press('Enter'), () => page.keyboard.press(' ')]
  // With nothing focused, each key does what a tap does.
  await enter()
  await expect(page.locator('.ticket')).toHaveCount(5)
  await page.waitForTimeout(1200) // the pack is gone
  for (let count = 1; count <= 5; count++) {
    await (count % 2 ? space : enter)()
    await expect(turned(page)).toHaveCount(count)
    await page.waitForTimeout(450)
  }
  await onCard(page, 'tickets')
  await expect(next(page)).not.toHaveAttribute('aria-disabled', 'true', { timeout: 15_000 })
  await space()
  await onCard(page, 'top-films')
})

test('a focused pack and ticket take Enter and Space once each', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keys are for computers')
  const cards = await expectedCards(await importZip(page))
  await startMovie(page)
  await goTo(page, cards, 'tickets')
  await page.getByRole('button', { name: /^Tear open/ }).focus()
  await page.keyboard.press(' ')
  await expect(page.locator('.ticket')).toHaveCount(5)
  await page.waitForTimeout(900)
  await expect(turned(page)).toHaveCount(0)
  await page.locator('.ticket[data-rank="3"]').focus() // not its turn: number 5 turns
  await page.keyboard.press('Enter')
  await expect(turned(page)).toHaveCount(1)
  await page.waitForTimeout(450)
  await page.keyboard.press(' ')
  await expect(turned(page)).toHaveCount(2)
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
  await tear(page)
  await turn(page, 5, 2)
  await expect(next(page)).toHaveAttribute('aria-disabled', 'true')
  await turn(page, 1, 1)
  await expect(page.locator('.ticket-burst')).toHaveCount(0)
  await expect(next(page)).not.toHaveAttribute('aria-disabled', 'true', { timeout: 500 })
})
