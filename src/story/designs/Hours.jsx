import { useState } from 'react'
import Poster from '../../ui/Poster.jsx'
import { getCardText } from '../cardText.js'
import CountUp from './CountUp.jsx'
import './Hours.css'

/** The year's hours, counted up, and the longest film. */
export default function Hours({ stats }) {
  // As known when the card comes up, so nothing is swapped while it is read.
  const [hours] = useState(stats.hours)
  const { title, number, plus, unit, label, film, length } = getCardText('hours', { ...stats, hours })
  return (
    <div className="hours">
      <h2 className="hours-total arrive-head" style={{ '--digits': Math.max(2, String(number).length + plus.length) }}>
        <span className="sr-only">{title}</span>
        <CountUp count={number} suffix={plus} />
        <span className="hours-unit" aria-hidden="true">{unit}</span>
      </h2>
      <div className="hours-longest">
        {film.poster && <Poster film={film} className="arrive-picture" aria-hidden="true" />}
        <div className="arrive-small">
          <p className="hours-label">{label}</p>
          <p className="hours-title">{film.title}</p>
          <p className="hours-length">{length}</p>
        </div>
      </div>
    </div>
  )
}
