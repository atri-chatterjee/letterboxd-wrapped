import { useState } from 'react'
import Title from '../../ui/Title.jsx'
import { getCardText } from '../cardText.js'
import { CINEMA_PHOTOS } from '../cinemaPhotos.js'
import './Cinema.css'

/** Your cinema: a photo of a place that fits the year's genres. Without the photo, the words alone. */
export default function Cinema({ stats }) {
  const [cinema] = useState(stats.cinema) // as known when the card comes up, so the place never changes
  const [failed, setFailed] = useState(false)
  const { kicker, title, subtitle, joke } = getCardText('cinema', { ...stats, cinema })
  const { src, focus } = CINEMA_PHOTOS[cinema.id]
  return (
    <div className="cinema" data-cinema={cinema.id} data-no-photo={failed || undefined}>
      <p className="cinema-kicker arrive-head">{kicker}</p>
      <Title className="cinema-name arrive-head">{title}</Title>
      <p className="cinema-why arrive-small">{subtitle}</p>
      <p className="cinema-joke arrive-small">{joke}</p>
      {!failed && <img className="cinema-scene arrive-picture" src={src} style={{ objectPosition: focus }} alt="" aria-hidden="true" draggable="false" onError={() => setFailed(true)} />}
    </div>
  )
}
