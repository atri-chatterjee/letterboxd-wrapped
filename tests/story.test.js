import { describe, expect, it } from 'vitest'
import { parseUpload } from '../src/data/parseExport.js'
import { getStats, getYears } from '../src/stats/getStats.js'
import { answersShownBy, cardKey, getCards, keepReached, passedKinds, placeGuess } from '../src/story/cards.js'
import { getCardText } from '../src/story/cardText.js'
import { getFrames, getShown, getStripLength, getWall } from '../src/story/designs/charts.jsx'
import { getRewatchWall, getTileTitle } from '../src/story/designs/films.jsx'
import { getCreditMonths, getRollSeconds, groupByMonth } from '../src/story/designs/Credits.jsx'
import { DESIGNS } from '../src/story/designs/index.js'
import { getWeekPosters } from '../src/story/designs/MonthAndDay.jsx'
import { getDays } from '../src/story/designs/week.js'
import { getPosterFilms, withPosters } from '../src/data/posters.js'
import { describeSummary, getSummary } from '../src/story/summary.js'
import { COUNTDOWN, jumpToLast, LAST, movePosition } from '../src/story/usePlayback.js'
import { getTitleFit } from '../src/ui/Title.jsx'
import { diary, diaryCsv } from './helpers.js'
import { getSampleEntries } from './sampleDiary.js'

const ids = (rows, year = 2026) => getCards(getStats(diary(rows), year)).map((card) => card.id)

describe('getCards', () => {
  it('keeps only the basics for a single film', () => {
    expect(ids([['2026-01-01', 'A']])).toEqual(['opening', 'total', 'credits', 'summary'])
  })
  it('skips ratings and top films when nothing is rated', () => {
    const cards = ids(['A', 'B', 'C', 'D', 'E', 'F'].map((t, i) => [`2026-0${i + 1}-01`, t]))
    expect(cards).not.toContain('ratings')
    expect(cards).not.toContain('top-films')
  })
  it('tells the month and the day on one card, leaving out a half where more than two tie', () => {
    const words = (rows) => getCardText('month-day', getStats(diary(rows), 2026))
    // Five months tie, and the dates are all the first of one, on different weekdays but two Sundays.
    const spread = ['A', 'B', 'C', 'D', 'E'].map((t, i) => [`2026-0${i + 1}-01`, t])
    expect(words(spread).month).toBeNull()
    expect(words(spread).day.title).toBe('Sundays')
    const oneMonth = ['A', 'B', 'C', 'D', 'E'].map((t, i) => [`2026-03-0${i + 2}`, t])
    expect([words(oneMonth).month.title, words(oneMonth).day]).toEqual(['March', null])
    expect(ids(oneMonth).filter((id) => id === 'month-day')).toHaveLength(1)
    expect(ids(oneMonth.slice(1))).not.toContain('month-day')
  })
  it('skips release-year cards when no years are known', () => {
    const cards = ids([['2026-01-01', 'A', ''], ['2026-01-02', 'B', '']])
    expect(cards).not.toContain('oldest')
  })
  it('gives no card a time limit', () => {
    for (const card of getCards(getStats(getSampleEntries(), 2025))) expect(Object.keys(card)).toEqual(['id'])
  })
})

