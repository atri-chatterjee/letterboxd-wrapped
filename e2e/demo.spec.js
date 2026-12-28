import { demoDiary } from '../src/demo/demoDiary.js'
import { button, expect, goNext, onCard, ready, story, test } from './helpers.js'

// The example asks the real lookup on the live site. Here a made-up one knows just enough about its films
// for every slide: who made the ones that matter, who is in three of them, and where they are from.
const films = [...new Map(demoDiary().entries.map((entry) => [entry.title, entry])).values()]
const PHOTO = 'https://image.tmdb.org/t/p/h632/made-up'
const person = (id, name) => ({ id, name, photo: `${PHOTO}${id}.jpg` })
const MIYAZAKI = ['My Neighbor Totoro', "Kiki's Delivery Service", 'Spirited Away', "Howl's Moving Castle", 'Ponyo']
const BIRD = ['The Iron Giant', 'Ratatouille', 'The Incredibles']
const HANKS = ['Toy Story', 'Toy Story 5', 'Big']
const ABROAD = { 'The Red Balloon': ['fr', 'FR'], 'Children of Heaven': ['fa', 'IR'], 'Spirited Away': ['ja', 'JP'], 'The Way Home': ['ko', 'KR'] }

function answer({ title, year, id }) {
  if (id !== undefined) {
    const film = films[id - 1]
    const director = MIYAZAKI.includes(film.title) ? person(1001, 'Hayao Miyazaki')
      : BIRD.includes(film.title) ? person(1002, 'Brad Bird') : person(2000 + id, `Made Up Director ${id}`)
    const cast = [HANKS.includes(film.title) ? person(3001, 'Tom Hanks') : person(4000 + id, `Made Up Actor ${id}`)]
    const country = ABROAD[film.title]?.[1] ?? 'US'
    return { directors: [director], runtime: 100, cast, countries: [country], special: false, country }
  }
  const at = films.findIndex((film) => film.title === title)
  return {
    poster: `https://image.tmdb.org/t/p/w342/${at}.png`,
    genres: ['Animation', 'Family'],
    language: ABROAD[title]?.[0] ?? 'en',
    average: title === 'The Lion King' ? 8.2 : films[at].rating * 2,
    votes: 500,
    released: year,
    id: at + 1,
  }
}

const SLIDES = ['opening', 'total', 'hours', 'month-day', 'streak', 'director', 'year-reviews', 'oldest', 'rewatches', 'cinema',
  'countries', 'type', 'guess', 'ratings', 'tickets', 'top-films', 'first-last', 'credits', 'summary']

// What a visitor's own diary leaves in the browser.
const SAVED = {
  'letterboxd-wrapped-types': '{"version":1,"years":{}}',
  'letterboxd-wrapped-asked': 'director',
  'letterboxd-wrapped-asked-date': '2025-03-01',
}
const DIARY = 'letterboxd-wrapped-diary'

const stored = (page) => page.evaluate(() => {
  const { 'letterboxd-wrapped-films': films, ...rest } = { ...localStorage } // the poster answers are shared
  return { ...rest, step: sessionStorage.getItem('letterboxd-wrapped-has-file') }
})

test.beforeEach(async ({ page }) => {
  await page.route('**/api/posters', (route) => route.fulfill({ json: route.request().postDataJSON().map(answer) }))
  await page.goto('/')
  await page.evaluate((saved) => Object.entries(saved).forEach(([key, value]) => localStorage.setItem(key, value)), SAVED)
  await button(page, 'I already have my data').click() // the second step of the import page
  await page.reload()
})

