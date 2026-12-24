import { describe, expect, it } from 'vitest'
import { getReviewStats, parseReviews, splitWords } from '../src/data/reviews.js'
import { whenDecoded } from '../src/story/designs/YearReviews.jsx'

const review = (title, text) => ({ title, year: 2026, watchedDate: '2026-02-01', text })
const pick = (reviews) => {
  const { shortest, longest } = getReviewStats(reviews, 2026)
  return [shortest?.title ?? null, longest?.title ?? null]
}

describe('shortest and longest reviews', () => {
  it('picks both by words', () => {
    expect(pick([review('A', 'Quite good indeed.'), review('B', 'No.'), review('C', 'One of the best I saw all year.')])).toEqual(['B', 'C'])
  })
  it('breaks a tie by characters', () => {
    expect(pick([review('A', 'Wonderful!'), review('B', '🔥'), review('C', 'Fine.')])).toEqual(['B', 'A'])
  })
  it('picks two different reviews when all are the same length', () => {
    expect(pick([review('A', 'Yes.'), review('B', 'Yes.'), review('C', 'Yes.')])).toEqual(['B', 'A'])
  })
  it('counts the words of text written without spaces', () => {
    expect(pick([review('A', 'とても素晴らしい映画でした。また必ず見たいと思います。'), review('B', 'Fine by me.')])).toEqual(['B', 'A'])
  })
  it('goes by when a film was watched, not when it came out or the review was written', () => {
    const csv = [
      'Date,Name,Year,Letterboxd URI,Rating,Rewatch,Review,Tags,Watched Date',
      '2027-01-03,Old,1954,u,5,,Loved every single minute of it.,,2026-12-30',
      '2026-01-02,Earlier,2025,u,5,,This one was watched the year before so it cannot count at all.,,2025-12-31',
      '2026-05-01,Undated,1979,u,4,,Good.,,',
      '2026-06-01,New,2026,u,4,,Fine by me.,,2026-06-01',
    ].join('\n')
    expect(pick(parseReviews(csv))).toEqual(['Undated', 'Old'])
  })
  it('has no shortest with one review, and neither with none', () => {
    expect(pick([review('A', 'Fine.')])).toEqual([null, 'A'])
    expect(pick([])).toEqual([null, null])
  })
})

describe('splitWords', () => {
  it('keeps punctuation and spaces with their words', () => {
    expect(splitWords('“Yes <3, it’s well-made.”')).toEqual(['“Yes ', '<3, ', 'it’s ', 'well-made.”'])
  })
  it('splits text written without spaces, and loses nothing', () => {
    const text = '“「東京物語」は本当に素晴らしい映画でした。”'
    const words = splitWords(text)
    expect(words.join('')).toBe(text)
    expect(words.length).toBeGreaterThan(5)
    expect(words.some((word) => /^[。」”]/.test(word))).toBe(false)
  })
  it('still works without Intl.Segmenter', () => {
    expect(splitWords('映画でした。', null)).toEqual(['映画でした。'])
    expect(splitWords('')).toEqual([])
  })
})

describe('waiting for both posters', () => {
  const image = (result) => ({ decode: () => result })
  it('does not wait longer than it must, and marks the ones that failed or are too slow', async () => {
    const images = [image(Promise.resolve()), image(Promise.reject(new Error('broken'))), image(new Promise(() => {}))]
    expect(await whenDecoded(images, 20)).toEqual([true, false, false])
    expect(await whenDecoded([], 20)).toEqual([])
  })
})
