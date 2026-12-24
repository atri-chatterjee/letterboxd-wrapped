import { afterEach, describe, expect, it, vi } from 'vitest'
import { clearAsked, loadAsked, saveAsked } from '../src/data/savedGuess.js'
import { withPosters } from '../src/data/posters.js'
import { getStats } from '../src/stats/getStats.js'
import { getCards, getUnready } from '../src/story/cards.js'
import { getCardText } from '../src/story/cardText.js'
import { chooseGuess, getGuess, KINDS, stillHolds } from '../src/story/guess.js'
import { movePosition } from '../src/story/usePlayback.js'
import { diary } from './helpers.js'

/** Rows of one year: ratings 5 down to 2.5, a day or more apart, so there is no streak. */
const rows = (year) => ['A', 'B', 'C', 'D', 'E', 'F'].map((title, i) =>
  [`${year}-0${i + 1}-05`, `${title} ${year}`, `${year}`, String([4.5, 5, 4, 3.5, 3, 1][i])])

/** Every film: a poster and an average of 7 (3.5 stars), except as `more` says by title. */
const answers = (entries, more = {}) => Object.fromEntries(entries.map((entry) => [entry.filmKey,
  { poster: `${entry.title}.jpg`, genres: [], average: 7, votes: 500, released: entry.year, ...more[entry.title] }]))

function statsFor(list, { year = 2026, more, posters } = {}) {
  const entries = diary(list)
  return withPosters(getStats(entries, year), posters ?? answers(entries, more))
}
const titles = (guess) => guess.choices.map(({ title }) => title)
const answerOf = (guess) => titles(guess)[guess.answer]
const wrongOf = (guess) => titles(guess).filter((_, i) => i !== guess.answer)
const ids = (stats) => getCards(stats).map(({ id }) => id)
const three = [...rows(2024), ...rows(2025), ...rows(2026)]

// F is rated lowest and is the hottest take. With this, A is the hottest take and F stays the lowest.
const APART = { 'A 2026': { average: 1 } }
const day = (film) => film.watchedDate

describe('the questions', () => {
  const stats = statsFor(rows(2026), { more: APART })

  it('asks the hottest take, against clearly smaller gaps', () => {
    const guess = getGuess(stats, 'hot-take')
    expect(answerOf(guess)).toBe('A 2026')
    for (const title of wrongOf(guess)) expect(['B 2026', 'C 2026', 'D 2026', 'E 2026', 'F 2026']).toContain(title)
  })
  it('asks the first film, against ones watched later, but not the last', () => {
    const guess = getGuess(stats, 'first')
    expect(answerOf(guess)).toBe(stats.firstFilm.title)
    expect(wrongOf(guess)).not.toContain(stats.lastFilm.title)
  })
  it('asks the lowest rated, against the lowest of the rest', () => {
    const guess = getGuess(stats, 'lowest')
    expect(answerOf(guess)).toBe('F 2026')
    expect(wrongOf(guess).toSorted()).toEqual(['D 2026', 'E 2026']) // 3.5 and 3 stars, not the favorites
  })
  it('asks about a day with one film that the story does not name, and another day next time', () => {
    const seen = []
    let last = null
    for (let play = 0; play < 4; play++) {
      const guess = getGuess(stats, 'date', last)
      const watched = stats.credits.filter((film) => day(film) === guess.date)
      expect(watched.map((film) => film.title)).toEqual([answerOf(guess)])
      expect(getGuess(stats, 'date', last)).toEqual(guess) // fixed within a play
      seen.push((last = guess.date))
    }
    expect(seen.toSorted()).toEqual(['2026-02-05', '2026-03-05', '2026-04-05', '2026-05-05']) // not the first or last film's
  })
  it('never offers as wrong a film also watched on that day, or a day with two films', () => {
    const twice = [...rows(2026), ['2026-02-05', 'B 2026 again', '2026', '3'], ['2026-07-01', 'C 2026', '2026', '4']]
    const value = statsFor(twice)
    let last = null
    for (let play = 0; play < 8; play++) {
      const guess = getGuess(value, 'date', last)
      last = guess.date
      expect(guess.date).not.toBe('2026-02-05')
      const then = value.credits.filter((film) => day(film) === guess.date).map((film) => film.title)
      for (const title of wrongOf(guess)) expect(then).not.toContain(title)
    }
  })
  it('asks the director the lookup settled on, by name', () => {
    const face = (name) => ({ name, photo: `${name}.jpg` })
    const directorQuiz = { answer: face('Ada'), wrong: [face('Bo'), face('Cy')] }
    const guess = getGuess({ ...stats, directorQuiz }, 'director')
    expect(answerOf(guess)).toBe('Ada')
    expect(wrongOf(guess).toSorted()).toEqual(['Bo', 'Cy'])
    expect(stillHolds({ ...stats, directorQuiz }, guess)).toBe(true)
    expect(stillHolds({ ...stats, directorQuiz: null }, guess)).toBe(false)
    expect(getGuess(stats, 'director')).toBeNull()
  })
  it('words them', () => {
    const director = { answer: { name: 'Ada', photo: 'a' }, wrong: [{ name: 'Bo', photo: 'b' }, { name: 'Cy', photo: 'c' }] }
    const text = (kind) => getCardText('guess', { ...stats, guess: getGuess({ ...stats, directorQuiz: director }, kind) }).question
    expect(KINDS.map(text)).toEqual(['Which film did you disagree with everyone on?', expect.stringMatching(/^Which film did you watch on [A-Z][a-z]+ 5\?$/),
      'Which director did you watch the most?', 'Which film did you rate the lowest?', 'What was your first film of 2026?'])
  })
})

