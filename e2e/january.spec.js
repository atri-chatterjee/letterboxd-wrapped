import JSZip from 'jszip'
import { button, closeToLastPage, expect, onCard, startMovie, story, test } from './helpers.js'

/** Three films in 2026 and one, so far, in 2027. */
async function diary() {
  const days = ['2026-03-05', '2026-07-12', '2026-12-30', '2027-01-01']
  const zip = new JSZip().file('diary.csv', ['Date,Name,Year,Letterboxd URI,Rating,Rewatch,Tags,Watched Date',
    ...days.map((day, i) => `${day},Made Up ${i},2020,https://boxd.it/j${i},4,,,${day}`)].join('\n'))
  return { name: 'made-up-export.zip', mimeType: 'application/zip', buffer: await zip.generateAsync({ type: 'nodebuffer' }) }
}
const opening = (page) => page.locator('.card-opening h2')

/**
 * Makes the page's today `date`. Only the date is changed: Playwright's fake clock also takes over the
 * timing of frames, which stalls slides.
 */
const today = (page, date) => page.addInitScript((first) => {
  const Real = Date
  const ahead = Number(sessionStorage.getItem('test-today') ?? first) - Real.now()
  window.Date = class extends Real {
    constructor(...parts) { super(...(parts.length ? parts : [Real.now() + ahead])) }
    static now() { return Real.now() + ahead }
  }
}, date.getTime())

test('in January the year before opens, for a new import and a saved diary, until February', async ({ page }) => {
  await today(page, new Date(2027, 0, 15, 12))
  await page.goto('/')
  await page.locator('input[type=file]').setInputFiles(await diary())
  await startMovie(page)
  await expect(opening(page)).toHaveText('2026')

  await page.reload() // the saved diary
  await startMovie(page)
  await expect(opening(page)).toHaveText('2026')

  // The new year is there to pick.
  await closeToLastPage(page)
  await page.getByRole('combobox', { name: 'Select a different year' }).selectOption('2027')
  await onCard(page, 'opening', { timeout: 15_000 })
  await expect(opening(page)).toHaveText('2027')

  await page.evaluate((time) => sessionStorage.setItem('test-today', time), new Date(2027, 1, 1, 0, 5).getTime())
  await page.reload()
  await startMovie(page)
  await expect(opening(page)).toHaveText('2027')
  await expect(story(page)).toBeVisible()
})

test('a new import in February opens the new year', async ({ page }) => {
  await today(page, new Date(2027, 1, 1, 12))
  await page.goto('/')
  await page.locator('input[type=file]').setInputFiles(await diary())
  await expect(button(page, 'Start the movie')).toBeVisible()
  await startMovie(page)
  await expect(opening(page)).toHaveText('2027')
})
