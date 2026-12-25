import { useState } from 'react'
import Title from '../../ui/Title.jsx'
import { getCardText } from '../cardText.js'
import { SCENES } from './cinemaScenes.jsx'
import './Cinema.css'

/** Your cinema: a drawn place that fits the year's genres. */
export default function Cinema({ stats }) {
  const [cinema] = useState(stats.cinema) // as known when the card comes up, so the place never changes
  const { kicker, title, subtitle, joke } = getCardText('cinema', { ...stats, cinema })
  const Scene = SCENES[cinema.id]
  return (
    <div className="cinema" data-cinema={cinema.id}>
      <p className="cinema-kicker arrive-head">{kicker}</p>
      <Title className="cinema-name arrive-head">{title.replaceAll('-', '-\u2060')}</Title>
      <p className="cinema-why arrive-small">{subtitle}</p>
      <p className="cinema-joke arrive-small">{joke}</p>
      <Scene sign={title.startsWith('The morning') ? 'MORNING MATINEE' : 'SATURDAY MATINEE'} />
    </div>
  )
}