describe('which question a year gets', () => {
  it('takes turns over the years of a diary, passing what a year cannot be asked', () => {
    const many = [2024, 2025, 2026, 2027, 2028, 2029].flatMap(rows)
    const asked = [2024, 2025, 2026, 2027, 2028, 2029].map((year) => chooseGuess(statsFor(many, { year })))
    // No director lookup here, and the lowest rated film is also the hottest take.
    expect(asked).toEqual(['hot-take', 'date', 'first', 'first', 'first', 'hot-take'])
  })
  it('lists one guess card, in its place', () => {
    for (const [year, next] of [[2024, 'hot-take'], [2025, 'ratings'], [2026, 'first-last']]) {
      const list = ids(statsFor(three, { year }))
      expect(list.filter((id) => id === 'guess')).toHaveLength(1)
      expect(list[list.indexOf('guess') + 1]).toBe(next)
    }
  })
  it('gives way when a question is not fair', () => {
    // No gap of a star anywhere: no hottest take.
    const agree = Object.fromEntries(rows(2026).map(([, title, , rating]) => [title, { average: Number(rating) * 2 }]))
    expect(chooseGuess(statsFor(rows(2026), { more: agree }))).toBe('date')
    // The lowest rated film is also the hottest take, which its slide is about to show.
    expect(getGuess(statsFor(rows(2026)), 'lowest')).toBeNull()
    // Two films level at the bottom.
    const level = rows(2026).map(([date, title, year, rating], i) => [date, title, year, i > 3 ? '1' : rating])
    expect(getGuess(statsFor(level, { more: APART }), 'lowest')).toBeNull()
    // The first film is in the streak, which shows it with its date.
    const streak = [['2026-01-01', 'X'], ['2026-01-02', 'Y'], ...rows(2026).slice(1)]
    expect(getGuess(statsFor(streak), 'first')).toBeNull()
  })
  it('wants two wrong answers with posters, and never a TV show', () => {
    const bare = { poster: null }
    const short = rows(2026).slice(0, 4) // A first, D last: B and C can be wrong
    expect(getGuess(statsFor(short), 'first')).not.toBeNull()
    expect(getGuess(statsFor(short, { more: { 'B 2026': bare } }), 'first')).toBeNull()
    expect(getGuess(statsFor(short, { more: { 'B 2026': { isShow: true } } }), 'first')).toBeNull()
  })
  it('asks nothing without a lookup', () => {
    expect(ids(getStats(diary(rows(2026)), 2026))).not.toContain('guess')
  })
})

describe('posters that come late', () => {
  const stats = () => statsFor(rows(2026), { posters: {} })

  it('keeps a slot for the year question, holding it back until it can be asked', () => {
    const cards = getCards(stats())
    const at = cards.findIndex(({ id }) => id === 'guess')
    expect(cards[at].ask).toBe('hot-take')
    expect(getUnready(cards, stats())).toContain(at)
    expect(getUnready(cards, statsFor(rows(2026)))).not.toContain(at)
  })
  it('hands a passed question on to a later one', () => {
    expect(chooseGuess(stats(), ['hot-take'])).toBe('date')
    expect(chooseGuess(stats(), ['hot-take', 'date', 'director', 'lowest'])).toBe('first')
    expect(chooseGuess(stats(), KINDS)).toBeNull()
  })
  it('takes one that can be asked now over the year question that is still waiting', () => {
    const list = rows(2026)
    const some = answers(diary(list).slice(0, 4))
    expect(chooseGuess(statsFor(list, { posters: some }))).toBe('date')
    expect(chooseGuess(statsFor(list))).toBe('hot-take')
  })
  it('does not ask a question first after its answer was seen', () => {
    const stats = statsFor(rows(2026))
    const cards = getCards(stats)
    const at = cards.findIndex(({ id }) => id === 'guess')
    expect(getUnready(cards, stats, undefined, new Set(['hot-take']))).toContain(at)
    // One already asked can be gone back to.
    expect(getUnready(cards, stats, 'hot-take', new Set(['hot-take']))).not.toContain(at)
  })
  it('puts the same choices again only while each film keeps its poster and is no TV show', () => {
    const guess = getGuess(statsFor(rows(2026)), 'first')
    expect(stillHolds(statsFor(rows(2026)), guess)).toBe(true)
    const [one] = titles(guess)
    for (const more of [{ poster: null }, { isShow: true }]) expect(stillHolds(statsFor(rows(2026), { more: { [one]: more } }), guess)).toBe(false)
  })
  it('passes over every guess card but the one already asked', () => {
    const cards = getCards(statsFor(rows(2026)))
    const at = cards.findIndex(({ id }) => id === 'guess')
    expect(getUnready(cards, statsFor(rows(2026)), 'first')).toContain(at)
  })
})

