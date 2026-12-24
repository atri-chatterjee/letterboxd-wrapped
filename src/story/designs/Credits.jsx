import { useState } from 'react'
import { parseDay } from '../../data/dates.js'
import { isLoaded } from '../../data/images.js'
import { filmKey } from '../../data/parseDiary.js'
import { getCardText } from '../cardText.js'
import { monthName } from '../format.js'
import { SLOW } from '../pace.js'
import { getShown } from './charts.jsx'

const HAS_POSTERS = Boolean(import.meta.env.HAS_POSTERS)

const MOST_LINES = 40 // up to this many films, each title gets a line of its own

/** How long the roll takes, before SLOW: longer for a longer year, up to a limit, and time to read a short list. */
export const getRollSeconds = (films) => Math.max(8, Math.min(45, Math.round(7 + films * 0.42)) / 2.5)

/** [{ month, films }] for the months with films, both in the order watched. */
export function groupByMonth(credits) {
  const months = []
  for (const film of credits) {
    const { month } = parseDay(film.watchedDate)
    if (months.at(-1)?.month !== month) months.push({ month, films: [] })
    months.at(-1).films.push(film)
  }
  return months
}

/**
 * The months, each with `posters`: one per viewing, in the order watched, for the films whose
 * image has loaded. The others are left out, so there is never an empty place.
 */
export function getCreditMonths({ credits, posterWall }, isLoaded) {
  const urls = new Map(posterWall.map(({ title, year, poster }) => [filmKey(title, year), poster]))
  return groupByMonth(credits).map(({ month, films }) => ({
    month,
    films,
    posters: getShown(films.map(({ id, title, year }) => ({ id, poster: urls.get(filmKey(title, year)) })), isLoaded),
  }))
}

/**
 * Every film, month by month, as its poster. A month without any posters names its films
 * instead, and a longer year runs its titles together, like a list of extras.
 */
export default function Credits({ stats }) {
  const { title, subtitle } = getCardText('credits', stats)
  const { credits } = stats
  // Settled when the card comes up, so nothing jumps while it rolls.
  const [months] = useState(() => (HAS_POSTERS ? getCreditMonths(stats, isLoaded) : groupByMonth(credits)))
  return (
    // Without motion this is an ordinary list to scroll, so it has to take focus.
    <div className="credits-window" tabIndex={0} role="region" aria-label={title}>
      <div className="credits" style={{ '--roll': `${getRollSeconds(credits.length) * SLOW}s` }}>
        <h2>{title}</h2>
        {months.map(({ month, films, posters }) => (
          <section key={month}>
            <h3>{monthName(month)}</h3>
            {posters?.length > 0 && (
              <div className="credit-posters" data-long={credits.length > MOST_LINES} aria-hidden="true">
                {posters.map(({ id, poster }) => (
                  <img key={id} src={poster} alt="" width="342" height="513" referrerPolicy="no-referrer" draggable={false} />
                ))}
              </div>
            )}
            {/* Under posters the names are still there for screen readers. */}
            <ol className={posters?.length > 0 ? 'sr-only' : credits.length <= MOST_LINES ? 'credit-lines' : 'credit-crowd'}>
              {films.map((film) => <li key={film.id}>{film.title}</li>)}
            </ol>
          </section>
        ))}
        <p className="credits-end">{subtitle}</p>
      </div>
    </div>
  )
}
