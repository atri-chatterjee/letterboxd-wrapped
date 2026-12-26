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

/** Presses Next until the slide with the average rating and the hottest take is up, past the guess slide. */
async function goToSlide(page) {
  const story = page.locator('.story')
  for (let i = 0; i < 10 && (await story.getAttribute('data-card')) !== 'ratings'; i += 1) await button(page, 'Next').click()
  await onCard(page, 'ratings')
}

/** Whether everything on the slide is inside the picture, above the Previous and Next buttons, with no overlap. */
const fits = (page) => page.locator('.card-ratings').evaluate((card) => {
  const parts = [...card.querySelectorAll('h2, .ratings, .poster, dl, .subtitle')].map((part) => part.getBoundingClientRect())
  const bottom = document.querySelector('.story-bottom').getBoundingClientRect().top
  const inside = parts.every((box) => box.left >= 0 && box.right <= window.innerWidth && box.top >= 0 && box.bottom <= bottom)
  const apart = parts.every((a, i) => parts.slice(i + 1).every((b) => a.right <= b.left + 1 || b.right <= a.left + 1 || a.bottom <= b.top + 1 || b.bottom <= a.top + 1))
  return inside && apart
})

/** When each of the card's arrivals is set to end, in seconds, read from its styles, so a slow computer can't miss one. */
const ends = (page) => page.locator('.card-ratings').evaluate((card) => [...card.querySelectorAll('*')].flatMap((part) => {
  const { animationName, animationDelay, animationDuration } = getComputedStyle(part)
  return /^(arrive|rise)/.test(animationName) ? [parseFloat(animationDelay) + parseFloat(animationDuration)] : []
}))

test('shows the average rating, then the film you loved and others did not', async ({ page }) => {
  await play(page, LOVED)
  await goToSlide(page)
  const card = page.locator('.card-ratings')
  await expect(card.getByRole('heading', { name: '4.17 stars' })).toBeVisible()
  await expect(card.getByRole('heading', { name: 'Laundromat Hearts' })).toBeVisible()
  await expect(card.locator('dd [aria-hidden]')).toHaveText(['★★★★★', '★★½'])
  await expect(card.locator('.subtitle')).toHaveText(['Your average rating.', 'Your hottest take.'])
  expect(Math.max(...await ends(page))).toBeLessThan(2) // it is all there soon
  await expect.poll(() => fits(page)).toBe(true)
  await button(page, 'Next').click()
  await onCard(page, 'tickets')
  await expect(page.locator('.card-tickets')).toHaveCount(1) // the slide before has faded out
  await button(page, 'Previous').click()
  await onCard(page, 'ratings')
  await expect(page.locator('.card-ratings')).toHaveCount(1)
  // Gone back to, each arrival is set to have ended long ago: it is simply there.
  expect((await ends(page)).filter((end) => end > 0)).toEqual([])
})

test('keeps a long title in place', async ({ page }) => {
  await play(page, [[LONG, 1, 8.2], ...HATED.slice(1)])
  await goToSlide(page)
  await expect(page.locator('.card-ratings').getByRole('heading', { name: LONG })).toBeVisible()
  await expect.poll(() => fits(page)).toBe(true)
})

test('stays until the viewer goes on', async ({ page }) => {
  await play(page, HATED)
  await goToSlide(page)
  await page.waitForTimeout(7000)
  await onCard(page, 'ratings')
  await button(page, 'Next').click()
  await onCard(page, 'tickets')
})

test('is complete at once with reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await play(page, LOVED)
  await goToSlide(page)
  await expect(page.locator('.card-ratings .subtitle')).toHaveCount(2)
  expect(await ends(page)).toEqual([])
})

test('has the average alone when no rating differs by a star', async ({ page }) => {
  await play(page, [['Paper Comets', 3.5, 7], ['Night Ferry', 4, 7.6], ['Brass Weather', 4, 8.2]])
  await goToSlide(page)
  await expect(page.locator('.card-ratings section')).toHaveCount(1)
  await expect.poll(() => fits(page)).toBe(true)
})

test('has the average alone while the lookup has not answered', async ({ page }) => {
  await play(page, LOVED, { answers: false })
  await goToSlide(page)
  await expect(page.locator('.card-ratings section')).toHaveCount(1)
  await button(page, 'Next').click()
  await onCard(page, 'top-films') // no posters yet, so no tickets either
})
