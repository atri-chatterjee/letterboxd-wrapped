import { useState } from 'react'
import Poster from '../../ui/Poster.jsx'
import { getCardText } from '../cardText.js'
import { starsText } from '../format.js'
import Subtitle from './Subtitle.jsx'
import './HotTake.css'

const LONG_TITLE = 36 // characters, above which the title is set smaller

/** Stars as characters, with a half as ½. */
export const getStars = (rating) => '★'.repeat(Math.floor(rating)) + (rating % 1 ? '½' : '')

const Stars = ({ rating }) => (
  <dd>
    <span aria-hidden="true">{getStars(rating)}</span>
    <span className="sr-only">{starsText(rating)}</span>
  </dd>
)

/** The film you most disagreed with everyone about: its poster, then your stars against theirs. */
export default function HotTake({ stats }) {
  const [hotTake] = useState(stats.hotTake) // as known when the card comes up, so no film is swapped
  const { title, film, subtitle } = getCardText('hot-take', { ...stats, hotTake })
  return (
    <>
      <div className="hot-take">
        <h2 className="focus-in">{title}</h2>
        <div className="hot-take-body">
          <Poster film={film} className="focus-in" style={{ '--at': '0.3s' }} aria-hidden="true" />
          <div className="hot-take-words">
            <h3 className="focus-in" style={{ '--at': '0.5s' }} data-long={film.title.length > LONG_TITLE}>{film.title}</h3>
            <dl>
              <div className="cut-in" style={{ '--at': '0.9s' }}>
                <dt>You</dt>
                <Stars rating={hotTake.rating} />
              </div>
              <div className="cut-in" style={{ '--at': '1.4s' }}>
                <dt>Everyone else</dt>
                <Stars rating={hotTake.everyone} />
              </div>
            </dl>
          </div>
        </div>
      </div>
      <Subtitle at={1.9}>{subtitle}</Subtitle>
    </>
  )
}
