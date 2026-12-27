import JSZip from 'jszip'
import { button, closeToLastPage, expect, goNext, importZip, onCard, openTickets, startMovie, story, test } from './helpers.js'

const poster = (title) => `https://image.tmdb.org/t/p/w342/${title.replace(/\W+/g, '_')}.png`

test('a comedy special gets no ticket and no place in the top films', async ({ page }) => {
  let special = null // the title that would be number 1
  const titles = []
  await page.route('**/api/posters', (route) => route.fulfill({
    json: route.request().postDataJSON().map(({ title, year, id }) => {
      if (title === undefined) return { directors: [], runtime: 90, cast: [], countries: [], ...(titles[id - 1] === special && { special: true }) }
      return { id: titles.push(title), poster: poster(title), genres: ['Drama'], language: 'en', average: 7, votes: 500, released: year }
    }),
  }))
  await importZip(page)
  await startMovie(page)
  await expect(page.locator('.progress')).toHaveAttribute('data-settled', 'true')
  // By name, not by place: the hours slide moves with how fast the running times arrive.
  const goTo = async (id) => {
    for (let i = 0; i < 20 && (await story(page).getAttribute('data-card')) !== id; i++) {
      const at = await story(page).getAttribute('data-card')
      await goNext(page)
      await expect(story(page)).not.toHaveAttribute('data-card', at)
    }
    await onCard(page, id)
  }
  // Read the list once without specials, then mark its number 1 and start again.
  await goTo('top-films')
  const names = () => page.locator('.card-top-films img').evaluateAll((images) => images.map((image) => image.src))
  await expect.poll(async () => (await names()).length).toBeGreaterThan(3)
  const before = await names()
  special = titles.find((title) => poster(title) === before[0])
  expect(special).toBeTruthy()

  await page.evaluate(() => localStorage.removeItem('letterboxd-wrapped-films'))
  titles.length = 0
  await page.reload()
  await startMovie(page)
  await expect(page.locator('.progress')).toHaveAttribute('data-settled', 'true')
  await goTo('top-films')
  await expect.poll(async () => (await names()).length).toBeGreaterThan(3)
  expect(await names()).not.toContain(poster(special))
  if (process.env.SHOTS) await page.waitForTimeout(8000)
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/top-${page.viewportSize().width}.png` })
  await closeToLastPage(page)
  await expect(page.locator('.card-summary')).toBeVisible()
  await page.waitForTimeout(1500)
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/last-${page.viewportSize().width}.png` })
  expect(await page.locator('.card-summary img').evaluateAll((images) => images.map((image) => image.alt).join(' '))).not.toContain(special)
})

/** Copper Harbor, number 1 by rating, is a special. Details are held back until `release` is called. */
async function withSpecial(page) {
  let release
  const held = new Promise((resolve) => { release = resolve })
  const titles = []
  const asked = []
  await page.route('**/api/posters', async (route) => {
    const items = route.request().postDataJSON()
    if (items[0].title === undefined) {
      asked.push(...items.map(({ id }) => id))
      await held
    }
    return route.fulfill({
      json: items.map(({ title, year, id }) => {
        if (title === undefined) return { directors: [], runtime: 90, cast: [], countries: [], ...(titles[id - 1] === 'Copper Harbor' && { special: true }) }
        return { id: titles.push(title), poster: poster(title), genres: ['Drama'], language: 'en', average: 7, votes: 500, released: year }
      }),
    })
  })
  await importZip(page)
  // The details are in once the special's is remembered.
  const arrive = async () => {
    release()
    await expect.poll(() => page.evaluate(() => Object.values(JSON.parse(localStorage.getItem('letterboxd-wrapped-films'))?.films ?? {}).some((row) => row[13]))).toBe(true)
  }
  return { arrive, asked }
}

const at = (page) => story(page).getAttribute('data-card')

async function move(page, name) {
  if (name === 'Next') await openTickets(page)
  const from = await at(page)
  await button(page, name).click()
  await expect(story(page)).not.toHaveAttribute('data-card', from)
  const to = await at(page)
  await expect(page.locator(`.card-${to}`)).toHaveCount(1)
  return to
}

