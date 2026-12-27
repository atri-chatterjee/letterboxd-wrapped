import { button, expect, goNext, importZip, onCard, openTickets, ready, startMovie, story, test } from './helpers.js'

const LONGEST = 'The Ninth Ferry'
// The sample year's entries once the show is out.
const ENTRIES = 15

// Films watched once each.
const ONCE = ['Paper Lanterns', 'Salt and Static', 'A Quiet Meridian', 'Marigold Run', 'Ashfall Motel', 'Blue Hour Diner']

/** Every film runs 100 minutes and LONGEST 192. The first `unknown` of ONCE have no running time. */
async function fakeDetails(page, { unknown = 0, held = null } = {}) {
  const ids = new Map()
  const sent = []
  await page.route('**/api/posters', async (route) => {
    const items = route.request().postDataJSON()
    sent.push(...items)
    if (items[0].title === undefined) await held
    return route.fulfill({
      json: items.map((item) => {
        if (item.title === undefined) {
          const title = [...ids].find(([, id]) => id === item.id)[0]
          const without = ONCE.slice(0, unknown).includes(title)
          return { directors: [], runtime: without ? null : title === LONGEST ? 192 : 100, cast: [], countries: ['US'] }
        }
        if (!ids.has(item.title)) ids.set(item.title, ids.size + 1)
        return {
          poster: `https://image.tmdb.org/t/p/w342/${ids.get(item.title)}.png`, genres: ['Drama'], language: 'en',
          average: 7, votes: 500, released: item.year, id: ids.get(item.title), ...(item.title === 'The Long Hallway' && { isShow: true }),
        }
      }),
    })
  })
  return sent
}

/** Goes to the hours slide, or to the persona, which follows its place. */
async function toHours(page) {
  await startMovie(page)
  await expect(page.locator('.progress')).toHaveAttribute('data-settled', 'true')
  for (let i = 0; i < 20; i++) {
    const at = await story(page).getAttribute('data-card')
    if (at === 'hours' || at === 'type') return at
    await goNext(page)
    await expect(story(page)).not.toHaveAttribute('data-card', at)
  }
  throw new Error('No persona card')
}

const saved = (page) => page.evaluate(() => Object.values(JSON.parse(localStorage.getItem('letterboxd-wrapped-films'))?.films ?? {}).filter((row) => row[10]).length)

/** Everything on the slide is inside the picture: under the progress bar and above the buttons. */
async function expectInside(page) {
  const picture = await page.locator('.picture').boundingBox()
  for (const part of ['.hours-total', '.hours-longest']) {
    {
      const box = await page.locator(part).boundingBox()
      expect(box.y, part).toBeGreaterThanOrEqual(picture.y - 1)
      expect(box.y + box.height, part).toBeLessThanOrEqual(picture.y + picture.height + 1)
      expect(box.x, part).toBeGreaterThanOrEqual(0)
      expect(box.x + box.width, part).toBeLessThanOrEqual(page.viewportSize().width)
    }
  }
}

/** The black bars take a moment to move to their new height. */
async function resize(page, width, height) {
  await page.setViewportSize({ width, height })
  await page.waitForTimeout(1200)
}

test('the hours count up, then the longest film shows', async ({ page }, info) => {
  const sent = await fakeDetails(page)
  await importZip(page)
  await expect.poll(() => saved(page)).toBeGreaterThanOrEqual(13)
  expect(await toHours(page)).toBe('hours')
  const card = page.locator('.card-hours')
  // 14 films of 100 minutes and one of 192.
  await expect(card.getByRole('heading')).toContainText('26 hours watched')
  await expect(card.locator('.tally-now')).toHaveText('26')
  await expect(card.locator('.hours-unit')).toHaveText('hours watched')
  await expect(card.locator('.hours-title')).toHaveText(LONGEST)
  await expect(card.locator('.hours-length')).toHaveText('3 h 12 min')
  await expect(card.locator('.hours-longest img')).toBeVisible()
  await page.waitForTimeout(3000)
  await expectInside(page)
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${info.project.name}-hours.png` })
  await resize(page, 844, 390)
  await expectInside(page)
  // Asked once per film, by id alone.
  const asked = sent.filter((item) => item.title === undefined)
  expect(asked.every((item) => Object.keys(item).join() === 'id')).toBe(true)
  expect(new Set(asked.map((item) => item.id)).size).toBe(asked.length)
  await button(page, 'Previous').click()
  await expect(story(page)).not.toHaveAttribute('data-card', 'hours')
  await goNext(page)
  await onCard(page, 'hours')
})

test('a total that misses a film says so', async ({ page }, info) => {
  await fakeDetails(page, { unknown: 1 })
  await importZip(page)
  await expect.poll(() => saved(page)).toBeGreaterThanOrEqual(13)
  expect(await toHours(page)).toBe('hours')
  await expect(page.locator('.hours-unit')).toHaveText('hours watched')
  await expect(page.locator('.hours .tally-now')).toHaveText('24+')
  await expect(page.locator('.card-hours').getByRole('heading')).toContainText('more than 24 hours watched')
  await page.waitForTimeout(3500)
  await expectInside(page)
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${info.project.name}-hours-partial.png` })
  for (const height of [390, 340]) {
    await resize(page, 844, height)
    await expectInside(page)
  }
})

