import { useState } from 'react'
import Poster from '../../ui/Poster.jsx'
import { getCardText } from '../cardText.js'
import { averageText, starsText } from '../format.js'
import Subtitle from './Subtitle.jsx'
import './RatingsAndTake.css'

const LONG_TITLE = 36 // characters, above which the title is set smaller

/** Stars as characters, with a half as ½. */
export const getStars = (rating) => '★'.repeat(Math.floor(rating)) + (rating % 1 ? '½' : '')

const Stars = ({ rating }) => (
  <dd>
    <span aria-hidden="true">{getStars(rating)}</span>
    <span className="sr-only">{starsText(rating)}</span>
  </dd>
)

/** The average rating over its spread, the most given one in green. */
function Spread({ ratings: { average, distribution } }) {
  const most = Math.max(...distribution.map((step) => step.count))
  return (
    <div className="ratings arrive-picture" aria-hidden="true">
      <div className="rating-columns">
        {distribution.map(({ rating, count }, i) => (
          <i key={rating} data-peak={count === most} style={{ '--share': count / most, '--i': i }} />
        ))}
      </div>
      <div className="stars" style={{ '--lit': `${average * 20}%` }} />
    </div>
  )
}

/**
 * The average rating, then the hottest take: the film where your stars are furthest from everyone's. A
 * year without one, or whose lookup isn't in when the card comes up, has the average alone.
 */
export default function RatingsAndTake({ stats }) {
  const [hotTake] = useState(stats.hotTake) // as known when the card comes up, so nothing appears or changes later
  const { title, subtitle, take } = getCardText('ratings', { ...stats, hotTake })
  return (
    <div className="take" data-single={!take}>
      <section>
        <h2 className="arrive-head">{title}</h2>
        <div className="take-body"><Spread ratings={stats.ratings} /></div>
        <Subtitle>{subtitle}</Subtitle>
      </section>
      {take && (
        <section style={{ '--after': '0.58s' }}>
          <h2 className="arrive-head" data-long={take.title.length > LONG_TITLE}>{take.title}</h2>
          <div className="take-body">
            <div className="take-film">
              <Poster film={take.film} className="arrive-picture" aria-hidden="true" />
              <dl className="arrive-small">
                <div><dt>You</dt><Stars rating={hotTake.rating} /></div>
                <div><dt>Everyone else</dt><Stars rating={hotTake.everyone} /></div>
              </dl>
            </div>
          </div>
          <Subtitle>{take.subtitle}</Subtitle>
        </section>
      )}
    </div>
  )
}
