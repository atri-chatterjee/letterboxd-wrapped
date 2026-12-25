import { useState } from 'react'
import { getCardText } from '../cardText.js'
import './Director.css'

/** The longest part of a name that can't be broken, so it is sized to fit. */
const longestWord = (name) => Math.max(...name.split(/[\s-]+/).map((word) => word.length))

/** The year's most watched director and actor, side by side, or whichever one there is. */
export default function Director({ stats }) {
  // As known when the card comes up, so nothing is swapped while it is read.
  const [{ director, actor }] = useState(() => ({ director: stats.director, actor: stats.actor }))
  const { title, people } = getCardText('director', { ...stats, director, actor })
  return (
    <div className="people" data-count={people.length}>
      <h2 className="people-title arrive-head">{title}</h2>
      <ul>
        {people.map(({ kind, role, name, photo, line }) => (
          <li key={kind} className="person" data-kind={kind}>
            {role && <p className="person-role arrive-small">{role}</p>}
            <img className="person-photo arrive-picture" src={photo} alt="" draggable={false} referrerPolicy="no-referrer" />
            <div className="person-sign arrive-small">
              <p className="person-name" style={{ '--word': Math.max(8, longestWord(name)) }} data-long={name.length > 24}>{name}</p>
            </div>
            <p className="person-line arrive-small">{line}</p>
          </li>
        ))}
      </ul>
    </div>
  )
}