describe('getCardText', () => {
  it('has complete words for every card, in full and sparse years', () => {
    const years = [
      ...getYears(getSampleEntries()).map((year) => getStats(getSampleEntries(), year)),
      getStats(diary([['2026-01-01', 'A', '']]), 2026),
      getStats(diary([['2026-01-01', 'A', '', '3'], ['2026-01-02', 'A', '', '3']]), 2026),
    ]
    for (const stats of years) {
      for (const { id } of getCards(stats)) {
        const text = getCardText(id, stats)
        expect(text.title || text.list?.length, id).toBeTruthy()
        const words = [text.title, text.subtitle, ...(text.list ?? []).flatMap((item) => [item.label, item.value])]
        expect(words.join(' | '), id).not.toMatch(/undefined|null|NaN/)
      }
    }
  })
  it('names a film for a poster on the four film cards only', () => {
    const stats = getStats(getSampleEntries(), 2025)
    const withFilm = getCards(stats).filter(({ id }) => {
      const { film, list } = getCardText(id, stats)
      return film || list?.every((item) => item.film)
    })
    expect(withFilm.map(({ id }) => id)).toEqual(['oldest', 'rewatches', 'top-films', 'first-last'])
  })
  it('keeps the most rewatched film apart from the others', () => {
    const rows = [['2024-01-01', 'A'], ['2025-01-01', 'A'], ['2025-01-02', 'B'], ['2026-01-01', 'B'], ['2026-01-02', 'A'], ['2026-01-03', 'A']]
    const { film, times, others } = getCardText('rewatches', getStats(diary(rows), 2026))
    expect([film.title, times, others.map(({ title }) => title)]).toEqual(['A', 2, ['B']])
    const one = getCardText('rewatches', getStats(diary([['2026-01-01', 'C', '2020', '', 'Yes']]), 2026))
    expect([one.film, one.others.length, one.subtitle]).toEqual([null, 1, 'You went back to C.'])
  })
  it('names both months in a tie', () => {
    const rows = [['2026-03-01', 'A'], ['2026-03-02', 'B'], ['2026-07-01', 'C'], ['2026-07-02', 'D'], ['2026-09-01', 'E']]
    expect(getCardText('month-day', getStats(diary(rows), 2026)).month.title).toBe('March and July')
  })
})

describe('a full year', () => {
  it('shows every card', () => {
    const entries = getSampleEntries()
    expect(getYears(entries)).toEqual([2025, 2024])
    const stats = getStats(entries, 2025)
    expect(getCards(stats)).toHaveLength(12)
    expect(stats.rewatches.mostRewatched).toMatchObject({ title: 'Moonstruck', views: 3 })
  })
})

describe('parseUpload', () => {
  it('accepts a loose diary.csv, for browsers that unzip downloads', async () => {
    const file = new File([diaryCsv([['2026-01-01', 'A']])], 'diary.csv')
    expect((await parseUpload(file)).entries).toHaveLength(1)
  })
  it('rejects other CSVs and empty diaries', async () => {
    const watched = new File(['Date,Name,Year,Letterboxd URI\n2026-01-01,A,2020,x'], 'watched.csv')
    await expect(parseUpload(watched)).rejects.toMatchObject({ code: 'bad-columns' })
    const empty = new File([diaryCsv([])], 'diary.csv')
    await expect(parseUpload(empty)).rejects.toMatchObject({ code: 'empty-diary' })
  })
})

describe('year in reviews card', () => {
  const films = [['2026-01-01', 'A', '2026', '5'], ['2026-01-02', 'B', '2026', '4'], ['2026-01-03', 'C', '2026', '3']]
  const stats = (reviews, rows = films) => getStats(diary(rows), 2026, null, reviews.map(([title, text]) =>
    ({ title, year: 2026, rating: null, watchedDate: '2026-02-01', text })))
  const shown = (value) => getCards(value).map((card) => card.id)
  const words = (count) => Array(count).fill('word').join(' ')

  it('is skipped without reviews', () => {
    expect(shown(stats([]))).not.toContain('year-reviews')
  })
  it('uses the singular for one review and does not repeat its length', () => {
    const text = getCardText('year-reviews', stats([['B', 'Fine.']]))
    expect(text).toMatchObject({ title: 'You wrote 1 review', reviews: [{ length: null, quote: 'Fine.' }] })
  })
  it('counts many reviews and quotes the shortest, then the longest', () => {
    const value = stats([['B', words(1200)], ['C', 'Short one.']])
    expect(shown(value)).toContain('year-reviews')
    const text = getCardText('year-reviews', value)
    expect(text).toMatchObject({ title: 'You wrote 2 reviews' })
    expect(text.reviews).toMatchObject([
      { length: 'Shortest, 2 words', film: { title: 'C' }, quote: 'Short one.' },
      { length: 'Longest, 1,200 words', film: { title: 'B' } },
    ])
    expect(text.reviews[1].quote.length).toBeLessThanOrEqual(200)
  })
  it('leaves out a lone quote when the top films card already shows that review', () => {
    const value = stats([['A', 'The best thing I saw.']])
    expect(getCardText('top-films', value).quote).toBe('The best thing I saw.')
    expect(getCardText('year-reviews', value).reviews).toMatchObject([{ quote: null, film: { title: 'A' } }])
    // With too few releases there is no number 1 card, so the quote stays.
    const few = stats([['A', 'The best thing I saw.']], films.slice(0, 2))
    expect(getCardText('year-reviews', few).reviews[0].quote).toBe('The best thing I saw.')
    // Beside the shortest it is always shown.
    expect(getCardText('year-reviews', stats([['A', 'The best thing I saw.'], ['B', 'Good.']])).reviews[1].quote).toBe('The best thing I saw.')
  })
})

