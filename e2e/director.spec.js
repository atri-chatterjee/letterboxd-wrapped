import { button, expect, importZip, onCard, startMovie, story, test } from './helpers.js'

const PHOTOS = 'https://image.tmdb.org/t/p/h632'
const ADA = 'Ada Bartholomew-Featherstonehaugh Longname'
const THEO = 'Theophilus Vandersloot-Abernathy'
const HERS = ['Copper Harbor', 'Paper Lanterns']
const HIS = ['Salt and Static', 'Marigold Run', 'Ashfall Motel']

/** A drawn face, or poster, in a color of its own. */
const drawing = (url) => {
  const hue = [...url].reduce((sum, letter) => sum + letter.charCodeAt(0), 0) * 47 % 360
  const art = url.includes('/h632/')
    ? `<path d="M15 150Q15 95 50 95T85 150z" fill="hsl(${(hue + 150) % 360} 55% 40%)"/><circle cx="50" cy="62" r="27" fill="#d9a67c"/><path d="M22 60Q20 28 50 28T78 60Q62 40 22 60" fill="#2b1d17"/><circle cx="40" cy="64" r="3"/><circle cx="60" cy="64" r="3"/><path d="M41 76q9 7 18 0" stroke="#5a2a1a" stroke-width="3" fill="none"/>`
    : '<circle cx="68" cy="40" r="15" fill="#e8c36a"/><path d="M0 110L45 80L100 115V150H0z" fill="#000" opacity=".5"/>'
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 150" width="200" height="300"><rect width="100" height="150" fill="hsl(${hue} 35% 32%)"/>${art}</svg>`
}

/**
 * The pretend lookup. Ada directed HERS and Theo acts in HIS; everyone else is in one film.
 * `director` and `actor` are their photos' file names, or null for none.
 */
async function fakePeople(page, { director = 'ada', actor = 'theo', same = false, runtime = 100 } = {}) {
  const ids = new Map()
  const sent = []
  const photo = (name) => name && `${PHOTOS}/${name}.png`
  await page.route('https://image.tmdb.org/**', (route) => (route.request().url().includes('gone')
    ? route.fulfill({ status: 404, headers: { 'Access-Control-Allow-Origin': '*' } })
    : route.fulfill({ body: drawing(route.request().url()), contentType: 'image/svg+xml', headers: { 'Access-Control-Allow-Origin': '*' } })))
  await page.route('**/api/posters', (route) => {
    const items = route.request().postDataJSON()
    sent.push(...items)
    return route.fulfill({
      json: items.map((item) => {
        if (item.title === undefined) {
          const title = [...ids].find(([, id]) => id === item.id)[0]
          const ada = { id: 1, name: ADA, photo: photo(director) }
          const theo = same ? ada : { id: 2, name: THEO, photo: photo(actor) }
          return {
            directors: [HERS.includes(title) ? ada : { id: 100 + item.id, name: `Other ${item.id}`, photo: null }],
            cast: [HIS.includes(title) ? theo : { id: 200 + item.id, name: `Extra ${item.id}`, photo: null }],
            runtime,
            countries: ['US'],
          }
        }
        if (!ids.has(item.title)) ids.set(item.title, ids.size + 1)
        return {
          poster: `https://image.tmdb.org/t/p/w342/${ids.get(item.title)}.png`,
          genres: ['Drama'], language: 'en', average: 7, votes: 500, released: item.year, id: ids.get(item.title),
        }
      }),
    })
  })
  return sent
}

/** Goes to the slide, or to the credits, which follow its place. */
async function toPeople(page) {
  await importZip(page)
  // Every film's details are in before the story starts.
  await expect.poll(() => page.evaluate(() => Object.values(JSON.parse(localStorage.getItem('letterboxd-wrapped-films'))?.films ?? {}).filter((row) => row[9]).length)).toBeGreaterThanOrEqual(14)
  await startMovie(page)
  await expect(page.locator('.progress')).toHaveAttribute('data-settled', 'true')
  for (let i = 0; i < 20; i++) {
    const at = await story(page).getAttribute('data-card')
    if (at === 'director' || at === 'credits') return at
    await button(page, 'Next').click()
    await expect(story(page)).not.toHaveAttribute('data-card', at)
  }
  throw new Error('No credits')
}

