import JSZip from 'jszip'
import { button, expect, onCard, ready, startMovie, story, test } from './helpers.js'

const CODES = ['US', 'FR', 'JP', 'GB', 'KR', 'IT', 'DE', 'IN', 'ES', 'MX', 'CA', 'DK', 'SE', 'IR', 'BR', 'PL', 'SN', 'NZ', 'AR', 'TH',
  'NP', 'CH', 'QA', 'BE', 'HK', 'TW', 'NO', 'RU', 'CN', 'EG', 'LB', 'CL', 'CO', 'ZA', 'AU']

/** A made-up year in which film i came from country `codes[i]`; extra films go to the first countries, unevenly. */
async function open(page, count, { fail = 0, held = null } = {}) {
  const total = Math.max(14, count * 2)
  const from = (i) => (i < count ? i : Math.floor((i - count) ** 2 / (total - count)) % count)
  const rows = Array.from({ length: total }, (_, i) => {
    const day = `2025-${String(1 + (i % 12)).padStart(2, '0')}-${String(1 + (i % 27)).padStart(2, '0')}`
    return `${day},Made Up ${i},2025,https://boxd.it/c${i},${3 + (i % 3) * 0.5},,,${day}`
  })
  const zip = new JSZip()
  zip.file('diary.csv', ['Date,Name,Year,Letterboxd URI,Rating,Rewatch,Tags,Watched Date', ...rows].join('\n'))
  await page.route('**/api/posters', async (route) => {
    const items = route.request().postDataJSON()
    if (items[0].title === undefined) await held
    return route.fulfill({
    json: items.map(({ title, year, id }) => {
      if (title !== undefined) {
        const n = Number(title.split(' ').at(-1))
        return { id: n + 1, poster: `https://image.tmdb.org/t/p/w342/m${n}.png`, genres: ['Drama'], language: 'en', average: 7, votes: 500, released: year }
      }
      return id <= fail ? null : { directors: [], runtime: 100, cast: [], countries: [], country: CODES[from(id - 1)] }
    }),
  })
  })
  await page.goto('/')
  await page.locator('input[type=file]').setInputFiles({ name: 'made-up.zip', mimeType: 'application/zip', buffer: await zip.generateAsync({ type: 'nodebuffer' }) })
  // Every film's details are in, or have failed, before the movie starts.
  await expect.poll(() => page.evaluate(() => Object.values(JSON.parse(localStorage.getItem('letterboxd-wrapped-films'))?.films ?? {}).filter((row) => row[9]).length)).toBe(held ? 0 : total - fail)
  await startMovie(page)
  await expect(page.locator('.progress')).toHaveAttribute('data-settled', 'true')
}

/** Presses Next until `id` is on screen, and returns the slides passed. */
async function goTo(page, id) {
  const passed = []
  for (let step = 0; step < 25; step += 1) {
    const at = await story(page).getAttribute('data-card')
    passed.push(at)
    if (at === id) return passed
    const label = await page.locator('.progress').getAttribute('aria-label')
    await button(page, 'Next').click()
    await expect(page.locator('.progress')).not.toHaveAttribute('aria-label', label)
    await expect(page.locator('.card')).toHaveCount(1)
  }
  return passed
}

/** The headline and every flag are inside the screen, clear of the bar, the buttons and one another. */
const problems = (page) => page.evaluate(() => {
  const box = (e) => e.getBoundingClientRect()
  const flags = [...document.querySelectorAll('.countries-row img')]
  const title = box(document.querySelector('.countries-title'))
  const top = box(document.querySelector('.progress')).bottom
  const bottom = Math.min(...[...document.querySelectorAll('.story-bottom button')].map((b) => box(b).top))
  const all = flags.map(box)
  return [
    title.top < top && 'headline under the bar',
    all.some((f) => f.left < 0 || f.right > innerWidth || f.top < title.bottom - 1 || f.bottom > bottom + 1) && 'a flag outside',
    all.some((a, i) => all.slice(i + 1).some((b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1)) && 'flags overlap',
    flags.some((f) => !f.complete || !f.naturalWidth) && 'a flag not loaded',
    flags.some((f) => box(f).width < 24) && 'a flag too small',
  ].filter(Boolean)
})

const sizes = (project) => (project === 'desktop' ? [[1440, 900]] : [[402, 700], [402, 620]])

for (const count of [2, 3, 7, 20, 35]) {
  test(`${count} countries fit, between the cinema and the persona`, async ({ page }, { project }) => {
    test.setTimeout(150_000)
    await page.setViewportSize({ width: sizes(project.name)[0][0], height: sizes(project.name)[0][1] })
    await open(page, count)
    await goTo(page, 'countries')
    await onCard(page, 'countries')
    await expect(page.getByRole('heading', { name: `Your films came from ${count} different countries` })).toBeVisible()
    await expect(page.locator('.countries-row img')).toHaveCount(count)
    await expect(page.getByRole('img', { name: /^United States, France/ })).toBeVisible()
    const areas = await page.locator('.countries-row img').evaluateAll((flags) => flags.map((f) => f.width * f.height))
    expect(areas[0]).toBeGreaterThanOrEqual(areas.at(-1))
    for (const [width, height] of sizes(project.name)) {
      await page.setViewportSize({ width, height })
      await page.waitForTimeout(1800)
      await expect.poll(() => problems(page), `${width}x${height}`).toEqual([])
      if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/c${count}-${width}x${height}.png` })
    }
    await button(page, 'Previous').click()
    await onCard(page, 'cinema')
    await button(page, 'Next').click()
    await onCard(page, 'countries')
    await button(page, 'Next').click()
    await onCard(page, 'type')
    await button(page, 'Previous').click()
    await onCard(page, 'countries')
    await expect(page.locator('.card[data-back]')).toHaveCount(1) // shown finished
    await expect(page.locator('.story-bottom [aria-disabled=true]')).toHaveCount(0)
    await expect(page.getByRole('heading', { name: `Your films came from ${count} different countries` })).toHaveCSS('opacity', '1')
  })
}

for (const [name, count, options] of [['one country', 1, {}], ['more than one film in ten failing', 3, { fail: 2 }], ['lookups not finished', 3, { held: new Promise(() => {}) }]]) {
  test(`${name} means no slide`, async ({ page }) => {
    test.setTimeout(150_000)
    await open(page, count, options)
    const passed = await goTo(page, 'type')
    expect(passed.slice(-2)).toEqual(['cinema', 'type'])
    expect(passed).not.toContain('countries')
  })
}

test('one failed lookup in fourteen is left out, and the slide still shows', async ({ page }) => {
  test.setTimeout(150_000)
  await open(page, 3, { fail: 1 })
  await goTo(page, 'countries')
  await onCard(page, 'countries')
  // Next comes on only once every flag is in.
  await ready(page)
  expect(await page.locator('.countries-row img').evaluateAll((flags) => flags.length > 1 && flags.every((f) => f.complete && f.naturalWidth > 0))).toBe(true)
})

test.describe('with reduced motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } })
  test('the slide is complete at once', async ({ page }) => {
    test.setTimeout(150_000)
    await open(page, 3)
    await goTo(page, 'countries')
    await expect(page.locator('.countries-wall')).toHaveCSS('animation-name', 'none')
    await expect(page.locator('.countries-title')).toHaveCSS('animation-name', 'none')
  })
})