describe('cards reached in a playing story', () => {
  const list = (...ids) => ids.map((id) => ({ id }))
  const ids = (cards) => cards.map(cardKey)
  const asking = (ask) => ({ id: 'guess', ask })

  it('keep their places while the guess card moves ahead', () => {
    const before = [...list('opening', 'ratings'), asking('first'), ...list('first-last')]
    const now = [...list('opening', 'ratings'), asking('hot-take'), ...list('tickets', 'first-last', 'summary')]
    expect(ids(keepReached(before, 2, now))).toEqual(['opening', 'ratings', 'guess hot-take', 'tickets', 'first-last', 'summary'])
    expect(ids(keepReached([], 0, list('opening', 'total')))).toEqual(['opening', 'total'])
  })

  it('never add a second guess card once one has been reached', () => {
    const before = [...list('opening'), asking('hot-take'), ...list('ratings', 'top-films')]
    const now = [...list('opening', 'ratings'), asking('first'), ...list('top-films', 'summary')]
    expect(ids(keepReached(before, 3, now))).toEqual(['opening', 'guess hot-take', 'ratings', 'top-films', 'summary'])
  })

  it('know which cards give an answer away', () => {
    expect(['ratings', 'director', 'top-films', 'summary', 'first-last', 'credits', 'total'].map(answersShownBy))
      .toEqual([['hot-take'], ['director'], [], [], ['first'], ['first'], []])
  })

  it('rule out a question once its answer has been reached', () => {
    expect(passedKinds(list('opening', 'streak'))).toEqual([])
    // Two go right before the ratings, and the date and the director come earlier, so none of these can be added then.
    expect(passedKinds(list('opening', 'ratings'))).toEqual(['hot-take', 'date', 'director', 'lowest'])
    expect(passedKinds(list('opening'))).toEqual([])
  })

  it('asks every question before any slide that shows its answer', () => {
    const stats = { ...getStats(getSampleEntries(), 2025), director: {}, hours: { total: 9 }, cinema: {}, moviegoerType: {}, posterWall: [] }
    const cards = ids(getCards(stats)).filter((id) => !id.startsWith('guess'))
    expect(cards.slice(-9)).toEqual(['cinema', 'type', 'hours', 'ratings', 'tickets', 'top-films', 'first-last', 'credits', 'summary'])
    for (const ask of ['hot-take', 'date', 'director', 'lowest', 'first']) {
      const placed = ids(placeGuess(cards.map((id) => ({ id })), ask))
      const at = placed.indexOf(`guess ${ask}`)
      expect(at, ask).toBeGreaterThan(0)
      placed.forEach((id, i) => {
        if (answersShownBy(id).includes(ask)) expect(i, `${ask} before ${id}`).toBeGreaterThan(at)
      })
    }
  })

  it('put the one guess card where its question goes', () => {
    const cards = list('opening', 'streak', 'director', 'ratings', 'top-films', 'first-last')
    const at = (ask) => { const placed = ids(placeGuess(cards, ask)); return placed[placed.indexOf(`guess ${ask}`) + 1] }
    expect(['hot-take', 'date', 'director', 'lowest', 'first'].map(at)).toEqual(['ratings', 'director', 'director', 'ratings', 'first-last'])
    expect(ids(placeGuess(placeGuess(cards, 'date'), 'first')).filter((id) => id.startsWith('guess'))).toEqual(['guess first'])
    expect(ids(placeGuess(cards, null))).toEqual(ids(cards))
    // Without the slide that answers it, there is nothing to guess ahead of; the lowest rated needs no slide.
    const bare = list('opening', 'top-films', 'first-last')
    expect(ids(placeGuess(bare, 'hot-take'))).toEqual(ids(bare))
    expect(ids(placeGuess(bare, 'lowest'))).toEqual(['opening', 'guess lowest', 'top-films', 'first-last'])
  })
})

