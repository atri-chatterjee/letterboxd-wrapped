import { useState } from 'react'
import Poster from '../../ui/Poster.jsx'
import { getCardText } from '../cardText.js'
import Subtitle from './Subtitle.jsx'
import './Director.css'

const MOST_POSTERS = 12 // the line under them says how many there were in all
const LONG_NAME = 24 // characters, above which the name is set smaller

/** The year's most watched director: their photo, their name in lights and the films. */
export default function Director({ stats }) {
  // As known when the card comes up, so nothing is swapped while it is read.
  const [director] = useState(stats.director)
  const { title, name, subtitle } = getCardText('director', { ...stats, director })
  const posters = director.films.filter((film) => film.poster).slice(0, MOST_POSTERS)
  // All posters come in within 0.8 seconds of each other.
  const step = Math.min(0.2, 0.8 / Math.max(1, posters.length - 1))
  return (
    <>
      <div className="director" data-films={posters.length}>
        <p className="director-kicker focus-in">{title}</p>
        <img className="director-photo focus-in" src={director.photo} alt="" draggable={false} referrerPolicy="no-referrer" />
        <h2 className="director-marquee focus-in" data-long={name.length > LONG_NAME}>{name}</h2>
        {posters.length > 0 && (
          <div className="director-film">
            <ul className="director-strip" aria-hidden="true">
              {posters.map((film, i) => (
                <li key={`${film.title}|${film.year}`} className="focus-in" style={{ '--at': `${1 + i * step}s` }}>
                  <Poster film={film} />
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
      <Subtitle at={2.2}>{subtitle}</Subtitle>
    </>
  )
}
