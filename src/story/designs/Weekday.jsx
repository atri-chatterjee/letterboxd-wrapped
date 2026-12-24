import { memo, useLayoutEffect, useMemo, useState } from 'react'
import { parseDay } from '../../data/dates.js'
import { isLoaded } from '../../data/images.js'
import { filmKey } from '../../data/parseDiary.js'
import Poster from '../../ui/Poster.jsx'
import Title from '../../ui/Title.jsx'
import { getCardText } from '../cardText.js'
import { weekdayName } from '../format.js'
import { getShown } from './charts.jsx'
import Subtitle from './Subtitle.jsx'
import { useBox } from './useBox.js'
import { getWeek, POSTER_GAP } from './week.js'

const HAS_POSTERS = Boolean(import.meta.env.HAS_POSTERS)
const WEEK = [1, 2, 3, 4, 5, 6, 0] // Monday first, so the weekend stays together
const DayPoster = memo(Poster) // the films don't change, so answers that come in leave them alone

/** Each day's posters, Sunday first: one per viewing, in the order they were watched, if its image has loaded. */
export function getWeekPosters({ credits, posterWall }, isLoaded) {
  const films = new Map(posterWall.map((film) => [filmKey(film.title, film.year), film]))
  const viewings = credits.map(({ title, year, watchedDate }) => ({ ...films.get(filmKey(title, year)), weekday: parseDay(watchedDate).weekday }))
  return Array.from({ length: 7 }, (_, day) => getShown(viewings.filter(({ weekday }) => weekday === day), isLoaded))
}

/** Days side by side, each with its name, how many films it had, and their posters. */
function Days({ days, posters, counts, fit, className, firstRow }) {
  const { across, onTop, perLine, poster } = fit
  const layout = { '--across': across, '--per-line': perLine, '--poster': `${poster}px`, '--gap': `${poster * POSTER_GAP}px` }
  return (
    <div className={`week-days ${className}`} data-on-top={onTop} style={layout}>
      {days.map((day, i) => (
        <div key={day} className="week-day line-in" style={{ '--i': firstRow + i * 0.5 }}>
          <p><span>{weekdayName(day).slice(0, 3)}</span> <b>{counts[day]}</b></p>
          <div>{posters[day].map((film, j) => <DayPoster key={j} film={film} />)}</div>
        </div>
      ))}
    </div>
  )
}

/**
 * The favorite day in large posters, the others smaller below. The counts include films
 * without a poster. Calls onNoLayout, before anything shows, if the posters can't be laid out.
 */
function Week({ posters, stats, onNoLayout }) {
  const [area, box] = useBox()
  const { weekdays, favoriteWeekday: { tied, count } } = stats
  const favorites = WEEK.filter((day) => tied.includes(day))
  const others = WEEK.filter((day) => !tied.includes(day))
  const font = box ? Math.min(20, Math.max(12, Math.min(box.width, box.height) / 22)) : 12
  const label = { width: font * (3.4 + String(count).length * 0.65), height: font * 1.4, gap: font * 0.8 }
  const week = useMemo(
    () => box && getWeek(favorites.map((day) => posters[day].length), others.map((day) => posters[day].length), box.width, box.height, label),
    [box, posters],
  )
  useLayoutEffect(() => {
    if (box && !week) onNoLayout()
  }, [box, week])
  return (
    <div className="week" ref={area} style={{ '--label': `${label.width}px`, '--label-height': `${label.height}px`, '--day-gap': `${label.gap}px`, fontSize: `${font}px` }} aria-hidden="true">
      {week && (
        <>
          <Days className="week-favorite" days={favorites} posters={posters} counts={weekdays} fit={week.favorite} firstRow={0} />
          <Days className="week-others" days={others} posters={posters} counts={weekdays} fit={week.others} firstRow={1} />
        </>
      )}
    </div>
  )
}

/** A seating plan: a row per day, a seat per film, velvet for the favorite. */
function Seats({ stats: { weekdays, favoriteWeekday: { tied, count } } }) {
  return (
    <div className="seating" style={{ '--most': count }} aria-hidden="true">
      {WEEK.map((day, row) => (
        <div key={day} className="seat-row line-in" data-peak={tied.includes(day)} style={{ '--i': row * 0.6 }}>
          <span>{weekdayName(day).slice(0, 3)}</span>
          <div>{Array.from({ length: weekdays[day] }, (_, i) => <i key={i} />)}</div>
        </div>
      ))}
    </div>
  )
}

/** Every film's poster under its weekday or, without any for the favorite day, a seating plan. */
export default function Weekday({ stats }) {
  const { title, subtitle } = getCardText('weekday', stats)
  // Settled when the card comes up, like the wall, so late posters move nothing.
  const [posters] = useState(() => (HAS_POSTERS ? getWeekPosters(stats, isLoaded) : []))
  const [canFit, setCanFit] = useState(true)
  const hasPosters = canFit && stats.favoriteWeekday.tied.some((day) => posters[day]?.length > 0)
  return (
    <>
      <div className="house" data-posters={hasPosters}>
        <Title className="focus-in">{title}</Title>
        {hasPosters ? <Week posters={posters} stats={stats} onNoLayout={() => setCanFit(false)} /> : <Seats stats={stats} />}
      </div>
      <Subtitle at={1.9}>{subtitle}</Subtitle>
    </>
  )
}