describe('card designs', () => {
  it('has a design for every card', () => {
    // With a poster for every film, so the guess card can be asked.
    const posters = Object.fromEntries(getSampleEntries().map(({ filmKey }) => [filmKey, { poster: `${filmKey}.jpg`, genres: [] }]))
    const cards = getCards({ ...withPosters(getStats(getSampleEntries(), 2025), posters), hotTake: {}, director: {}, hours: {}, countries: [{}, {}], cinema: {}, reviews: { count: 1, ofTopFilm: {} } })
    expect(cards.map(({ id }) => id).filter((id) => !DESIGNS[id])).toEqual([])
    expect(cards).toHaveLength(Object.keys(DESIGNS).length)
  })
  it('lights one frame per film, in at most 60 steps', () => {
    for (const count of [1, 7, 60, 61, 1500]) {
      const { steps } = getFrames(count)
      expect(steps.join('').match(/M/g)).toHaveLength(count)
      expect(steps.length).toBeLessThanOrEqual(60)
    }
  })
  it('fits every poster in the box, and avoids a nearly empty last row', () => {
    for (const [width, height] of [[350, 310], [280, 177], [720, 434], [420, 165]]) {
      for (const count of [1, 3, 20, 110, 400]) {
        const { columns, poster } = getWall(count, width, height)
        const rows = Math.ceil(count / columns)
        expect(poster * (columns + (columns - 1) * 0.06)).toBeLessThanOrEqual(width + 0.01)
        expect(poster * (rows * 1.5 + (rows - 1) * 0.06)).toBeLessThanOrEqual(height + 0.01)
        if (count >= 20) expect((count - 1) % columns).toBeGreaterThanOrEqual(columns / 2 - 1)
      }
    }
    expect(getWall(20, 350, 310).columns).toBe(5)
  })
  it('fits every rewatched film in the box, with room for a standout twice the size', () => {
    for (const [width, height] of [[350, 330], [280, 200], [720, 380], [490, 160], [100, 700], [900, 90]]) {
      for (const count of [1, 2, 3, 4, 5, 10, 40, 150]) {
        for (const standout of [false, true]) {
          const { columns, rows, poster, lastRow } = getRewatchWall(count, standout, width, height)
          expect(columns * rows).toBeGreaterThanOrEqual(count + (standout ? 3 : 0))
          expect(poster * (columns + (columns - 1) * 0.08)).toBeLessThanOrEqual(width + 0.01)
          expect(poster * (rows * 1.5 + (rows - 1) * 0.08)).toBeLessThanOrEqual(height + 0.01)
          expect(lastRow).toBeGreaterThanOrEqual(0)
          if (standout) expect(Math.min(columns, rows)).toBeGreaterThanOrEqual(2)
        }
      }
    }
  })
  it('titles a poster only where the title can be read', () => {
    expect(getTileTitle('Heat', 40)).toBeGreaterThanOrEqual(10)
    expect(getTileTitle('Koyaanisqatsi', 40)).toBeNull()
    expect(getTileTitle('Dr. Strangelove or: How I Learned to Stop Worrying and Love the Bomb', 60)).toBeNull()
    expect(getTileTitle('Dr. Strangelove or: How I Learned to Stop Worrying and Love the Bomb', 200)).toBeGreaterThanOrEqual(10)
  })
  it('counts at most three posters a day in the length of the streak strip', () => {
    const day = (count) => ({ films: Array(count).fill({}) })
    expect(getStripLength([day(1)])).toBeCloseTo(1.16)
    expect(getStripLength([day(1), day(2)])).toBeCloseTo(1.16 + 0.1 + 2.22)
    expect(getStripLength([day(7)])).toBeCloseTo(getStripLength([day(3)]))
  })
  it('puts only posters that have loaded on the wall, in order', () => {
    const films = ['a.jpg', null, undefined, 'late.jpg', 'c.jpg'].map((poster) => ({ poster }))
    const loaded = new Set(['c.jpg', 'a.jpg'])
    expect(getShown(films, (url) => loaded.has(url)).map((film) => film.poster)).toEqual(['a.jpg', 'c.jpg'])
    expect(getShown(films, () => false)).toEqual([])
  })
  it('fits the favorite days\' posters in their box, or says there is no layout', () => {
    for (const [width, height] of [[600, 420], [350, 170], [380, 90]]) {
      for (const counts of [[1], [6], [40], [12, 12]]) {
        const label = { width: 0, height: counts.length > 1 ? 22 : 0, gap: 8 }
        const { across, perLine, poster } = getDays(counts, width, height, label)
        const lines = Math.ceil(Math.max(...counts) / perLine)
        expect(poster * (lines * 1.58 - 0.08) * Math.ceil(counts.length / across)).toBeLessThanOrEqual(height + 0.01)
        expect(across * perLine * poster).toBeLessThanOrEqual(width + 0.01)
      }
    }
    expect(getDays([0], 600, 400, { width: 0, height: 0, gap: 8 })).toBeNull()
  })
  it('puts every viewing with a loaded poster under its weekday', () => {
    const stats = getStats(diary([
      ['2026-01-03', 'Twice'], ['2026-01-10', 'Twice'], ['2026-01-10', 'None'], ['2026-01-10', 'Broken'], ['2026-01-11', 'Sunday'],
    ]), 2026)
    const poster = { Twice: 'twice.jpg', None: null, Broken: 'broken.jpg', Sunday: 'sunday.jpg' }
    const withWall = { ...stats, posterWall: stats.credits.map(({ title, year }) => ({ title, year, poster: poster[title] })) }
    const days = getWeekPosters(withWall, (url) => url !== 'broken.jpg').map((films) => films.map((film) => film.title))
    expect(days).toEqual([['Sunday'], [], [], [], [], [], ['Twice', 'Twice']])
    expect(stats.weekdays[6]).toBe(4)
  })
  it('rolls long credits for longer, from 8 seconds up to a limit', () => {
    expect([1, 10, 50, 71, 110, 2000].map((count) => Number(getRollSeconds(count).toFixed(1)))).toEqual([8, 8, 11.2, 14.8, 18, 18])
  })
  it('shows each month as the posters that have loaded, once per viewing', () => {
    const rows = [['2026-01-01', 'A'], ['2026-01-02', 'B'], ['2026-01-03', 'A'], ['2026-02-01', 'C']]
    const stats = getStats(diary(rows), 2026)
    const posterWall = [{ title: 'A', year: 2020, poster: 'a.jpg' }, { title: 'B', year: 2020, poster: 'late.jpg' }, { title: 'C', year: 2020, poster: null }]
    const months = getCreditMonths({ ...stats, posterWall }, (url) => url === 'a.jpg')
    expect(months.map(({ posters }) => posters.map(({ poster }) => poster))).toEqual([['a.jpg', 'a.jpg'], []])
    expect(months.map(({ films }) => films.map(({ title }) => title))).toEqual([['A', 'B', 'A'], ['C']])
  })

  it('lists the credits by month, in the order watched, without empty months', () => {
    const rows = [['2026-03-09', 'C'], ['2026-01-20', 'B'], ['2026-01-05', 'A'], ['2026-03-09', 'D'], ['2026-12-31', 'E']]
    const months = groupByMonth(getStats(diary(rows), 2026).credits)
    expect(months.map(({ month, films }) => [month, films.map((film) => film.title).join('')])).toEqual([[0, 'AB'], [2, 'CD'], [11, 'E']])
  })
  it('says ten films only when there are ten', () => {
    const rows = (count) => Array.from({ length: count }, (_, i) => [`2026-01-${10 + i}`, `F${i}`, '2026', '4'])
    const text = (count) => getCardText('top-films', getStats(diary(rows(count)), 2026))
    expect(text(12).list.every((item) => item.value === undefined)).toBe(true) // no star ratings
    expect(text(12).list).toHaveLength(10)
    expect(text(12).subtitle).toContain('10')
    expect(text(9).list).toHaveLength(9)
    expect(text(9).subtitle).toBe('Your top films of 2026.')
  })
})

