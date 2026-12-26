import { memo, useLayoutEffect, useMemo, useState } from 'react'
import { parseDay } from '../../data/dates.js'
import { isLoaded } from '../../data/images.js'
import { filmKey } from '../../data/parseDiary.js'
import Poster from '../../ui/Poster.jsx'
import { getCardText } from '../cardText.js'
import { monthName, weekdayName } from '../format.js'
import { getShown } from './charts.jsx'
import Subtitle from './Subtitle.jsx'
import { useBox } from './useBox.js'
import { getDays, POSTER_GAP } from './week.js'
import './MonthAndDay.css'

const HAS_POSTERS = Boolean(import.meta.env.HAS_POSTERS)
const WEEK = [1, 2, 3, 4, 5, 6, 0] // Monday first, so the weekend stays together
const DayPoster = memo(Poster) // the films don't change, so answers that come in leave them alone

/** Each day's posters, Sunday first: one per viewing, in the order they were watched, if its image has loaded. */
export function getWeekPosters({ credits, posterWall }, isLoaded) {
  const films = new Map(posterWall.map((film) => [filmKey(film.title, film.year), film]))
  const viewings = credits.map(({ title, year, watchedDate }) => ({ ...films.get(filmKey(title, year)), weekday: parseDay(watchedDate).weekday }))
  return Array.from({ length: 7 }, (_, day) => getShown(viewings.filter(({ weekday }) => weekday === day), isLoaded))
}

/** Twelve bars, green for the busiest. */
function Months({ stats: { months, busiestMonth: { tied, count } } }) {
  return (
    <div className="months arrive-picture" aria-hidden="true">
      {months.map((films, month) => (
        <div key={month} className="month" data-peak={tied.includes(month)}>
          <i style={{ '--share': films / count, '--i': month }} />
          <span>{monthName(month)[0]}</span>
        </div>
      ))}
    </div>
  )
}

/** The favorite day's posters, or both days' when two tie. Calls onNoLayout, before anything shows, if they can't be laid out. */
function FavoritePosters({ days, posters, onNoLayout }) {
  const [area, box] = useBox()
  const label = { width: 0, height: days.length > 1 ? 22 : 0, gap: 8 }
  const fit = useMemo(
    () => box && getDays(days.map((day) => posters[day].length), box.width, box.height, label),
    [box, posters],
  )
  useLayoutEffect(() => {
    if (box && !fit) onNoLayout()
  }, [box, fit])
  const layout = fit && { '--across': fit.across, '--per-line': fit.perLine, '--poster': `${fit.poster}px`, '--gap': `${fit.poster * POSTER_GAP}px` }
  return (
    <div className="favorite-days" ref={area} aria-hidden="true">
      {fit && (
        <div style={layout}>
          {days.map((day, i) => (
            <div key={day}>
              {days.length > 1 && <p>{weekdayName(day).slice(0, 3)}</p>}
              <div>{posters[day].map((film, j) => <DayPoster key={j} film={film} />)}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

/** A seating plan: a row per day, a seat per film, green for the favorite. */
function Seats({ stats: { weekdays, favoriteWeekday: { tied, count } } }) {
  return (
    <div className="seating" data-crowded={count > 30} style={{ '--most': count }} aria-hidden="true">
      {WEEK.map((day, row) => (
        <div key={day} className="seat-row" data-peak={tied.includes(day)}>
          <span>{weekdayName(day).slice(0, 3)}</span>
          <div>{Array.from({ length: weekdays[day] }, (_, i) => <i key={i} />)}</div>
        </div>
      ))}
    </div>
  )
}

/** Posters under the favorite day or, without any for it, the seating plan. */
function FavoriteDay({ stats }) {
  // Settled when the card comes up, like the wall, so late posters move nothing.
  const [posters] = useState(() => (HAS_POSTERS ? getWeekPosters(stats, isLoaded) : []))
  const [canFit, setCanFit] = useState(true)
  const days = WEEK.filter((day) => stats.favoriteWeekday.tied.includes(day) && posters[day]?.length > 0)
  return canFit && days.length
    ? <FavoritePosters days={days} posters={posters} onNoLayout={() => setCanFit(false)} />
    : <Seats stats={stats} />
}

/** The busiest month, then the favorite weekday: whichever of the two the year can tell. */
export default function MonthAndDay({ stats }) {
  const { month, day } = getCardText('month-day', stats)
  const after = month ? '0.58s' : '0s' // the day follows the month
  return (
    <div className="month-day" data-single={!(month && day)}>
      {month && (
        <section>
          <h2 className="arrive-head">{month.title}</h2>
          <Months stats={stats} />
          <Subtitle>{month.subtitle}</Subtitle>
        </section>
      )}
      {day && (
        <section style={{ '--after': after }}>
          <h2 className="arrive-head">{day.title}</h2>
          <div className="month-day-body arrive-picture"><FavoriteDay stats={stats} /></div>
          <Subtitle>{day.subtitle}</Subtitle>
        </section>
      )}
    </div>
  )
}
