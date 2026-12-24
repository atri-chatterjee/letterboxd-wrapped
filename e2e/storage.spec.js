import JSZip from 'jszip'
import { button, expect, expectedCards, importZip, onCard, startMovie, story, test } from './helpers.js'

test('a reload keeps the import, also in the middle of the movie', async ({ page }) => {
  const [, second] = await expectedCards(await importZip(page))
  await page.reload()
  await startMovie(page)
  await button(page, 'Next').click()
  await onCard(page, second.id)
  await page.reload()
  await expect(button(page, 'Start the movie')).toBeVisible()
  await expect(button(page, 'Import')).toHaveCount(0)
})

test('"Use a different file" goes back to importing, and stays there', async ({ page }) => {
  await importZip(page)
  await startMovie(page)
  await expect(page.locator('.progress')).toHaveAttribute('data-settled', 'true')
  await button(page, 'Close').click()
  await button(page, 'Use a different file').click()
  const first = page.getByRole('link', { name: 'Get my data', exact: true })
  await expect(first).toBeVisible()
  await expect(story(page)).toHaveCount(0)
  await page.reload()
  await expect(first).toBeVisible()
})

const zipped = async (name, text) => new JSZip().file(name, text).generateAsync({ type: 'nodebuffer' })
const WRONG_FILES = [
  { what: 'a file that is no ZIP', name: 'notes.zip', make: () => Buffer.from('just some notes'), says: /couldn't be opened as a ZIP/ },
  { what: 'a ZIP without a diary', name: 'photos.zip', make: () => zipped('photo.txt', 'x'), says: /no diary\.csv/ },
  { what: 'another kind of CSV', name: 'shopping.csv', make: () => Buffer.from('Item,Count\nEggs,6\n'), says: /isn't a Letterboxd diary/ },
  { what: 'a diary without films', name: 'empty.zip', make: () => zipped('diary.csv', 'Name,Watched Date\n'), says: /no dated films/ },
]

for (const { what, name, make, says } of WRONG_FILES) {
  test(`explains ${what}`, async ({ page }) => {
    await page.goto('/')
    await page.locator('input[type=file]').setInputFiles({ name, mimeType: 'application/octet-stream', buffer: await make() })
    await expect(page.getByRole('status')).toHaveText(says)
    await expect(button(page, 'Import')).toBeEnabled()
  })
}
