import { button, expect, test } from './helpers.js'

const DOWNLOAD = 'https://letterboxd.com/data/export/' // for computers
const SETTINGS = 'https://letterboxd.com/settings/data/' // for phones and tablets
const link = (page, name) => page.getByRole('link', { name, exact: true })
const box = async (locator) => locator.boundingBox()

// Stands in for Letterboxd, which the tests never reach.
test.beforeEach(async ({ page, context }) => {
  await context.route('https://letterboxd.com/**', (route) => route.fulfill({ contentType: 'text/html', body: 'pretend export' }))
  await page.goto('/')
  // The app can draw after the page has "loaded"; a file dropped before then has nothing to take it.
  await expect(link(page, 'Get my Wrapped')).toBeVisible()
})

async function opensExport(page, context, control, url) {
  const opened = context.waitForEvent('page')
  await control.click()
  const tab = await opened
  await expect(tab).toHaveURL(url)
  expect(await tab.evaluate(() => window.opener)).toBeNull()
  await tab.close()
  await expect(page).toHaveURL('/')
}

test('"Get my Wrapped" opens the export, and "Import" takes its place', async ({ page, context, isMobile }) => {
  const url = isMobile ? SETTINGS : DOWNLOAD
  const hint = page.getByText('On Letterboxd, tap “Export your data”.')
  await expect(hint).toBeHidden()
  await expect(button(page, 'Import')).toHaveCount(0)
  const before = await box(link(page, 'Get my Wrapped'))
  await opensExport(page, context, link(page, 'Get my Wrapped'), url)
  await expect(button(page, 'Import')).toBeFocused()
  await expect(hint).toBeVisible({ visible: isMobile })
  expect(await box(button(page, 'Import'))).toEqual(before)
  await page.reload()
  await expect(button(page, 'Import')).toBeVisible()
  await expect(hint).toBeVisible({ visible: isMobile })
  await opensExport(page, context, link(page, 'Get my data again'), url)
})

test('an iPad that says it is a Mac gets the settings page', async ({ page, context }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'userAgent', { get: () => 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605.1.15' })
    Object.defineProperty(navigator, 'maxTouchPoints', { get: () => 5 })
  })
  await page.reload()
  await opensExport(page, context, link(page, 'Get my Wrapped'), SETTINGS)
  await expect(page.getByText('On Letterboxd, tap “Export your data”.')).toBeVisible()
})

test('"I already have my data" goes to "Import" by keyboard', async ({ page }) => {
  await button(page, 'I already have my data').focus()
  await page.keyboard.press('Enter')
  await expect(button(page, 'Import')).toBeFocused()
  await expect(page.getByText('On Letterboxd, tap “Export your data”.')).toBeHidden()
})

test('a dropped file is taken from the moment the page shows', async ({ page }) => {
  // Asks as soon as the buttons are in the page, before anything else can run.
  await page.addInitScript(() => {
    new MutationObserver((_, watch) => {
      if (!document.querySelector('.lobby-actions')) return
      watch.disconnect()
      window.takenAtOnce = !window.dispatchEvent(new DragEvent('dragover', { cancelable: true }))
    }).observe(document, { childList: true, subtree: true })
  })
  await page.reload()
  await expect.poll(() => page.evaluate(() => window.takenAtOnce)).toBe(true)
})

// A file or a click can arrive as soon as the page shows, before React has run the page's first effects.
for (const way of ['dropped', 'chosen', 'asked for']) {
  test(`"Import" ${way} the moment the page shows is handled, and has the focus`, async ({ page }) => {
    const errors = []
    page.on('pageerror', (error) => errors.push(error.message))
    await page.addInitScript((way) => {
      new MutationObserver((_, watch) => {
        if (!document.querySelector('.lobby-actions')) return
        watch.disconnect()
        // "I already have my data", or a file that isn't a diary.
        if (way === 'asked for') return document.querySelector('.other-step').click()
        const data = new DataTransfer()
        data.items.add(new File(['Item,Count\nEggs,6\n'], 'shopping.csv', { type: 'text/csv' }))
        if (way === 'dropped') return window.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: data }))
        const input = document.querySelector('input[type=file]')
        input.files = data.files
        input.dispatchEvent(new Event('change', { bubbles: true }))
      }).observe(document, { childList: true, subtree: true })
    }, way)
    await page.reload()
    await expect(button(page, 'Import')).toBeFocused()
    if (way !== 'asked for') await expect(page.getByRole('status')).toHaveText(/isn't a Letterboxd diary/)
    expect(errors).toEqual([])
  })
}

test('a wrong file dropped on the first step leaves "Import" with the reason', async ({ page }) => {
  await page.evaluate(() => {
    const data = new DataTransfer()
    data.items.add(new File(['Item,Count\nEggs,6\n'], 'shopping.csv', { type: 'text/csv' }))
    for (const type of ['dragenter', 'dragover', 'drop']) window.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: data }))
  })
  await expect(page.getByRole('status')).toHaveText(/isn't a Letterboxd diary/)
  await expect(button(page, 'Import')).toBeEnabled()
})

const drag = (page, type) => page.evaluate((type) => {
  const data = new DataTransfer()
  data.items.add(new File(['x'], 'made-up.zip'))
  window.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: data }))
}, type)

test('a computer shows where to drop, on both steps; a phone does not', async ({ page, isMobile }) => {
  const hint = page.locator('.drop-hint')
  await expect(hint).toBeHidden()
  await drag(page, 'dragenter')
  if (isMobile) return expect(hint).toBeHidden()
  await expect(hint).toHaveText('Let go to open your export.')
  await expect(hint).toBeVisible()
  await drag(page, 'dragleave')
  await expect(hint).toBeHidden()

  const before = await box(link(page, 'Get my Wrapped'))
  await button(page, 'I already have my data').click()
  await expect(hint).toHaveText('or drop your ZIP here')
  await expect(hint).toBeVisible()
  expect(await box(button(page, 'Import'))).toEqual(before)
  await drag(page, 'dragenter')
  await expect(hint).toHaveText('Let go to open your export.')
})
