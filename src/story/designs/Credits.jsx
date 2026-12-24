import { parseDay } from '../../data/dates.js'
import { getCardText } from '../cardText.js'
import { monthName } from '../format.js'

const MOST_LINES = 40 // up to this many films, each title gets a line of its own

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

/** Every film, month by month. A longer year runs its titles together, like a list of extras. */
export default function Credits({ stats }) {
  const { title, subtitle } = getCardText('credits', stats)
  const { credits } = stats
  return (
    // Without motion this is an ordinary list to scroll, so it has to take focus.
    <div className="credits-window" tabIndex={0} role="region" aria-label={title}>
      <div className="credits">
        <h2>{title}</h2>
        {groupByMonth(credits).map(({ month, films }) => (
          <section key={month}>
            <h3>{monthName(month)}</h3>
            <ol className={credits.length <= MOST_LINES ? 'credit-lines' : 'credit-crowd'}>
              {films.map((film) => <li key={film.id}>{film.title}</li>)}
            </ol>
          </section>
        ))}
        <p className="credits-end">{subtitle}</p>
      </div>
    </div>
  )
}