test('no hours slide when more than one in ten has no running time', async ({ page }) => {
  await fakeDetails(page, { unknown: 6 })
  await importZip(page)
  await expect.poll(() => saved(page)).toBeGreaterThanOrEqual(8)
  expect(await toHours(page)).toBe('type')
})

test.describe('with reduced motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } })
  test('the slide is complete at once', async ({ page }) => {
    await fakeDetails(page)
    await importZip(page)
    await expect.poll(() => saved(page)).toBeGreaterThanOrEqual(13)
    await toHours(page)
    await expect(page.locator('.hours .tally-now')).toHaveText('26', { timeout: 200 })
    await expect(page.locator('.hours-longest')).toHaveCSS('animation-name', 'none')
    await expect(page.locator('.hours-longest')).toHaveCSS('opacity', '1')
  })
})

/** The number of the card on screen, and of how many, as the progress bar says it. */
const place = async (page) => (await page.locator('.progress').getAttribute('aria-label')).match(/\d+/g).map(Number)

/** One move, waited for until the card left is gone. Returns the card arrived at. */
async function move(page, name) {
  if (name === 'Next') await openTickets(page)
  const [at] = await place(page)
  await button(page, name).click()
  await expect.poll(async () => (await place(page))[0]).not.toBe(at)
  const id = await story(page).getAttribute('data-card')
  await expect(page.locator(`.card-${id}`)).toHaveCount(1)
  return id
}

/** Goes on from the card on screen to the credits. Returns each card's id, the first one's too. */
async function toCredits(page) {
  const seen = [await story(page).getAttribute('data-card')]
  while (seen.at(-1) !== 'credits' && seen.length < 25) seen.push(await move(page, 'Next'))
  return seen
}

/** Goes back to the films watched. Returns the cards passed, in the order going forward. */
async function backToTotal(page) {
  const seen = [await story(page).getAttribute('data-card')]
  while (seen.at(-1) !== 'total' && seen.length < 25) seen.push(await move(page, 'Previous'))
  return seen.reverse()
}

/** Imports with the running times held back until `release` is called, and stops on the films watched. */
async function withLateLengths(page) {
  let release
  const held = new Promise((resolve) => { release = resolve })
  await fakeDetails(page, { held })
  await importZip(page)
  await startMovie(page)
  await move(page, 'Next')
  await onCard(page, 'total')
  await expect(page.locator('.progress')).toHaveAttribute('data-settled', 'true')
  return release
}

test('lengths in early: the hours follow the films watched, both ways', async ({ page }) => {
  await fakeDetails(page)
  await importZip(page)
  await expect.poll(() => saved(page)).toBeGreaterThanOrEqual(13)
  await startMovie(page)
  await move(page, 'Next')
  const forward = await toCredits(page)
  expect(forward[1]).toBe('hours')
  expect(forward.filter((id) => id === 'hours')).toHaveLength(1)
  expect(await backToTotal(page)).toEqual(forward)
  expect(await toCredits(page)).toEqual(forward)
})

test('lengths that arrive while the films watched are up still show right after', async ({ page }) => {
  const release = await withLateLengths(page)
  release()
  await expect.poll(() => saved(page)).toBeGreaterThanOrEqual(13)
  expect(await move(page, 'Next')).toBe('hours')
})

/** Goes on until `id` is on screen. */
async function goTo(page, id) {
  for (let i = 0; i < 20 && (await story(page).getAttribute('data-card')) !== id; i++) await move(page, 'Next')
  await onCard(page, id)
}