describe('getSummary', () => {
  const facts = (rows) => getSummary(getStats(diary(rows.map(([date, rating = ''], i) => [date, `Film ${i}`, '2020', rating])), 2026)).facts
  const fact = (rows, label) => facts(rows).find((one) => one.label === label)

  it('names both of two tied months or days, short, in calendar order, and in full aloud', () => {
    // March and June; Saturdays and Sundays.
    const rows = [['2026-06-06'], ['2026-06-07'], ['2026-06-13'], ['2026-03-01'], ['2026-03-07'], ['2026-03-08']]
    expect(fact(rows, 'busiest month')).toEqual({ value: 'Mar & Jun', spoken: 'March and June', label: 'busiest month' })
    expect(fact(rows, 'favorite day')).toEqual({ value: 'Sat & Sun', spoken: 'Saturday and Sunday', label: 'favorite day' })
    const summary = getSummary(getStats(diary(rows.map(([date], i) => [date, `F${i}`])), 2026))
    expect(describeSummary(summary)).toContain('Saturday and Sunday favorite day, March and June busiest month.')
  })
  it('names the best rated of three or more that tie', () => {
    // A Monday in January, a Tuesday in February, a Wednesday in March, twice over.
    const rows = [['2026-01-05', '3'], ['2026-01-12', '3'], ['2026-02-03', '5'], ['2026-02-10', '4'], ['2026-03-04', '4'], ['2026-03-11', '4']]
    expect(fact(rows, 'busiest month')).toEqual({ value: 'February', label: 'busiest month' })
    expect(fact(rows, 'favorite day')).toEqual({ value: 'Tuesday', label: 'favorite day' })
    // Rated beats unrated, however low.
    const one = rows.map(([date], i) => [date, i ? '' : '0.5'])
    expect(fact(one, 'busiest month').value).toBe('January')
  })
  it('falls back on the latest month, and the day watched most recently', () => {
    // Level or no ratings. Monday was watched last, though it comes first in the week.
    for (const rating of ['', '4']) {
      const rows = ['2026-01-06', '2026-01-13', '2026-02-05', '2026-02-12', '2026-03-02', '2026-03-09'].map((date) => [date, rating])
      expect(fact(rows, 'busiest month').value).toBe('March')
      expect(fact(rows, 'favorite day').value).toBe('Monday')
    }
  })
  it('leaves both out under 5 diary entries', () => {
    const rows = [['2026-01-05'], ['2026-01-12'], ['2026-01-19'], ['2026-01-26']]
    expect(facts(rows).map((one) => one.label)).toEqual(['films'])
  })
  it('has five films, four facts and the type in a full year', () => {
    const summary = getSummary(getStats(getSampleEntries(), 2025))
    expect(summary.films).toHaveLength(5)
    expect(summary.facts.map((fact) => fact.value)).toEqual(['42', '3.98', 'Saturday', 'October'])
    expect(describeSummary(summary)).toContain('Top films released in 2025: ')
  })
  it('names only films released in the year, however few, over better rated older ones', () => {
    const rows = [['2026-01-01', 'Old', '1999', '5'], ['2026-01-02', 'New', '2026', '3'], ['2026-01-03', 'Newer', '2026', '4']]
    const stats = getStats(diary(rows), 2026)
    expect(getSummary(stats).films.map((film) => film.title)).toEqual(['Newer', 'New'])
    expect(describeSummary(getSummary(stats))).toContain('Top films released in 2026: Newer, New.')
    const shown = withPosters(stats, { 'new|2026': { poster: 'new.jpg', genres: [] }, 'newer|2026': { poster: 'newer.jpg', genres: [] }, 'old|1999': { poster: 'old.jpg', genres: [] } })
    expect(getSummary(shown).films.map((film) => film.poster)).toEqual(['newer.jpg', 'new.jpg'])
  })
  it('matches the first of the top 10, with a film TMDB dates to the year', () => {
    const rows = [['2026-01-01', 'Late One', '2025', '4.5'], ...['A', 'B', 'C', 'D', 'E'].map((title, i) => [`2026-02-0${i + 1}`, title, '2026', String(5 - i * 0.5)])]
    const details = { 'late one|2025': { poster: 'late.jpg', genres: [], released: 2026 } }
    const stats = withPosters(getStats(diary(rows), 2026, details), details)
    expect(getSummary(stats).films.map((film) => film.title)).toEqual(['A', 'B', 'Late One', 'C', 'D'])
    expect(getSummary(stats).films).toEqual(stats.topReleases.slice(0, 5))
  })
  it('shows the best films of any year when none was released in it, posters first', () => {
    const rows = ['A', 'B', 'C', 'D', 'E', 'F', 'G'].map((title, i) => [`2026-01-0${i + 1}`, title, '1999', String(5 - i * 0.5)])
    const stats = getStats(diary(rows), 2026)
    const summary = getSummary(stats)
    expect(summary.films.map((film) => film.title)).toEqual(['A', 'B', 'C', 'D', 'E'])
    expect(describeSummary(summary)).toContain('Top films I watched in 2026: A, ')
    expect(describeSummary(summary)).not.toContain('released')
    const found = Object.fromEntries(rows.map(([, title]) => [`${title.toLowerCase()}|1999`, { poster: title === 'A' ? null : `${title}.jpg`, genres: [] }]))
    expect(getSummary(withPosters(stats, found)).films.map((film) => film.poster)).toEqual(['B.jpg', 'C.jpg', 'D.jpg', 'E.jpg', 'F.jpg'])
    expect(getPosterFilms(stats).slice(0, 6).map((film) => film.title)).toContain('E') // ahead of F
  })
  it('leaves out what a sparse or tied year cannot support', () => {
    const summary = getSummary(getStats(diary([['2026-01-01', 'A']]), 2026))
    expect(summary).toEqual({ year: 2026, films: [], facts: [{ value: '1', label: 'film' }], type: null })
    expect(describeSummary(summary)).toBe('My 2026 in film. 1 film. Letterboxd Wrapped.')
  })
})

