import { readFile, writeFile } from 'node:fs/promises'
import JSZip from 'jszip'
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

test('the last page has no headline: the picture and its buttons sit in the middle', async ({ page }) => {
  await lastPage(page)
  await expect(page.getByRole('heading', { name: 'Your 2025 in film' })).toHaveCount(1)
  await expect(page.getByText('That was your')).toHaveCount(0)
  const sizes = [page.viewportSize(), ...[[1440, 900], [1650, 780], [390, 664], [402, 700], [402, 874], [402, 620], [844, 390]].map(([width, height]) => ({ width, height }))]
  for (const size of sizes) {
    await page.setViewportSize(size)
    await page.waitForTimeout(1200) // the black bars move to their new height
    const at = `${size.width}x${size.height}`
    const sheet = await page.locator('.one-sheet').boundingBox()
    const controls = await page.locator('.summary-actions button:visible, .summary-actions select').evaluateAll((all) => {
      const boxes = all.map((element) => element.getBoundingClientRect())
      return { left: Math.min(...boxes.map((b) => b.left)), right: Math.max(...boxes.map((b) => b.right)), top: Math.min(...boxes.map((b) => b.top)), bottom: Math.max(...boxes.map((b) => b.bottom)) }
    })
    expect(sheet.y, at).toBeGreaterThanOrEqual(0)
    expect(controls.right, at).toBeLessThanOrEqual(size.width)
    expect(controls.bottom, at).toBeLessThanOrEqual((await page.locator('.tmdb-credit').boundingBox()).y + 1)
    if (size.width > size.height) {
      expect(controls.left, at).toBeGreaterThan(sheet.x + sheet.width)
      expect(Math.abs((controls.top + controls.bottom) / 2 - (sheet.y + sheet.height / 2)), at).toBeLessThanOrEqual(3)
      expect(Math.abs((sheet.x + controls.right) / 2 - size.width / 2), at).toBeLessThanOrEqual(3)
    } else {
      expect(controls.top - sheet.y - sheet.height, at).toBeGreaterThan(0)
      expect(controls.top - sheet.y - sheet.height, at).toBeLessThanOrEqual(24)
    }
    // Both read at one moment: the picture can still be settling the width beside them.
    const [share, list] = await page.locator('.summary-actions .button, .year-select').evaluateAll((all) => all.map((element) => {
      const { x, width } = element.getBoundingClientRect()
      return [Math.round(x), Math.round(width)]
    }))
    expect(list, at).toEqual(share)
    if (process.env.SHOTS) {
      await expect(button(page, 'Share')).toBeEnabled({ timeout: 20_000 })
      await page.waitForTimeout(1200)
      await page.screenshot({ path: `${process.env.SHOTS}/${test.info().project.name}-last-${at}.png` })
    }
  }
})

/** A made-up year with March and June level, and Saturdays and Sundays. */
async function tiedDiary() {
  const zip = new JSZip()
  const rows = ['03-01', '03-02', '03-09', '06-07', '06-08', '06-14'].map((day, i) => `2025-${day},Made Up ${i},2025,https://boxd.it/s${i},4,,,2025-${day}`)
  zip.file('diary.csv', ['Date,Name,Year,Letterboxd URI,Rating,Rewatch,Tags,Watched Date', ...rows].join('\n'))
  return { name: 'made-up-export.zip', mimeType: 'application/zip', buffer: await zip.generateAsync({ type: 'nodebuffer' }) }
}

test('a tied month and day are both on the last page and in the picture, and said in full', async ({ page, isMobile }) => {
  if (isMobile) await page.setViewportSize({ width: 402, height: 700 })
  await page.goto('/')
  await page.locator('input[type=file]').setInputFiles(await tiedDiary())
  await startMovie(page)
  await closeToLastPage(page)
  await expect(button(page, 'Share')).toBeEnabled({ timeout: 20_000 })
  const picture = page.locator('.one-sheet img')
  await expect(picture).toHaveAttribute('alt', /Saturday and Sunday favorite day, March and June busiest month\./)
  // The longest values fit their half of the picture: at full size, or a little smaller, never cut short.
  const widths = await page.evaluate(async () => {
    await document.fonts.load('400 48px "Young Serif"', 'SepNovWedThuSeptemberWednesday&')
    const ctx = document.createElement('canvas').getContext('2d')
    ctx.font = '400 48px "Young Serif", serif' // the smallest fitText goes
    return ['Sep & Nov', 'Wed & Thu', 'Wednesday', 'September'].map((value) => ctx.measureText(value).width)
  })
  for (const width of widths) expect(width).toBeLessThanOrEqual(1080 / 2 - 72 - 24)
  if (process.env.SHOTS) {
    const at = isMobile ? '402x700' : '1440x900'
    await page.waitForTimeout(2000)
    await page.screenshot({ path: `${process.env.SHOTS}/last-${at}.png` })
    const data = await picture.evaluate(async (image) => [...new Uint8Array(await (await fetch(image.src)).arrayBuffer())])
    await writeFile(`${process.env.SHOTS}/picture-${at}.png`, Buffer.from(data))
  }
})
