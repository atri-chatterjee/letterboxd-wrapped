import { useState } from 'react'
import { getCardText } from '../cardText.js'
import { countryName, layFlags } from '../countries.js'
import { FLAG_HEIGHTS } from '../flagHeights.js'
import { flagUrl } from '../../data/flagUrl.js'
import { useBox } from './useBox.js'
import './Countries.css'

/** A wall of flags, one for each country of the year's films, larger for more films. */
export default function Countries({ stats }) {
  // As known when the card comes up, so the number never changes while it is read.
  const [countries] = useState(stats.countries)
  const [area, box] = useBox()
  const { title } = getCardText('countries', { countries })
  const gap = countries.length > 12 ? 9 : 16
  const rows = box && layFlags(countries.map(({ code, count }) => ({ count, ratio: 480 / FLAG_HEIGHTS[code] })), box, gap)
  let next = 0
  return (
    <div className="countries">
      <h2 className="countries-title arrive-head">{title}</h2>
      <div className="countries-wall arrive-picture" ref={area} style={{ gap }} role="img" aria-label={countries.map(({ code }) => countryName(code)).join(', ')}>
        {rows?.map((row) => (
          <div key={next} className="countries-row" style={{ gap }}>
            {row.map(({ width, height }) => {
              const { code } = countries[next++]
              return <img key={code} src={flagUrl(code)} alt="" data-code={code} style={{ width: Math.floor(width), height: Math.floor(height) }} />
            })}
          </div>
        ))}
      </div>
    </div>
  )
}
