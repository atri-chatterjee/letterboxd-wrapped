import JSZip from 'jszip'
import { button, expect, onCard, startMovie, test } from './helpers.js'

const LONG = 'The Extraordinarily Unhurried Afternoon of the Lighthouse Keeper Who Would Not Go Home'
// [title, your rating, TMDB's average out of 10]
const LOVED = [['Laundromat Hearts', 5, 5], ['Paper Comets', 3.5, 7], ['Night Ferry', 4, 7.6]]
const HATED = [['Brass Weather', 1, 8.2], ['Paper Comets', 3.5, 7], ['Night Ferry', 4, 7.6]]

/** Imports a made-up diary of these films, with a pretend lookup that gives their averages. */
async function play(page, films, { answers = true } = {}) {
  await page.route('**/api/posters', (route) => answers && route.fulfill({
    json: route.request().postDataJSON().map(({ title }) => ({
      poster: `https://image.tmdb.org/t/p/w342/${title.replace(/\W+/g, '_')}.png`,
      genres: ['Drama'], language: 'en', average: films.find(([name]) => name === title)[2], votes: 900,
    })),
  }))
  const zip = new JSZip()
  zip.file('diary.csv', ['Date,Name,Year,Letterboxd URI,Rating,Rewatch,Tags,Watched Date',
    ...films.map(([title, rating], i) => `2025-0${i + 1}-05,"${title}",2025,https://boxd.it/h${i},${rating},,,2025-0${i + 1}-05`)].join('\n'))
  await page.goto('/')
  await page.locator('input[type=file]').setInputFiles({ name: 'made-up-export.zip', mimeType: 'application/zip', buffer: await zip.generateAsync({ type: 'nodebuffer' }) })
  await startMovie(page)
}

/** Presses Next until the ratings slide is up. */
async function goToRatings(page) {
  const story = page.locator('.story')
  for (let i = 0; i < 10 && (await story.getAttribute('data-card')) !== 'ratings'; i += 1) await button(page, 'Next').click()
  await onCard(page, 'ratings')
}

/** Goes on from the ratings slide to the hottest take, past the guess slide that asks about it. */
async function goToHotTake(page) {
  await button(page, 'Next').click()
  await onCard(page, 'guess')
  await button(page, 'Next').click()
  await onCard(page, 'hot-take')
}

/** Whether everything on the slide is inside the picture, above the Previous and Next buttons, with no overlap. */
const fits = (page) => page.locator('.card-hot-take').evaluate((card) => {
  const parts = ['h2', '.poster', 'h3', 'dl', '.subtitle'].map((name) => card.querySelector(name).getBoundingClientRect())
  const bottom = document.querySelector('.story-bottom').getBoundingClientRect().top
  const inside = parts.every((box) => box.left >= 0 && box.right <= window.innerWidth && box.top >= 0 && box.bottom <= bottom)
  const apart = parts.every((a, i) => parts.slice(i + 1).every((b) => a.right <= b.left + 1 || b.right <= a.left + 1 || a.bottom <= b.top + 1 || b.bottom <= a.top + 1))
  return inside && apart
})

/** Seconds after the slide appears that its last animation ends. */
const lastEnd = (page) => page.locator('.card-hot-take').evaluate((card) =>
  Math.max(0, ...card.getAnimations({ subtree: true }).map((animation) => animation.effect.getComputedTiming().endTime)) / 1000)

test('shows the film you loved and others did not, between the ratings and the top five', async ({ page }) => {
  await play(page, LOVED)
  await goToRatings(page)
  await goToHotTake(page)
  const card = page.locator('.card-hot-take')
  await expect(card.getByRole('heading', { name: 'Your hottest take' })).toBeVisible()
  await expect(card.getByRole('heading', { name: 'Laundromat Hearts' })).toBeVisible()
  await expect(card.locator('dd [aria-hidden]')).toHaveText(['★★★★★', '★★½'])
  await expect(card.locator('.subtitle')).toHaveText('You loved it. Most people did not.')
  expect(await lastEnd(page)).toBeLessThan(2.5) // it is all there soon
  await expect.poll(() => fits(page)).toBe(true)
  await button(page, 'Next').click()
  await onCard(page, 'tickets')
  await button(page, 'Previous').click()
  await onCard(page, 'hot-take')
})

test('words it the other way round, and keeps a long title in place', async ({ page }) => {
  await play(page, [[LONG, 1, 8.2], ...HATED.slice(1)])
  await goToRatings(page)
  await goToHotTake(page)
  await expect(page.locator('.card-hot-take .subtitle')).toHaveText('Most people loved it. You did not.')
  await expect.poll(() => fits(page)).toBe(true)
})

test('stays until the viewer goes on', async ({ page }) => {
  await play(page, HATED)
  await goToRatings(page)
  await goToHotTake(page)
  await page.waitForTimeout(7000)
  await onCard(page, 'hot-take')
  await button(page, 'Next').click()
  await onCard(page, 'tickets')
})

test('is complete at once with reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await play(page, LOVED)
  await goToRatings(page)
  await goToHotTake(page)
  await expect(page.locator('.card-hot-take .subtitle')).toBeVisible()
  expect(await lastEnd(page)).toBe(0)
})

test('is left out when no rating differs by a star', async ({ page }) => {
  await play(page, [['Paper Comets', 3.5, 7], ['Night Ferry', 4, 7.6], ['Brass Weather', 4, 8.2]])
  await goToRatings(page)
  await button(page, 'Next').click()
  await onCard(page, 'tickets')
})

test('is passed over while the lookup has not answered', async ({ page }) => {
  await play(page, LOVED, { answers: false })
  await goToRatings(page)
  await button(page, 'Next').click()
  await onCard(page, 'top-films') // no posters yet, so no tickets either
})