for (const during of ['month-day', 'streak', 'year-reviews', 'type']) {
  test(`lengths in during ${during}: the hours are next, once, and stay there`, async ({ page }) => {
    const release = await withLateLengths(page)
    const [, cards] = await place(page)
    await goTo(page, during) // past the wait on the films watched
    const [at] = await place(page)
    release()
    await expect.poll(() => saved(page)).toBeGreaterThanOrEqual(13)
    expect(await place(page)).toEqual([at, cards]) // nothing moves under the viewer
    expect(await move(page, 'Next')).toBe('hours')
    expect(await move(page, 'Previous')).toBe(during)
    expect(await move(page, 'Next')).toBe('hours')
    const soFar = await backToTotal(page)
    const forward = await toCredits(page)
    expect(forward.slice(0, soFar.length)).toEqual(soFar)
    expect(forward.filter((id) => id === 'hours')).toHaveLength(1)
    expect(forward[forward.indexOf('hours') - 1]).toBe(during)
    expect((await place(page))[1]).toBe(cards)
    expect(await backToTotal(page)).toEqual(forward)
    expect(await toCredits(page)).toEqual(forward)
  })
}

test('lengths in once the ratings are up: no hours slide in this play, and the next one has it early', async ({ page }) => {
  const release = await withLateLengths(page)
  const [, cards] = await place(page)
  await goTo(page, 'ratings')
  release()
  await expect.poll(() => saved(page)).toBeGreaterThanOrEqual(13)
  const forward = ['total', ...await toCredits(page)]
  expect(forward).not.toContain('hours')
  expect(await backToTotal(page)).not.toContain('hours')
  expect(await toCredits(page)).not.toContain('hours')
  expect((await place(page))[1]).toBe(cards)
  // Another play has the saved answers, so they come early.
  await move(page, 'Next')
  await button(page, 'Play again').click()
  await onCard(page, 'opening')
  await move(page, 'Next')
  expect(await move(page, 'Next')).toBe('hours')
  // So does a visit after a reload.
  await page.reload()
  await startMovie(page)
  await move(page, 'Next')
  expect(await move(page, 'Next')).toBe('hours')
})

test('lengths that never come: no hours slide, and the rest plays', async ({ page }) => {
  await withLateLengths(page)
  const [, cards] = await place(page)
  const forward = await toCredits(page)
  expect(forward).not.toContain('hours')
  expect((await place(page))[1]).toBe(cards)
  expect(await backToTotal(page)).toEqual(forward)
})

const held = (page) => expect(button(page, 'Next')).toHaveAttribute('aria-disabled', 'true')

test('lengths in after 3 seconds: Next waits on the films watched, and the hours come right after', async ({ page }) => {
  const release = await withLateLengths(page)
  await page.waitForTimeout(3000)
  await held(page) // long after the slide itself has arrived
  await page.keyboard.press('ArrowRight')
  await onCard(page, 'total')
  release()
  await ready(page)
  expect(await move(page, 'Next')).toBe('hours')
})

test('lengths never in: Next comes on at the limit, and the hours are not next', async ({ page }) => {
  await withLateLengths(page)
  await page.waitForTimeout(5000)
  await held(page)
  await ready(page)
  expect(await move(page, 'Next')).not.toBe('hours')
  // Gone back to, the films watched never wait.
  expect(await move(page, 'Previous')).toBe('total')
  await expect(button(page, 'Next')).not.toHaveAttribute('aria-disabled', 'true', { timeout: 500 })
})

test('saved answers: nothing to wait for, and the hours follow the films watched', async ({ page }) => {
  await fakeDetails(page)
  await importZip(page)
  await expect.poll(() => saved(page)).toBeGreaterThanOrEqual(13)
  await page.reload()
  await startMovie(page)
  await move(page, 'Next')
  await expect(button(page, 'Next')).not.toHaveAttribute('aria-disabled', 'true', { timeout: 6000 }) // still well under the 8 seconds it would be held
  expect(await move(page, 'Next')).toBe('hours')
})

test('a failed lookup of the lengths does not hold Next', async ({ page }) => {
  await fakeDetails(page)
  await page.route('**/api/posters', (route) => (route.request().postDataJSON()[0].title === undefined ? route.fulfill({ status: 502, json: {} }) : route.fallback()))
  await importZip(page)
  await page.waitForTimeout(1000)
  await startMovie(page)
  await move(page, 'Next')
  await expect(button(page, 'Next')).not.toHaveAttribute('aria-disabled', 'true', { timeout: 6000 }) // still well under the 8 seconds it would be held
  expect(await move(page, 'Next')).not.toBe('hours')
})
