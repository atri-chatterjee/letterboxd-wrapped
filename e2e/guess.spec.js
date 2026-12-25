import JSZip from 'jszip'
import { button, closeToLastPage, expect, expectedCards, onCard, startMovie, story, test } from './helpers.js'

const choice = (page, name) => page.locator('.guess-choices button', { has: page.locator(`.poster-title:text-is("${name}")`) })
const result = (page) => page.locator('.guess-said')

// Six films a year, a day or more apart: F is the hottest take, B the number 1 and A the first.
const RATINGS = [4.5, 5, 4, 3.5, 3, 1]
const RIGHT = 'Film F 2025' // a diary's first year asks the hottest take

async function makeDiary(years = [2025], name = (letter, year) => `Film ${letter} ${year}`, ratings = RATINGS) {
  const zip = new JSZip()
  const rows = years.flatMap((year) => [...'ABCDEF'].map((letter, i) =>
    `${year}-0${i + 1}-05,${name(letter, year)},${year},https://boxd.it/g${year}${i},${ratings[i]},,,${year}-0${i + 1}-05`))
  zip.file('diary.csv', ['Date,Name,Year,Letterboxd URI,Rating,Rewatch,Tags,Watched Date', ...rows].join('\n'))
  return { name: 'made-up-export.zip', mimeType: 'application/zip', buffer: await zip.generateAsync({ type: 'nodebuffer' }) }
}

async function importFile(page, file) {
  await page.goto('/')
  await page.locator('input[type=file]').setInputFiles(file)
  await expect(button(page, 'Start the movie')).toBeVisible()
  return file
}
const importDiary = async (page, ...args) => importFile(page, await makeDiary(...args))

/** Goes on to the guess slide and returns the cards from there on. */
async function toGuess(page, file) {
  const cards = await expectedCards(file)
  const at = cards.findIndex(({ id }) => id === 'guess')
  expect(at).toBeGreaterThan(0)
  await startMovie(page)
  for (const { id } of cards.slice(1, at + 1)) {
    await button(page, 'Next').click()
    await onCard(page, id)
  }
  return cards.slice(at)
}
const wrongChoice = (page) => page.locator('.guess-choices button').filter({ hasNotText: RIGHT }).first()
const LONGER_THAN_IT_USED_TO_STAY = 9000

test('a right guess is marked and stays until the viewer goes on', async ({ page }) => {
  const [, next] = await toGuess(page, await importDiary(page))
  expect(next.id).toBe('ratings')
  await expect(page.getByRole('heading', { name: 'Guess first' })).toBeVisible()
  await expect(result(page)).toHaveText('Tap a poster')
  await expect(page.locator('.guess-choices button')).toHaveCount(3)
  await choice(page, RIGHT).click()
  await expect(result(page)).toHaveText('Yes, you got it!')
  await expect(choice(page, RIGHT)).toHaveAccessibleName(`${RIGHT}, your guess, the answer`)
  await page.waitForTimeout(LONGER_THAN_IT_USED_TO_STAY)
  await onCard(page, 'guess')
  await expect(result(page)).toHaveText('Yes, you got it!')
  await button(page, 'Next').click()
  await onCard(page, 'ratings')
})

test('a wrong guess shows the answer, and a second tap changes nothing', async ({ page }) => {
  await toGuess(page, await importDiary(page))
  const wrong = wrongChoice(page)
  await wrong.click()
  await expect(result(page)).toHaveText(`Good guess, but it was ${RIGHT}.`)
  await expect(choice(page, RIGHT)).toHaveAttribute('data-mark', 'right')
  await choice(page, RIGHT).click({ force: true })
  await expect(result(page)).toHaveText(`Good guess, but it was ${RIGHT}.`)
  await expect(wrong).toHaveAttribute('data-picked', 'true')
  await expect(choice(page, RIGHT)).not.toHaveAttribute('data-picked')
  await onCard(page, 'guess')
})

test('a click leaves only the answer\'s outline, and the keyboard keeps its focus ring', async ({ page, isMobile }) => {
  await toGuess(page, await importDiary(page))
  if (!isMobile) { // WebKit shows no ring for focus moved by a script
    await page.keyboard.press('Shift')
    await choice(page, RIGHT).focus()
    await expect(choice(page, RIGHT)).toHaveCSS('outline-style', 'solid')
  }
  await choice(page, RIGHT).click()
  await expect(choice(page, RIGHT)).not.toBeFocused()
  await expect(choice(page, RIGHT).locator('.poster')).toHaveCSS('outline-color', 'rgb(0, 172, 28)')
})