describe('movePosition with several skipped cards', () => {
  const at = (index) => ({ index, run: 4 })
  it('passes two neighbors, forwards and backwards', () => {
    expect(movePosition(at(1), 1, 6, [2, 3]).index).toBe(4)
    expect(movePosition(at(4), -1, 6, [3, 2]).index).toBe(1)
  })
  it('stays put instead of running past either end', () => {
    expect(movePosition(at(2), 1, 5, [3, 4])).toEqual(at(2))
    expect(movePosition(at(2), -1, 5, [0, 1])).toEqual(at(2))
    expect(movePosition(at(1), 1, 5, []).index).toBe(2)
  })
})

describe('a different question each play', () => {
  const stats = statsFor(rows(2026), { more: APART })
  const after = (last, value = stats, passed = []) => chooseGuess(value, passed, last)
  const unrated = statsFor(rows(2026).map(([date, title, year]) => [date, title, year, '']))

  it('goes round from the last one asked, whatever the year', () => {
    expect(KINDS.map((last) => after(last))).toEqual(['date', 'lowest', 'lowest', 'first', 'hot-take'])
    expect(after('first', statsFor(three, { year: 2025 }))).toBe('hot-take')
    expect(after('number-1')).toBe('hot-take') // as with nothing asked
  })
  it('takes turns between the only two that can be asked', () => {
    expect([after('date', unrated), after('first', unrated)]).toEqual(['first', 'date'])
  })
  it('repeats the last one only when no other can be asked', () => {
    expect(after('first', stats, ['hot-take', 'date', 'lowest'])).toBe('first')
    // Every film in one streak: only the hottest take is left to ask.
    const run = statsFor(rows(2026).map(([, title, year, rating], i) => [`2026-01-0${i + 1}`, title, year, rating]), { more: APART })
    expect(getGuess(run, 'first')).toBeNull()
    expect(after('hot-take', run, ['lowest'])).toBe('hot-take')
  })
  it('prefers one that may still be ready to repeating', () => {
    const entries = diary(rows(2026))
    const some = answers(entries)
    delete some[entries.at(-1).filmKey] // one poster still being looked up
    const waiting = withPosters(getStats(entries, 2026), some)
    expect(getGuess(waiting, 'first')).not.toBeNull()
    expect(after('first', waiting, ['date', 'director', 'lowest'])).toBe('hot-take')
  })
  it('never picks one whose answer has gone by', () => {
    expect(after('hot-take', stats, ['date'])).toBe('lowest')
    expect(after('hot-take', stats, KINDS)).toBeNull()
  })
})

describe('the last question asked', () => {
  const storage = () => {
    const saved = new Map()
    return { getItem: (key) => saved.get(key) ?? null, setItem: (key, value) => saved.set(key, value), removeItem: (key) => saved.delete(key) }
  }
  afterEach(() => {
    clearAsked()
    vi.unstubAllGlobals()
  })
  const nothing = { kind: null, date: null }

  it('is saved with the last date, and cleared with the rest', () => {
    vi.stubGlobal('localStorage', storage())
    expect(loadAsked()).toEqual(nothing)
    saveAsked({ kind: 'date', date: '2026-02-05' })
    saveAsked({ kind: 'first' })
    expect(loadAsked()).toEqual({ kind: 'first', date: '2026-02-05' })
    clearAsked()
    expect(loadAsked()).toEqual(nothing)
  })
  it('treats a question that no longer exists as nothing', () => {
    vi.stubGlobal('localStorage', storage())
    saveAsked({ kind: 'number-1' })
    expect(loadAsked().kind).toBeNull()
  })
  it('still changes within the page when the browser cannot save', () => {
    vi.stubGlobal('localStorage', { ...storage(), setItem: () => { throw new Error('full') } })
    saveAsked({ kind: 'lowest' })
    expect(loadAsked().kind).toBe('lowest')
  })
})
