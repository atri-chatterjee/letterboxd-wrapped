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
  // Both rows are sized for the longer one, so the posters match. A tall screen has room for three.
  const slots = Math.max(2, ...people.map((person) => person.posters.length))
  // One size for both names, set by whichever needs the smaller one.
  const word = Math.max(8, ...people.map((person) => longestWord(person.name)))
  const long = people.some((person) => person.name.length > 24)
  return (
    <div className="people" data-count={people.length} data-long={long} style={{ '--word': word, '--slots': slots, '--narrow-slots': Math.min(slots, 3) }}>
      <h2 className="people-title arrive-head">{title}</h2>
      <ul>
        {people.map(({ kind, role, name, photo, line, posters }) => (
          <li key={kind} className="person" data-kind={kind}>
            <img className="person-photo arrive-picture" src={photo} alt="" draggable={false} referrerPolicy="no-referrer" />
            {role && <p className="person-role arrive-small">{role}</p>}
            <div className="person-sign arrive-small">
              <p className="person-name">{name}</p>
            </div>
            {posters.length > 0 && (
              <ul className="person-films arrive-picture">
                {posters.map((film) => (
                  <li key={`${film.title}|${film.year}`}><img src={film.poster} alt={film.title} draggable={false} referrerPolicy="no-referrer" /></li>
                ))}
              </ul>
            )}
            <p className="person-line arrive-small">{line}</p>
          </li>
        ))}
      </ul>
    </div>
  )
}