async function goOn(page, id) {
  for (let i = 0; i < 25 && (await at(page)) !== id; i++) await move(page, 'Next')
  await onCard(page, id)
}

async function goBack(page, id) {
  for (let i = 0; i < 25 && (await at(page)) !== id; i++) await move(page, 'Previous')
  await onCard(page, id)
}

const tearAndTurn = async (page) => {
  await page.getByRole('button', { name: /^Tear open/ }).click()
  await expect(page.locator('.ticket')).toHaveCount(5)
  for (const rank of [5, 4, 3, 2, 1]) {
    await page.waitForTimeout(900) // a tap while the pack or a ticket is still moving is ignored
    await page.getByRole('button', { name: `Number ${rank}, face down. Turn it over` }).click()
  }
}

const ticketTitles = (page) => page.locator('.ticket').evaluateAll((all) =>
  all.toSorted((a, b) => a.dataset.rank - b.dataset.rank).map((ticket) => ticket.getAttribute('aria-label').replace(/^Number \d: /, '')))

const topFive = async (page) => (await page.locator('.card-top-films .film-title').allTextContents()).slice(0, 5)

for (const [when, special] of [['early', false], ['before the pack is torn', false], ['late', true]]) {
  test(`details in ${when}: the tickets, the top 10 and the last page agree`, async ({ page }) => {
    const { arrive, asked } = await withSpecial(page)
    if (when === 'early') await arrive()
    await startMovie(page)
    await expect(page.locator('.progress')).toHaveAttribute('data-settled', 'true')
    await goOn(page, 'tickets')
    await expect(page.getByRole('button', { name: /^Tear open/ })).toBeVisible()
    if (when === 'before the pack is torn') await arrive()
    await tearAndTurn(page)
    const five = await ticketTitles(page)
    expect(five).toHaveLength(5)
    expect(five.includes('Copper Harbor')).toBe(special)
    if (when === 'late') await arrive()
    await goOn(page, 'top-films')
    expect(await topFive(page)).toEqual(five)
    // Back to the tickets and on again: still the same five.
    await goBack(page, 'tickets')
    expect(await ticketTitles(page)).toEqual(five)
    await goOn(page, 'top-films')
    expect(await topFive(page)).toEqual(five)
    await closeToLastPage(page)
    // The picture's words name the five in order.
    await expect(page.locator('.card-summary .one-sheet img')).toHaveAttribute('alt', new RegExp(`: ${five.join(', ')}\\.`), { timeout: 20_000 })
    // No film's details were asked for twice.
    expect(new Set(asked).size).toBe(asked.length)
  })
}

test('the top films are asked about before every poster is in', async ({ page }) => {
  const zip = new JSZip()
  zip.file('diary.csv', ['Date,Name,Year,Letterboxd URI,Rating,Rewatch,Tags,Watched Date', ...Array.from({ length: 60 }, (_, i) => {
    const date = `2025-${String(1 + (i % 12)).padStart(2, '0')}-${String(1 + (i % 27)).padStart(2, '0')}`
    return `${date},"Made Up ${i}",2025,https://boxd.it/m${i},${i < 10 ? 5 : 3},,,${date}`
  })].join('\n'))
  let posterRequests = 0
  let ids = 0
  let details = 0
  await page.route('**/api/posters', (route) => {
    const items = route.request().postDataJSON()
    if (items[0].title === undefined) {
      details += items.length
      return route.fulfill({ json: items.map(() => ({ directors: [], runtime: 90, cast: [], countries: [] })) })
    }
    // Only the first round of posters is ever answered.
    if (++posterRequests > 4) return
    return route.fulfill({ json: items.map(({ title, year }) => ({ id: ++ids, poster: poster(title), genres: [], language: 'en', average: 7, votes: 500, released: year })) })
  })
  await page.goto('/')
  await page.locator('input[type=file]').setInputFiles({ name: 'made-up-export.zip', mimeType: 'application/zip', buffer: await zip.generateAsync({ type: 'nodebuffer' }) })
  await expect.poll(() => details).toBeGreaterThanOrEqual(10)
})