test('Next goes on without a guess, and going back starts fresh', async ({ page }) => {
  await toGuess(page, await importDiary(page))
  await button(page, 'Next').click()
  await onCard(page, 'ratings')
  await button(page, 'Previous').click()
  await onCard(page, 'guess')
  await choice(page, RIGHT).click()
  await button(page, 'Next').click()
  await onCard(page, 'ratings')
  await button(page, 'Previous').click()
  await onCard(page, 'guess')
  await expect(result(page)).not.toHaveText('Tap a poster')
  await expect(page.locator('.guess-choices [data-picked]')).toHaveCount(1)
})

test('a poster works from the keyboard, and a click that misses the posters does nothing', async ({ page }) => {
  await toGuess(page, await importDiary(page))
  const { width, height } = page.viewportSize()
  const miss = async () => {
    for (const x of [8, width / 2, width - 8]) await page.mouse.click(x, height - height / 4)
    await page.waitForTimeout(600) // longer than a slide takes to change
    await onCard(page, 'guess')
  }
  await miss()
  await expect(result(page)).toHaveText('Tap a poster')
  await choice(page, RIGHT).focus()
  await page.keyboard.press('Space')
  await expect(result(page)).toHaveText('Yes, you got it!')
  await miss()
  await button(page, 'Next').click()
  await onCard(page, 'ratings')
})

test('three years of a diary get three different questions, each before its answer', async ({ page }) => {
  const file = await importDiary(page, [2024, 2025, 2026])
  const asked = [
    [2026, 'What was your first film of 2026?', 'first-last', 'Film A 2026'],
    [2025, /^Which film did you watch on \w+ 5\?$/, null, null], // right after the streak's place, whatever slide that leaves next
    [2024, 'Which film did you disagree with everyone on?', 'ratings', 'Film F 2024'],
  ]
  for (const [year, question, next, answer] of asked) {
    if (year === 2026) await startMovie(page)
    else {
      await closeToLastPage(page)
      // Left as if the one before this year's turn had just been asked.
      await page.evaluate((kind) => localStorage.setItem('letterboxd-wrapped-asked', kind), year === 2025 ? 'hot-take' : 'first')
      await page.getByRole('combobox').selectOption(String(year))
      await onCard(page, 'opening', { timeout: 15_000 })
    }
    await expect(page.locator('.progress')).toHaveAttribute('data-settled', 'true')
    const cards = await expectedCards(file, { year })
    expect(cards.filter(({ id }) => id === 'guess')).toHaveLength(1)
    for (const { id } of cards.slice(1, cards.findIndex(({ id }) => id === 'guess') + 1)) {
      await button(page, 'Next').click()
      await onCard(page, id)
    }
    await expect(page.getByText(question)).toBeVisible()
    // Each film was watched on the 5th of its own month, so the question names the answer.
    const month = ['January', 'February', 'March', 'April', 'May', 'June']
    const right = answer ?? `Film ${'ABCDEF'[month.indexOf((await page.locator('.guess-question').textContent()).split(' ').at(-2))]} ${year}`
    await choice(page, right).click()
    await expect(result(page)).toHaveText('Yes, you got it!')
    await button(page, 'Next').click()
    await onCard(page, next ?? cards[cards.findIndex(({ id }) => id === 'guess') + 1].id)
  }
})

test('Play again and a reload each ask the next question', async ({ page }) => {
  await importDiary(page)
  const asked = () => page.evaluate(() => localStorage.getItem('letterboxd-wrapped-asked'))
  const toSlide = async () => {
    await expect(page.locator('.progress')).toHaveAttribute('data-settled', 'true')
    expect(await walk(page, 'summary')).toBe('guess')
    await onCard(page, 'guess')
  }
  const question = () => page.locator('.guess-question').textContent()
  await startMovie(page)
  expect(await asked()).toBeNull() // not used up before its slide
  await toSlide()
  const first = await question()
  expect(await asked()).toBe('hot-take')
  await button(page, 'Next').click()
  await button(page, 'Previous').click()
  await onCard(page, 'guess')
  expect(await question(), 'the same within one play').toBe(first)

  await closeToLastPage(page)
  await button(page, 'Play again').click()
  await onCard(page, 'opening')
  await toSlide()
  expect(await question()).toMatch(/^Which film did you watch on /)

  await page.reload()
  await startMovie(page)
  await toSlide()
  expect(await question()).toBe('What was your first film of 2025?')

  await closeToLastPage(page)
  await button(page, 'Use a different file').click()
  expect(await asked()).toBeNull()
})