describe('a year with only TV shows', () => {
  it('still has a story, with no films in it', () => {
    const stats = getStats([], 2026)
    expect(getCards(stats).map((card) => card.id)).toEqual(['opening', 'total', 'credits', 'summary'])
    for (const { id } of getCards(stats)) expect(() => getCardText(id, stats)).not.toThrow()
    expect(getSummary(stats)).toEqual({ year: 2026, films: [], facts: [{ value: '0', label: 'films' }], type: null })
  })
})

describe('getTitleFit', () => {
  it('keeps short titles on one line and never sizes below the longest word', () => {
    expect(getTitleFit('The 2020s')).toEqual({ oneLine: true, wide: 9, narrow: 5 })
    expect(getTitleFit('Eternal Sunshine of the Spotless Mind')).toEqual({ oneLine: false, wide: 23, narrow: 15 })
    expect(getTitleFit('Koyaanisqatsi').narrow).toBe(13)
  })
  it('allows for wide characters', () => {
    expect(getTitleFit('弟弟弟').wide).toBe(6)
    expect(getTitleFit('March').narrow).toBe(5.5)
  })
})

describe('movePosition', () => {
  const at = (index) => ({ index, run: 4 })
  it('leaves the countdown forwards only, and never goes back to it', () => {
    expect(movePosition(at(COUNTDOWN), 1, 3)).toEqual({ index: 0, run: 5 })
    expect(movePosition(at(COUNTDOWN), -1, 3)).toEqual(at(COUNTDOWN))
    expect(movePosition(at(0), -1, 3)).toEqual({ index: 0, run: 5 })
  })
  it('jumps over a skipped card in both directions', () => {
    expect(movePosition(at(1), 1, 5, 2).index).toBe(3)
    expect(movePosition(at(3), -1, 5, 2).index).toBe(1)
    expect(movePosition(at(1), 1, 5, -1).index).toBe(2)
    expect(movePosition(at(0), -1, 5, -1).index).toBe(0)
  })
  it('stops at the last card', () => {
    expect(movePosition(at(1), 1, 3).index).toBe(2)
    expect(movePosition(at(2), 1, 3)).toEqual(at(2))
  })
})

describe('closing the story', () => {
  it('lands on the last card from the countdown, the opening or a middle slide', () => {
    for (const index of [COUNTDOWN, 0, 4]) {
      expect(jumpToLast({ index, run: 2 })).toEqual({ index: LAST, run: 3 })
    }
  })
  it('steps back from the last card to the one before it, and no further forward', () => {
    const end = jumpToLast({ index: 0, run: 0 })
    expect(movePosition(end, -1, 10).index).toBe(8)
    expect(movePosition(end, 1, 10)).toBe(end)
    expect(movePosition(end, 1, 2)).toBe(end) // a countdown that ends late, still counting two cards
  })
})
