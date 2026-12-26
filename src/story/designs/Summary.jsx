import { useMemo } from 'react'
import { describeSummary, getSummary } from '../summary.js'
import { getCardText } from '../cardText.js'
import tmdbLogo from '../../ui/tmdb.svg'

/** The image itself, so what is on screen is exactly what gets saved. */
export default function Summary({ stats, image, actions }) {
  const { title } = getCardText('summary', stats)
  const summary = useMemo(() => getSummary(stats), [stats])
  return (
    <div className="summary">
      <h2 className="sr-only">{title}</h2>
      {image.status === 'failed' ? (
        <dl className="list">
          {summary.facts.map(({ value, spoken, label }) => (
            <div key={label}>
              <dt>{spoken ? <><span aria-hidden="true">{value}</span><span className="sr-only">{spoken}</span></> : value}</dt>
              <dd>{label}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <div className="one-sheet">
          {image.url && <img className="focus-in" src={image.url} alt={describeSummary(summary)} width="1080" height="1920" draggable={false} />}
        </div>
      )}
      {actions}
      <p className="tmdb-credit">Powered by <img src={tmdbLogo} alt="TMDB" width="273" height="36" draggable={false} /></p>
    </div>
  )
}
