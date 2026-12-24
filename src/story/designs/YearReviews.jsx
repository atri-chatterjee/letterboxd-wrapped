import { useEffect, useRef, useState } from 'react'
import { filmKey } from '../../data/parseDiary.js'
import { splitWords } from '../../data/reviews.js'
import Poster from '../../ui/Poster.jsx'
import Title from '../../ui/Title.jsx'
import { getCardText } from '../cardText.js'
import { SLOW } from '../pace.js'
import './YearReviews.css'

const FIRST_AT = 0.8 // seconds: the heading and poster are up
const LAST_AT = 2.7 // so the whole quote, fade included, is there by 3 seconds
// Two reviews take turns: the shortest after the posters, then the longest.
const SHORTEST_WORDS = { from: 0.7, to: 1.7 }
const LONGEST_WORDS = { from: 1.9, to: 3.2 }
const WIDEST_STEP = 0.15
const BRIEF = 24 // characters: a quote this short is set large
const POSTER_WAIT = 600 // ms: how long the reviews wait for their posters
const LAST_LOOK = 50 // ms: enough for a picture that has already loaded to say so

/** Which of these images are ready to draw, once all are, or have failed, or `wait` ms have passed. */
export function whenDecoded(images, wait = POSTER_WAIT) {
  const ready = images.map(() => false)
  let timer
  return Promise.race([
    Promise.all(images.map((image, i) => image.decode().then(() => { ready[i] = true }, () => {}))),
    new Promise((resolve) => { timer = setTimeout(resolve, wait) }),
  ]).then(() => {
    clearTimeout(timer)
    return [...ready]
  })
}

/** The quote, a word at a time. All of it takes its place from the start, so nothing moves. */
function Quote({ text, from = FIRST_AT, to = LAST_AT }) {
  const words = splitWords(`“${text}”`)
  const step = Math.min(WIDEST_STEP, (to - from) / Math.max(1, words.length - 1))
  return (
    <blockquote className={text.length <= BRIEF ? 'is-brief' : undefined}>
      <span className="sr-only">“{text}”</span>
      <span aria-hidden="true">
        {words.map((word, i) => (
          <span key={i} className="year-reviews-word" style={{ '--at': `${((from + i * step) * SLOW).toFixed(3)}s` }}>{word}</span>
        ))}
      </span>
    </blockquote>
  )
}

/** One review: its film's poster if there is one, the film, and the quote, a word at a time from `words.from` to `words.to`. */
function Review({ review: { film, poster, length, quote }, words, className }) {
  return (
    <div className={className}>
      {poster && <Poster film={{ ...film, poster }} className="focus-in" aria-hidden="true" />}
      <div className="year-reviews-words focus-in">
        <h3>{film.title}</h3>
        {length && <p className="year-reviews-dim">{length}</p>}
        {quote && <Quote text={quote} {...words} />}
      </div>
    </div>
  )
}

/** How much the viewer wrote this year, with their shortest and longest reviews. */
export default function YearReviews({ stats }) {
  // As known when the card comes up, so nothing is swapped while it is read.
  const [text] = useState(() => getCardText('year-reviews', stats))
  // Both posters come in at once: the reviews stay hidden until the pictures are ready, including
  // ones still being looked up after a quick Next. One that fails, or takes too long, is left out,
  // so it can't hold up the slide or turn up late.
  const root = useRef(null)
  const [deadline] = useState(() => performance.now() + POSTER_WAIT)
  const [settled, setSettled] = useState(null) // then each review's poster: a URL or null
  const found = text.reviews.map(({ film }) => {
    const key = filmKey(film.title, film.year)
    const known = stats.posterWall?.find((other) => filmKey(other.title, other.year) === key)
    return known ? known.poster : null // undefined: still being looked up
  })
  const posters = settled ?? found
  useEffect(() => {
    if (settled) return
    let current = true
    let timer
    const settle = (wait) => {
      whenDecoded([...root.current.querySelectorAll('.poster img')], wait).then((ready) => {
        let next = 0
        if (current) setSettled(found.map((url) => (url && ready[next++] ? url : null)))
      })
    }
    const left = Math.max(0, deadline - performance.now())
    if (found.includes(undefined)) timer = setTimeout(settle, left, LAST_LOOK)
    else settle(Math.max(left, LAST_LOOK))
    return () => {
      current = false
      clearTimeout(timer)
    }
  }, [settled, JSON.stringify(found)])
  const { title, total } = text
  const [first, longest] = text.reviews.map((review, i) => ({ ...review, poster: posters[i] }))
  return (
    <div ref={root} className={settled ? 'year-reviews' : 'year-reviews is-waiting'}>
      <div className="year-reviews-total">
        <Title className="focus-in">{title}</Title>
        <p className="year-reviews-dim focus-in">{total}</p>
      </div>
      {longest ? (
        <div className="year-reviews-pair">
          <Review review={first} className="year-reviews-entry" words={SHORTEST_WORDS} />
          <Review review={longest} className="year-reviews-entry is-longest" words={LONGEST_WORDS} />
        </div>
      ) : (
        <Review review={first} className="year-reviews-single" words={{}} />
      )}
    </div>
  )
}