/** Everything is inside the picture, and no name is cut or overflows its sign. */
async function expectInside(page) {
  const picture = await page.locator('.picture').boundingBox()
  for (const part of await page.locator('.people-title, .person-role, .person-photo, .person-name, .person-line').all()) {
    const box = await part.boundingBox()
    const which = await part.getAttribute('class')
    expect(box.y, which).toBeGreaterThanOrEqual(picture.y - 1)
    expect(box.y + box.height, which).toBeLessThanOrEqual(picture.y + picture.height + 1)
    expect(box.x, which).toBeGreaterThanOrEqual(0)
    expect(box.x + box.width, which).toBeLessThanOrEqual(page.viewportSize().width + 1)
    expect(await part.evaluate((element) => element.scrollWidth - element.clientWidth), which).toBeLessThanOrEqual(1)
  }
}

const shot = async (page, name) => {
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${test.info().project.name}-${name}.png` })
}

/** The slide as it ends up, checked at this size and on a phone's side. */
async function expectSlide(page, name, title, people) {
  const card = page.locator('.card-director')
  await expect(card.getByRole('heading')).toHaveText(title)
  await expect(card.locator('.person-name')).toHaveText(people.map(([who]) => who))
  await expect(card.locator('.person-line')).toHaveText(people.map(([, line]) => line))
  await expect(card.locator('.person-photo')).toHaveCount(people.length)
  for (const image of await card.locator('.person-photo').all()) {
    expect(await image.evaluate((element) => element.complete && element.naturalWidth)).toBeGreaterThan(0)
  }
  await page.waitForTimeout(2000)
  await expectInside(page)
  await shot(page, name)
  const size = page.viewportSize()
  for (const height of [390, 340]) {
    await page.setViewportSize({ width: 844, height })
    await page.waitForTimeout(1200) // the black bars move to their new height
    await expectInside(page)
    await shot(page, `${name}-side-${height}`)
  }
  await page.setViewportSize(size)
}

test('the director and the actor, side by side', async ({ page }) => {
  const sent = await fakePeople(page)
  expect(await toPeople(page)).toBe('director')
  await expectSlide(page, 'people', 'Your people of the year', [[ADA, '2 films'], [THEO, '3 films']])
  await expect(page.locator('.person-role')).toHaveText(['Director', 'Actor'])
  await button(page, 'Previous').click()
  await expect(story(page)).not.toHaveAttribute('data-card', 'director')
  await button(page, 'Next').click()
  await onCard(page, 'director')
  expect(sent.filter((item) => item.title === undefined).every((item) => Object.keys(item).join() === 'id')).toBe(true)
})

for (const [what, options, title, people] of [
  ['director', { actor: null }, 'Your director of the year', [[ADA, 'You watched 2 films by them.']]],
  ['actor', { director: null }, 'Your actor of the year', [[THEO, 'You watched 3 films with them.']]],
  ['broken', { actor: 'gone' }, 'Your director of the year', [[ADA, 'You watched 2 films by them.']]],
  ['same', { same: true }, 'Your director and actor', [[ADA, 'Directed 2 of your films. Acted in 3.']]],
]) {
  test(`one person on the slide: ${what}`, async ({ page }) => {
    await fakePeople(page, options)
    expect(await toPeople(page)).toBe('director')
    await expectSlide(page, `people-${what}`, title, people)
  })
}

test('no slide without a photo of either', async ({ page }) => {
  await fakePeople(page, { director: null, actor: 'gone' })
  expect(await toPeople(page)).toBe('credits')
})

test('the hours slide, drawn', async ({ page }) => {
  await fakePeople(page, { runtime: 400 })
  await toPeople(page)
  for (let i = 0; i < 8 && (await story(page).getAttribute('data-card')) !== 'hours'; i++) {
    const at = await story(page).getAttribute('data-card')
    await button(page, 'Next').click()
    await expect(story(page)).not.toHaveAttribute('data-card', at)
  }
  await onCard(page, 'hours')
  await page.waitForTimeout(2800)
  await shot(page, 'hours-drawn')
  await page.setViewportSize({ width: 844, height: 390 })
  await page.waitForTimeout(1200)
  await shot(page, 'hours-drawn-side')
})

test.describe('with reduced motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } })
  test('the slide is complete at once', async ({ page }) => {
    await fakePeople(page)
    expect(await toPeople(page)).toBe('director')
    await expect(page.locator('.person').last()).toHaveCSS('animation-name', 'none')
    await expect(page.locator('.person').last()).toHaveCSS('opacity', '1')
  })
})
