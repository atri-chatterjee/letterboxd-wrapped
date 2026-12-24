import JSZip from 'jszip'
import { button, expect, onCard, startMovie, story, test } from './helpers.js'

const LONG = 'Bartholomew-Featherstonehaugh Maximiliana Longname'
const LONG_TITLE = 'The Extraordinarily Long and Winding Account of the Salt Orchard Keeper and Every Summer After'
// A is rated far above everyone, so it is the hottest take, and F alone is lowest.
const RATINGS = [5, 4.5, 4, 3.5, 3, 2.5]
const photo = (n) => `https://image.tmdb.org/t/p/h632/director${n}.png`

async function diary(title = (letter) => `Film ${letter}`) {
  const zip = new JSZip()
  // Ada has three of the films; the rest have a director each.
  const rows = [...'ABCDEF'].map((letter, i) => `2025-0${i + 1}-05,${title(letter)},2025,https://boxd.it/k${i},${RATINGS[i]},,,2025-0${i + 1}-05`)
  zip.file('diary.csv', ['Date,Name,Year,Letterboxd URI,Rating,Rewatch,Tags,Watched Date', ...rows].join('\n'))
  return { name: 'made-up-export.zip', mimeType: 'application/zip', buffer: await zip.generateAsync({ type: 'nodebuffer' }) }
}

/** Plays up to the guess slide, asking the question that comes after `last`. */
async function toQuestion(page, last, { title, name = (n) => ['Ada Ames', 'Bo Berg', 'Cy Cole', 'Di Dunn'][n] } = {}) {
  let films = 0
  await page.route('**/api/posters', (route) => route.fulfill({
    json: route.request().postDataJSON().map((item) => {
      if (item.title === undefined) {
        const n = Math.max(0, item.id - 3)
        return { directors: [{ id: 100 + n, name: name(n), photo: photo(n) }] }
      }
      films += 1
      return { poster: `https://image.tmdb.org/t/p/w342/${films}.png`, genres: ['Drama'], language: 'en', average: 7, votes: 500, released: item.year, id: films }
    }),
  }))
  await page.goto('/')
  await page.evaluate((kind) => localStorage.setItem('letterboxd-wrapped-asked', kind), last)
  await page.locator('input[type=file]').setInputFiles(await diary(title))
  // A new file starts afresh, so what was asked is set once it is in.
  await expect(button(page, 'Start the movie')).toBeVisible()
  await page.evaluate((kind) => localStorage.setItem('letterboxd-wrapped-asked', kind), last)
  await page.waitForTimeout(1500) // posters, then directors
  await startMovie(page)
  await expect(page.locator('.progress')).toHaveAttribute('data-settled', 'true')
  for (let i = 0; i < 20 && (await story(page).getAttribute('data-card')) !== 'guess'; i++) {
    const card = await story(page).getAttribute('data-card')
    await button(page, 'Next').click()
    await expect(story(page)).not.toHaveAttribute('data-card', card)
  }
  await onCard(page, 'guess')
  await page.waitForTimeout(1500)
}

const shot = async (page, name) => {
  const { width } = page.viewportSize()
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${name}-${width}.png` })
}

/** Nothing on the slide overlaps the result line, and the badge covers no name. */
const clear = (page) => page.locator('.card-guess').evaluate((card) => {
  const box = (e) => e.getBoundingClientRect()
  const apart = (a, b) => a.right <= b.left + 1 || b.right <= a.left + 1 || a.bottom <= b.top + 1 || b.bottom <= a.top + 1
  const line = box(card.querySelector('.guess-line'))
  const items = [...card.querySelectorAll('.guess-picture, .guess-name, .guess-tick, .guess-question')].map(box)
  // The outlines reach 7px past a picture.
  const rings = [...card.querySelectorAll('.guess-picture')].map((e) => { const r = box(e); return { left: r.left - 7, right: r.right + 7, top: r.top - 7, bottom: r.bottom + 7 } })
  const words = [...card.querySelectorAll('.guess-name, .guess-question')].map(box)
  const tick = card.querySelector('.guess-tick')
  return {
    result: items.every((item) => apart(item, line)),
    rings: rings.every((ring) => words.every((word) => apart(ring, word))),
    badge: !tick || [...card.querySelectorAll('.guess-name')].every((name) => apart(box(tick), box(name))),
    inside: [...items, line].every((item) => item.left >= 0 && item.right <= innerWidth && item.top >= 0 && item.bottom <= innerHeight),
  }
})
const CLEAR = { result: true, rings: true, badge: true, inside: true }

for (const [size, viewport] of [['as it comes', null], ['on its side', { width: 844, height: 390 }], ['on a small one on its side', { width: 667, height: 375 }]]) {
  test.describe(size, () => {
    if (viewport) test.use({ viewport })

    test('the director question shows photos with names, long ones too', async ({ page }) => {
      await toQuestion(page, 'date', { name: (n) => ['Ada', 'Bo', 'Cy', 'Di'][n] + ' ' + LONG })
      await expect(page.getByText('Which director did you watch the most?')).toBeVisible()
      await expect(page.locator('.guess-said')).toHaveText('Tap a director')
      const answer = page.getByRole('button', { name: `Ada ${LONG}`, exact: true })
      await expect(answer).toBeVisible()
      await expect(page.locator('.guess-name')).toHaveCount(3)
      for (const image of await page.locator('.guess-choices img').all()) await expect(image).toHaveAttribute('data-loaded', 'true')
      expect(await clear(page)).toEqual(CLEAR)
      await answer.click()
      await expect(page.locator('.guess-said')).toHaveText('Yes, you got it!')
      await page.waitForTimeout(500)
      expect(await clear(page)).toEqual(CLEAR)
    })

    test('the date and lowest questions fit with long titles', async ({ page }) => {
      await toQuestion(page, 'director', { title: (letter) => `${letter} ${LONG_TITLE}` })
      await expect(page.getByText('Which film did you rate the lowest?')).toBeVisible()
      await page.getByRole('button', { name: `F ${LONG_TITLE}`, exact: true }).click()
      await expect(page.locator('.guess-said')).toHaveText('Yes, you got it!')
      await page.waitForTimeout(500)
      expect(await clear(page)).toEqual(CLEAR)
    })
  })
}

for (const [kind, last, question] of [
  ['director', 'date', /^Which director/], ['date', 'hot-take', /^Which film did you watch on \w+ 5\?$/], ['lowest', 'director', /rate the lowest/],
]) {
  test(`the ${kind} question, before and after a pick`, async ({ page }) => {
    await toQuestion(page, last)
    await expect(page.locator('.guess-question')).toHaveText(question)
    await shot(page, `${kind}-before`)
    await page.locator('.guess-choices button').first().click()
    await page.waitForTimeout(600)
    await expect(page.locator('.guess-tick')).toBeVisible()
    await shot(page, `${kind}-after`)
  })
}

test.describe('the director question on its side, before and after a pick', () => {
  test.use({ viewport: { width: 844, height: 390 } })

  test('keeps the badge and the names apart', async ({ page }) => {
    await toQuestion(page, 'date')
    await shot(page, 'director-before')
    await page.locator('.guess-choices button').first().click()
    await page.waitForTimeout(600)
    expect(await clear(page)).toEqual(CLEAR)
    await shot(page, 'director-after')
  })
})