/** A lookup that answers only once `release` is called, and can call some films TV shows. */
async function heldLookup(page, shows = []) {
  let release
  const released = new Promise((resolve) => (release = resolve))
  await page.route('**/api/posters', async (route) => {
    await released
    await route.fulfill({ json: route.request().postDataJSON().map(({ title, year }) => ({
      poster: `https://image.tmdb.org/t/p/w342/${title.replace(/\W+/g, '_')}.png`,
      genres: ['Drama'], language: 'en', average: 7, votes: 500, released: year,
      ...(shows.includes(title) && { isShow: true }),
    })) })
  })
  return release
}

/** Starts the movie and moves to the second slide, which settles the slides with no posters in. */
async function settleEarly(page) {
  await startMovie(page)
  await button(page, 'Next').click()
  await onCard(page, 'total')
  await expect(page.locator('.progress')).toHaveAttribute('data-settled', 'true')
}

/** Presses `name` until the guess slide, or `stop`. */
async function walk(page, stop, name = 'Next') {
  for (let i = 0; i < 20; i++) {
    const card = await story(page).getAttribute('data-card')
    if (card === 'guess' || card === stop) return card
    await button(page, name).click()
    await expect(story(page)).not.toHaveAttribute('data-card', card)
  }
}

const posterArrives = (page) => page.waitForResponse('https://image.tmdb.org/**')

async function arrive(page, release) {
  const arrived = posterArrives(page)
  release()
  await arrived
  await page.waitForTimeout(500)
}

test('posters that arrive after the start still bring the slide', async ({ page }) => {
  const release = await heldLookup(page)
  await importDiary(page)
  await settleEarly(page)
  await arrive(page, release)
  expect(await walk(page, 'first-last')).toBe('guess')
  await expect(page.locator('.guess-choices img')).toHaveCount(3)
})

test('a question that is not in when due does not come back once its answer has been seen', async ({ page }) => {
  const release = await heldLookup(page)
  await importDiary(page)
  await settleEarly(page)
  expect(await walk(page, 'first-last')).toBe('first-last')
  const segments = await page.locator('.segment').count()
  await arrive(page, release)
  const back = []
  for (let i = 0; i < 20 && back.at(-2) !== 'ratings'; i++) {
    const card = await story(page).getAttribute('data-card')
    await button(page, 'Previous').click()
    await expect(story(page)).not.toHaveAttribute('data-card', card)
    back.push(await story(page).getAttribute('data-card'))
  }
  expect(back).toContain('ratings')
  expect(back).not.toContain('guess')
  expect(await page.locator('.segment').count()).toBeLessThanOrEqual(segments)
})

test('a TV series found late is never a choice', async ({ page }) => {
  const release = await heldLookup(page, [RIGHT])
  await importDiary(page)
  await settleEarly(page)
  await arrive(page, release)
  if (await walk(page, 'first-last') === 'guess') await expect(choice(page, RIGHT)).toHaveCount(0)
})

test('a long title in the result moves nothing', async ({ page }) => {
  const long = 'The Extraordinarily Long and Winding Account of the Salt Orchard Keeper and Every Summer After'
  const file = await importDiary(page, [2025], (letter, year) => (letter === 'F' ? long : `Film ${letter} ${year}`))
  await toGuess(page, file)
  await page.waitForTimeout(1500)
  const places = () => page.locator('.guess-title, .guess-choices button, .guess-line').evaluateAll((all) => all.map((one) => one.getBoundingClientRect().top))
  const before = await places()
  await page.locator('.guess-choices button:not([aria-label^="The Extraordinarily"])').first().click()
  await expect(result(page)).toContainText('Good guess, but it was The Extraordinarily')
  expect(await places()).toEqual(before)
})

test.describe('on a phone on its side', () => {
  test.use({ viewport: { width: 844, height: 390 } })

  test('the answer badge and the outlines stay clear of the result', async ({ page }) => {
    await toGuess(page, await importDiary(page))
    await wrongChoice(page).click()
    await expect(result(page)).toContainText('Good guess')
    const bottom = async (locator) => (await locator.boundingBox()).y + (await locator.boundingBox()).height
    const line = (await result(page).boundingBox()).y
    expect(await bottom(page.locator('.guess-tick'))).toBeLessThanOrEqual(line)
    for (const poster of ['[data-picked] .poster', '[data-mark=right] .poster']) {
      expect(await bottom(page.locator(`.guess-choices ${poster}`)) + 7, poster).toBeLessThanOrEqual(line) // its outline
    }
  })
})
