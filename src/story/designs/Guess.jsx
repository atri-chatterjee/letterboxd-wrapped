import { useState } from 'react'
import Poster from '../../ui/Poster.jsx'
import { getCardText } from '../cardText.js'
import { QUESTIONS } from '../guess.js'
import './Guess.css'

/** One question, three pictures, one tap. The answer then stays until the viewer goes on. */
export default function Guess({ stats, guess }) {
  const [picked, setPicked] = useState(null)
  const { title, question, subtitle, right, wrong } = getCardText('guess', { ...stats, guess })
  const answered = picked !== null
  const { named } = QUESTIONS[guess.kind]
  const pick = (i, event) => {
    // A tap or click leaves no focus ring round the outline. A key press (detail 0) keeps it.
    if (event.detail) event.currentTarget.blur()
    if (!answered) setPicked(i)
  }
  return (
    <>
      <div className="guess">
        <h2 className="guess-title focus-in">{title}</h2>
        <p className="guess-question">{question}</p>
        <ul className="guess-choices" data-named={named || undefined}>
          {guess.choices.map((film, i) => {
            const mark = answered ? (i === guess.answer ? 'right' : 'other') : undefined
            const notes = answered ? [i === picked && 'your guess', i === guess.answer && 'the answer'] : []
            return (
              <li key={i} className="focus-in" style={{ '--at': `${0.1 + i * 0.1}s` }}>
                <button
                  type="button"
                  aria-label={[film.title, ...notes.filter(Boolean)].join(', ')}
                  aria-disabled={answered || undefined}
                  data-picked={i === picked || undefined}
                  data-mark={mark}
                  onClick={(event) => pick(i, event)}
                >
                  <span className="guess-picture">
                    {/* No years, so the pictures are all there is to go by. */}
                    <Poster film={{ ...film, year: null }} aria-hidden="true" />
                    {mark === 'right' && <span className="guess-tick" aria-hidden="true">✓ Answer</span>}
                  </span>
                  {named && <span className="guess-name" aria-hidden="true">{film.title}</span>}
                </button>
              </li>
            )
          })}
        </ul>
      </div>
      <p className="subtitle guess-line" role="status" data-answered={answered}>
        <span className="guess-said">{!answered ? subtitle : picked === guess.answer ? right : wrong}</span>
        {/* Unseen: it keeps room for the longest of these, so a tap moves nothing. */}
        <span className="guess-room" aria-hidden="true">{wrong}</span>
      </p>
    </>
  )
}