test('the example plays every slide and leaves what is saved alone', async ({ page }) => {
  const before = await stored(page)
  await button(page, 'See an example').click()
  await onCard(page, 'opening', { timeout: 15_000 })
  // As if another tab imported a diary while the example played.
  await page.evaluate((key) => localStorage.setItem(key, 'another tab'), DIARY)
  await expect(page.locator('.progress')).toHaveAttribute('data-settled', 'true')

  const seen = []
  for (;;) {
    const id = await story(page).getAttribute('data-card')
    await onCard(page, id)
    await expect(page.locator('.example-mark')).toBeVisible()
    seen.push(id)
    if (id === 'summary') break
    if (id === 'guess') await page.locator('.card button').first().click()
    await ready(page).catch(() => {}) // the tickets hold Next until goNext opens them
    await goNext(page)
    await expect(story(page)).not.toHaveAttribute('data-card', id, { timeout: 30_000 })
  }
  expect(seen).toEqual(SLIDES)

  await expect(button(page, 'Make yours')).toBeVisible()
  await expect(button(page, 'Play again')).toBeVisible()
  await expect(button(page, 'Share')).toHaveCount(0)
  await expect(button(page, 'Use a different file')).toHaveCount(0)
  await expect(page.getByRole('combobox')).toHaveCount(0)
  expect(await stored(page)).toEqual({ ...before, [DIARY]: 'another tab' })
  await button(page, 'Make yours').click()
  await expect(button(page, 'Import')).toBeVisible() // the step it was left on
  await expect(button(page, 'See an example')).toBeVisible()
})

test('a reload in the middle of the example goes back to the import page as it was', async ({ page }) => {
  const before = await stored(page)
  await button(page, 'See an example').click()
  await onCard(page, 'opening', { timeout: 15_000 })
  await page.reload()
  await expect(button(page, 'Import')).toBeVisible()
  expect(await stored(page)).toEqual(before)
})

test('the example diary is fetched only when asked for', async ({ page }) => {
  const asked = []
  page.on('request', (request) => asked.push(request.url()))
  await page.reload()
  await expect(button(page, 'See an example')).toBeVisible()
  await page.waitForLoadState('networkidle')
  expect(asked.filter((url) => /demoDiary/.test(url))).toEqual([])
  await button(page, 'See an example').click()
  await onCard(page, 'opening', { timeout: 15_000 })
  expect(asked.filter((url) => /demoDiary/.test(url))).toHaveLength(1)
})

for (const [width, height] of [[390, 664], [320, 568], [1440, 900], [1280, 500]]) {
  test(`the ticket covers nothing and moves nothing at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    // The longest thing the status line says.
    await page.locator('.lobby .subtitle span').evaluate((line) => (line.textContent = "That file couldn't be opened as a ZIP. Choose the export you downloaded from Letterboxd."))
    const boxes = () => page.evaluate(() => Object.fromEntries(['.example-ticket', '.lobby-title', '.drop-zone', '.other-step', '.subtitle span']
      .map((name) => [name, document.querySelector(name).getBoundingClientRect().toJSON()])))
    const { '.example-ticket': ticket, ...rest } = await boxes()
    expect(ticket.bottom).toBeLessThanOrEqual(height)
    for (const [name, box] of Object.entries(rest)) {
      const apart = box.right <= ticket.left || box.left >= ticket.right || box.bottom <= ticket.top || box.top >= ticket.bottom
      expect(apart, `the ticket is clear of ${name}`).toBe(true)
    }
    await page.addStyleTag({ content: '.example-ticket { display: none !important } .lobby .subtitle { translate: none !important }' })
    const without = await boxes()
    for (const name of ['.lobby-title', '.drop-zone', '.other-step']) expect(without[name].top).toBeCloseTo(rest[name].top, 0)
  })
}

test('the ticket is reached and pressed with the keyboard', async ({ page }) => {
  const ticket = button(page, 'See an example')
  for (let presses = 0; presses < 6 && !(await ticket.evaluate((element) => element === document.activeElement)); presses += 1) {
    await page.keyboard.press(test.info().project.name === 'phone' ? 'Alt+Tab' : 'Tab') // Safari tabs to buttons with Option
  }
  await expect(ticket).toBeFocused()
  expect(await ticket.evaluate((element) => getComputedStyle(element).outlineStyle)).toBe('solid')
  await page.keyboard.press('Enter')
  await onCard(page, 'opening', { timeout: 15_000 })
})
