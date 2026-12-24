import { button, expect, importZip, onCard, startMovie, story, test } from './helpers.js'

/** Films are numbered in the order asked; the first `each` are by Ada Longname, the rest by others, one each. */
async function fakeDirectors(page, { each = 2, photo = true } = {}) {
  const ids = new Map()
  const sent = []
  await page.route('**/api/posters', (route) => {
    const items = route.request().postDataJSON()
    sent.push(...items)
    return route.fulfill({
      json: items.map((item) => {
        if (item.title === undefined) {
          const director = item.id <= each
            ? { id: 1, name: 'Ada Bartholomew-Featherstonehaugh Longname', photo: photo ? 'https://image.tmdb.org/t/p/h632/ada.png' : null }
            : { id: 100 + item.id, name: `Other ${item.id}`, photo: null }
          return { directors: [director] }
        }
        if (!ids.has(item.title)) ids.set(item.title, ids.size + 1)
        return {
          poster: `https://image.tmdb.org/t/p/w342/${ids.size}_${ids.get(item.title)}.png`,
          genres: ['Drama'], language: 'en', average: 7, votes: 500, released: item.year, id: ids.get(item.title),
        }
      }),
    })
  })
  return sent
}

async function toDirector(page) {
  await startMovie(page)
  await expect(page.locator('.progress')).toHaveAttribute('data-settled', 'true')
  for (let i = 0; i < 16; i++) {
    const at = await story(page).getAttribute('data-card')
    if (at === 'director') return
    await button(page, 'Next').click()
    await expect(story(page)).not.toHaveAttribute('data-card', at)
  }
  throw new Error('No director card')
}

for (const each of [2, 12]) {
  test(`the director of the year, with ${each} films`, async ({ page }, info) => {
    const sent = await fakeDirectors(page, { each })
    await importZip(page)
    // Every film's directors are in before the story starts.
    await expect.poll(() => page.evaluate(() => Object.values(JSON.parse(localStorage.getItem('letterboxd-wrapped-films'))?.films ?? {}).filter((row) => row[9]).length)).toBeGreaterThanOrEqual(each)
    await toDirector(page)
    const card = page.locator('.card-director')
    await expect(card).toContainText('Your director of the year')
    await expect(card.getByRole('heading')).toHaveText(/Ada/)
    await expect(card).toContainText(`You watched ${each} films by them.`)
    await expect(card.locator('.director-photo')).toBeVisible()
    await expect(card.locator('.director-strip img')).toHaveCount(each)
    await page.waitForTimeout(2800) // the last line is in by then
    // Everything is inside the picture, above the bottom buttons.
    const bottom = (await button(page, 'Next').boundingBox()).y
    for (const part of ['.director-kicker', '.director-photo', '.director-marquee', '.director-strip', '.subtitle']) {
      const box = await card.locator(part).boundingBox()
      expect(box.y, part).toBeGreaterThanOrEqual(0)
      expect(box.y + box.height, part).toBeLessThanOrEqual(bottom + 1)
      expect(box.x + box.width, part).toBeLessThanOrEqual(page.viewportSize().width)
    }
    await page.screenshot({ path: info.outputPath(`director-${each}.png`) })
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${info.project.name}-${each}.png` })
    await button(page, 'Previous').click()
    await expect(story(page)).not.toHaveAttribute('data-card', 'director')
    await button(page, 'Next').click()
    await onCard(page, 'director')
    expect(sent.filter((item) => item.title === undefined).every((item) => Object.keys(item).join() === 'id')).toBe(true)
  })
}

test('no director card without a photo', async ({ page }) => {
  await fakeDirectors(page, { photo: false })
  await importZip(page)
  await startMovie(page)
  await expect(page.locator('.progress')).toHaveAttribute('data-settled', 'true')
  for (let i = 0; i < 16; i++) {
    const at = await story(page).getAttribute('data-card')
    expect(at).not.toBe('director')
    if (at === 'credits') return
    await button(page, 'Next').click()
    await expect(story(page)).not.toHaveAttribute('data-card', at)
  }
})

test.describe('with reduced motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } })
  test('the card is complete at once', async ({ page }) => {
    await fakeDirectors(page, { each: 6 })
    await importZip(page)
    await toDirector(page)
    await expect(page.locator('.director-strip li').last()).toHaveCSS('animation-name', 'none')
    await expect(page.locator('.director-marquee')).toHaveCSS('opacity', '1')
  })
})
