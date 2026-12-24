import { describe, expect, it } from 'vitest'
import { splitWords } from '../src/story/designs/YearReviews.jsx'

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
