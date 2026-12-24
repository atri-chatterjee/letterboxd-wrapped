import { readFile } from 'node:fs/promises'
import { button, closeToLastPage, expect, importZip, onCard, startMovie, test } from './helpers.js'

const lastPage = async (page, options) => {
  await importZip(page, options)
  await startMovie(page)
  await closeToLastPage(page)
}
const yearSelect = (page) => page.getByRole('combobox', { name: 'Select a different year' })

test('Share gives the picture: a download on a computer, the share menu on a phone', async ({ page, isMobile }) => {
  if (isMobile) {
    await page.addInitScript(() => {
      Object.defineProperties(navigator, {
        canShare: { value: () => true },
        share: { value: async ({ files: [file] }) => { window.shared = { name: file.name, type: file.type, size: file.size } } },
      })
    })
  }
  await lastPage(page)
  await expect(button(page, 'Share')).toBeEnabled({ timeout: 20_000 })
  if (isMobile) {
    await button(page, 'Share').click()
    await expect.poll(() => page.evaluate(() => window.shared)).toMatchObject({ name: 'letterboxd-wrapped-2025.png', type: 'image/png' })
    expect((await page.evaluate(() => window.shared)).size).toBeGreaterThan(10_000)
  } else {
    const [download] = await Promise.all([page.waitForEvent('download'), button(page, 'Share').click()])
    expect(download.suggestedFilename()).toBe('letterboxd-wrapped-2025.png')
    const image = await readFile(await download.path())
    expect(image.subarray(1, 4).toString()).toBe('PNG')
    expect([image.readUInt32BE(16), image.readUInt32BE(20)]).toEqual([1080, 1920])
  }
})

test('Play again starts the same year over', async ({ page }) => {
  await lastPage(page)
  await button(page, 'Play again').click()
  await onCard(page, 'opening')
  await expect(page.locator('.card-opening')).toContainText('2025')
})

test('the year dropdown starts the other year', async ({ page }) => {
  await lastPage(page)
  await expect(yearSelect(page).locator('option:not([disabled])')).toHaveText(['2024'])
  await yearSelect(page).selectOption('2024')
  await onCard(page, 'opening', { timeout: 15_000 })
  await expect(page.locator('.card-opening')).toContainText('2024')
})

test('with only one year there is no dropdown', async ({ page }) => {
  await lastPage(page, { years: 1 })
  await expect(button(page, 'Play again')).toBeVisible()
  await expect(yearSelect(page)).toHaveCount(0)
})

test('the last page, and no other, says it is powered by TMDB, below everything else', async ({ page }) => {
  await importZip(page)
  await startMovie(page)
  const credit = page.locator('.tmdb-credit')
  await expect(credit).toHaveCount(0)
  await closeToLastPage(page)
  await expect(credit).toHaveText('Powered by')
  await expect(credit.getByRole('img', { name: 'TMDB' })).toBeVisible()
  await expect(credit.locator('a, button')).toHaveCount(0)
  const { y, height } = await credit.boundingBox()
  for (const above of [page.locator('.summary-actions'), page.locator('.one-sheet')]) {
    const box = await above.boundingBox()
    expect(box.y + box.height).toBeLessThanOrEqual(y)
  }
  expect(y + height).toBeLessThanOrEqual(page.viewportSize().height)
})
