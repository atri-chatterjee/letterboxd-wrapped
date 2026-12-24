import { useState } from 'react'
import { filmKey } from '../../data/parseDiary.js'
import Poster from '../../ui/Poster.jsx'
import Title from '../../ui/Title.jsx'
import { getCardText } from '../cardText.js'
import './YearReviews.css'

const FIRST_AT = 0.8 // seconds: the heading and poster are up
const LAST_AT = 2.7 // so the whole quote, fade included, is there by 3 seconds
const WIDEST_STEP = 0.15
// Scripts written without spaces between words: Thai, Lao, Burmese, Khmer, Japanese and Chinese.
const NO_SPACES = /[\u0e00-\u0eff\u1000-\u109f\u1780-\u17ff\u3040-\u30ff\u3400-\u9fff\uf900-\ufaff]/
const OPENING = /^[\p{Ps}\p{Pi}]+$/u

/**
 * The words of a text, in order, each with its punctuation and the space after it,
 * so that joined together they are the text again.
 */
export function splitWords(text, Segmenter = Intl.Segmenter) {
  const segmenter = Segmenter && new Segmenter(undefined, { granularity: 'word' })
  return (text.match(/\S+\s*/g) ?? []).flatMap((chunk) => {
    if (!segmenter || !NO_SPACES.test(chunk)) return [chunk]
    const words = []
    let lead = '' // punctuation that belongs to the next word
    for (const { segment, isWordLike } of segmenter.segment(chunk)) {
      if (isWordLike) {
        words.push(lead + segment)
        lead = ''
      } else if (words.length && !lead && !OPENING.test(segment)) words[words.length - 1] += segment
      else lead += segment
    }
    if (lead) words.push((words.pop() ?? '') + lead)
    return words
  })
}

/** The quote, a word at a time. All of it takes its place from the start, so nothing moves. */
function Quote({ text }) {
  const words = splitWords(`“${text}”`)
  const step = Math.min(WIDEST_STEP, (LAST_AT - FIRST_AT) / Math.max(1, words.length - 1))
  return (
    <blockquote>
      <span className="sr-only">“{text}”</span>
      <span aria-hidden="true">
        {words.map((word, i) => (
          <span key={i} className="year-reviews-word" style={{ '--at': `${(FIRST_AT + i * step).toFixed(3)}s` }}>{word}</span>
        ))}
      </span>
    </blockquote>
  )
}

/** How much the viewer wrote this year, and a taste of their longest review. */
export default function YearReviews({ stats }) {
  // As known when the card comes up, so nothing is swapped while it is read.
  const [{ title, total, film, length, quote }] = useState(() => getCardText('year-reviews', stats))
  const [poster] = useState(() => {
    const key = filmKey(film.title, film.year)
    return stats.posterWall?.find((other) => filmKey(other.title, other.year) === key)?.poster
  })
  return (
    <div className="year-reviews">
      <div className="year-reviews-total">
        <Title className="focus-in">{title}</Title>
        <p className="year-reviews-dim focus-in">{total}</p>
      </div>
      <div className="year-reviews-longest">
        {poster && <Poster film={{ ...film, poster }} className="focus-in" aria-hidden="true" />}
        <div className="year-reviews-words focus-in">
          <h3>{film.title}</h3>
          {length && <p className="year-reviews-dim">{length}</p>}
          {quote && <Quote text={quote} />}
        </div>
      </div>
    </div>
  )
}
