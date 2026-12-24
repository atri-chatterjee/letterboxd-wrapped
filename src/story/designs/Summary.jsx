import { useMemo } from 'react'
import { describeSummary, getSummary } from '../summary.js'
import { getCardText } from '../cardText.js'
import Title from '../../ui/Title.jsx'
import tmdbLogo from '../../ui/tmdb.svg'

/** The image itself, so what is on screen is exactly what gets saved. */
export default function Summary({ stats, image, actions }) {
  const { title } = getCardText('summary', stats)
  const summary = useMemo(() => getSummary(stats), [stats])
  return (
    <div className="summary">
      {image.status === 'failed' ? (
        <dl className="list">
          {summary.facts.map(({ value, label }) => (
            <div key={label}><dt>{value}</dt><dd>{label}</dd></div>
          ))}
        </dl>
      ) : (
        <div className="one-sheet">
          {image.url && <img className="focus-in" src={image.url} alt={describeSummary(summary)} width="1080" height="1920" draggable={false} />}
        </div>
      )}
      <div className="summary-side">
        <Title className="focus-in">{title}</Title>
        {actions}
      </div>
      <p className="tmdb-credit">Powered by <img src={tmdbLogo} alt="TMDB" width="273" height="36" draggable={false} /></p>
    </div>
  )
}
