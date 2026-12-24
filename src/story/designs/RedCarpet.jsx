import { useState } from 'react'
import { isBust } from '../peeps.js'
import './RedCarpet.css'

/** A photographer as a flat silhouette, camera raised and pointing to the right. */
function Photographer({ at, tall, delay }) {
  return (
    <span className="photographer" style={{ '--at': at, '--tall': tall }}>
      <svg viewBox="0 0 100 200" preserveAspectRatio="xMidYMax meet">
        <circle cx="40" cy="38" r="19" />
        <path d="M10 200 L14 96 Q18 64 42 62 Q62 62 68 78 L84 62 L94 72 L72 104 L64 98 L68 200 Z" />
        <path className="camera" d="M48 28 h12 l4 -7 h14 l4 7 h6 v30 H48 Z" />
        <circle className="lens" cx="80" cy="43" r="9" />
      </svg>
      <i className="flash" style={{ animationDelay: `calc(${delay}s * var(--slow))` }} />
    </span>
  )
}

// The nearest first: small screens only have room for two on each side. `at` is the distance from the
// outer edge, and the flash delays are far enough apart that no second has more than two.
const PRESS = {
  left: [[0.3, 0.84, 0.3], [0, 1, 2], [0.68, 0.72, 3.75], [0.5, 0.96, 4.9], [0.15, 0.66, 1.45]],
  right: [[0.3, 0.8, 0.85], [0, 0.95, 3.15], [0.68, 0.7, 5.45], [0.5, 1, 2.6], [0.15, 0.64, 4.3]],
}

/** The premiere: the character on a red carpet, turning like a paper cutout, with the press on both sides. */
export default function RedCarpet({ peep }) {
  const [failed, setFailed] = useState(false)
  return (
    <div className="stage" data-bust={isBust(peep)} aria-hidden="true">
      {['left', 'right'].map((side) => (
        <div key={side} className={`press press-${side}`}>
          {PRESS[side].map(([at, tall, delay]) => <Photographer key={at} at={at} tall={tall} delay={delay} />)}
          <span className="rope" />
        </div>
      ))}
      <span className="glow" />
      <span className="footing" />
      {peep && !failed && <img className="star" src={peep} alt="" draggable={false} onError={() => setFailed(true)} />}
    </div>
  )
}
