import { button, expect, importZip, startMovie, test } from './helpers.js'

test('outside Vercel nothing asks for the visit counter, and the console stays clean', async ({ page }) => {
  const asked = []
  const problems = []
  page.on('request', (request) => {
    if (/_vercel|vercel-scripts|insights|analytics/i.test(request.url())) asked.push(request.url())
  })
  page.on('console', (message) => {
    if (/Vercel|insights/i.test(message.text())) problems.push(message.text())
  })
  await importZip(page)
  await startMovie(page)
  await expect(button(page, 'Next')).toBeVisible()
  expect(await page.evaluate(() => [typeof window.va, document.querySelectorAll('script[src*="insights"]').length])).toEqual(['undefined', 0])
  expect(asked).toEqual([])
  expect(problems).toEqual([])
})
