import { memo, useLayoutEffect, useRef, useState } from 'react'
import { parseDay } from '../../data/dates.js'
import { isLoaded } from '../../data/images.js'
import Poster from '../../ui/Poster.jsx'
import Title from '../../ui/Title.jsx'
import { getCardText } from '../cardText.js'
import { averageText, monthName } from '../format.js'
import Subtitle from './Subtitle.jsx'
import { useBox } from './useBox.js'
import CountUp from './CountUp.jsx'

// Known from the start, so the layout never changes when the images arrive.
const HAS_POSTERS = Boolean(import.meta.env.HAS_POSTERS)

const FRAME = { width: 4, height: 3, gap: 0.8 }
const MAX_STEPS = 60 // the most groups the frames light up in
const MOST_BLURRED = 40 // more posters than this cut in, which is lighter work than a blur
const LIGHTING = 1.6 // seconds, the same as the counting number

/** Lays out one frame per film in a block, as SVG paths that light up in order. */
export function getFrames(count) {
  const columns = Math.ceil(Math.sqrt(count * 1.3))
  const rows = Math.ceil(count / columns)
  const [across, down] = [FRAME.width + FRAME.gap, FRAME.height + FRAME.gap]
  const perStep = Math.ceil(count / MAX_STEPS)
  const steps = Array.from({ length: Math.ceil(count / perStep) }, () => '')
  for (let i = 0; i < count; i += 1) {
    const [x, y] = [(i % columns) * across, Math.floor(i / columns) * down]
    steps[Math.floor(i / perStep)] += `M${x.toFixed(1)} ${y.toFixed(1)}h${FRAME.width}v${FRAME.height}h-${FRAME.width}z`
  }
  return { columns, width: columns * across - FRAME.gap, height: rows * down - FRAME.gap, steps }
}

const WALL_GAP = 0.06 // between posters, as a share of a poster's width

/**
 * Lays `count` posters out in a box: as large as they can be, give or take a little if
 * that fills the last row better. Returns the columns and a poster's width in pixels.
 */
export function getWall(count, width, height) {
  const layouts = Array.from({ length: count }, (_, i) => {
    const columns = i + 1
    const rows = Math.ceil(count / columns)
    const poster = Math.min(
      width / (columns + (columns - 1) * WALL_GAP),
      height / (rows * 1.5 + (rows - 1) * WALL_GAP),
    )
    return { columns, poster, empty: (rows * columns - count) / columns }
  })
  const largest = Math.max(...layouts.map(({ poster }) => poster))
  const { columns, poster } = layouts
    .filter((layout) => layout.poster >= largest * 0.9)
    .reduce((best, layout) => (layout.empty < best.empty || (layout.empty === best.empty && layout.poster > best.poster) ? layout : best))
  return { columns, poster }
}

// The wall's films don't change, so answers that come in leave its hundreds of posters alone.
const WallPoster = memo(Poster)

/** The posters a wall can show at once, without an empty tile: those whose image has loaded. */
export const getShown = (films, isLoaded) => films.filter(({ poster }) => poster && isLoaded(poster))

/** The posters that are ready when the card comes up. Later ones are left out, so nothing moves. */
function PosterWall({ films }) {
  const [wall, box] = useBox()
  const { columns, poster } = box ? getWall(films.length, box.width, box.height) : { columns: 1, poster: 0 }
  const lastRow = films.length % columns
  const lastRowAt = lastRow ? films.length - lastRow : -1
  // Each poster is two tracks wide, so a short last row can be centered on a half step.
  const layout = { '--tracks': columns * 2, '--poster': `${poster}px`, '--gap': `${poster * WALL_GAP}px` }
  return (
    <div className="wall" ref={wall} aria-hidden="true">
      <div className="wall-posters" style={layout}>
        {films.map((film, i) => (
          <div
            key={i}
            className={films.length > MOST_BLURRED ? 'cut-in' : 'focus-in'}
            style={{
              '--at': `${0.3 + (LIGHTING * i) / films.length}s`,
              gridColumnStart: i === lastRowAt ? columns - lastRow + 1 : undefined,
            }}
          >
            <WallPoster film={film} />
          </div>
        ))}
      </div>
    </div>
  )
}

/** The number counts up while every film lights a frame, or posters fill a wall. */
export function Total({ stats }) {
  const { title, subtitle } = getCardText('total', stats)
  const count = stats.totalEntries
  const { columns, width, height, steps } = getFrames(count)
  // Settled when the card comes up. Without any poster by then, it's the frames.
  const [posters] = useState(() => (HAS_POSTERS ? getShown(stats.posterWall, isLoaded) : []))
  const hasWall = posters.length > 0
  return (
    <>
      <div className="split" data-wall={hasWall}>
        <h2 className="tally" style={{ '--digits': String(count).length }}>
          <span className="sr-only">{title}</span>
          <CountUp count={count} />
          <span aria-hidden="true">{title.split(' ')[1]}</span>
        </h2>
        {hasWall ? (
          <PosterWall films={posters} />
        ) : count > 0 && (
          <svg className="frames" viewBox={`0 0 ${width} ${height}`} style={{ '--columns': columns }} aria-hidden="true">
            {steps.map((path, i) => (
              <path key={i} d={path} className="cut-in" style={{ '--at': `${0.3 + (LIGHTING * (i + 1)) / steps.length}s` }} />
            ))}
          </svg>
        )}
      </div>
      <Subtitle at={2.2}>{subtitle}</Subtitle>
    </>
  )
}

/** Twelve columns of light, one per month. */
export function BusiestMonth({ stats }) {
  const { title, subtitle } = getCardText('busiest-month', stats)
  const { tied, count } = stats.busiestMonth
  return (
    <>
      <div className="months-body">
        <Title className="focus-in">{title}</Title>
        <div className="months" aria-hidden="true">
          {stats.months.map((films, month) => (
            <div key={month} className="month" data-peak={tied.includes(month)}>
              <i style={{ '--share': films / count, '--i': month }} />
              <span>{monthName(month)[0]}</span>
            </div>
          ))}
        </div>
      </div>
      <Subtitle at={1.7}>{subtitle}</Subtitle>
    </>
  )
}

const MOST_IN_FRAME = 3 // posters for one day; the rest become a count

/** A strip's length in poster widths. The spaces match .strip-days in designs.css. */
export function getStripLength(days) {
  const frames = days.map(({ films }) => {
    const posters = Math.min(films.length, MOST_IN_FRAME)
    return posters + (posters - 1) * 0.06 + 2 * 0.08
  })
  return frames.reduce((sum, width) => sum + width, 0) + (days.length - 1) * 0.1
}

const longestWord = (title) => Math.max(...title.split(/\s+/).map((word) => word.length))

/** A strip of film with a frame per day, holding what was watched. It runs through if it is long. */
export function Streak({ stats }) {
  const { title, subtitle } = getCardText('streak', stats)
  const { days } = stats.longestStreak
  // The height left under the heading, which may wrap. Short tall screens size the posters by it.
  const body = useRef(null)
  const [room, setRoom] = useState(null)
  useLayoutEffect(() => {
    const heading = body.current.firstElementChild
    const measure = () => setRoom(body.current.clientHeight - heading.offsetHeight)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(body.current)
    observer.observe(heading)
    return () => observer.disconnect()
  }, [])
  return (
    <>
      <div className="streak-body" ref={body} style={{ '--room': room === null ? undefined : `${room}px` }}>
        <Title className="focus-in">{title}</Title>
        <div className="strip" style={{ '--length': getStripLength(days) }} aria-hidden="true">
          <div className="strip-days">
            {days.map(({ date, films }) => {
              const { month, day } = parseDay(date)
              const more = films.length - MOST_IN_FRAME
              return (
                <div key={date} className="strip-day">
                  <div>
                    {films.slice(0, MOST_IN_FRAME).map((film, i) => (
                      <Poster key={i} film={film} style={{ '--word': longestWord(film.title) }} />
                    ))}
                  </div>
                  <p><span>{`${monthName(month).slice(0, 3)} ${day}`}</span>{more > 0 && <b>+{more}</b>}</p>
                </div>
              )
            })}
          </div>
        </div>
      </div>
      <Subtitle at={1.5}>{subtitle}</Subtitle>
    </>
  )
}

/** Five stars, lit up to the average. Each half star holds up the films that got it. */
export function Ratings({ stats }) {
  const { title, subtitle } = getCardText('ratings', stats)
  const { average, distribution } = stats.ratings
  const most = Math.max(...distribution.map((step) => step.count))
  return (
    <>
      <div className="split">
        <h2 className="tally" style={{ '--digits': averageText(average).length }}>
          <span className="sr-only">{title}</span>
          <span className="tally-number focus-in" aria-hidden="true">{averageText(average)}</span>
          <span aria-hidden="true">{title.split(' ')[1]}</span>
        </h2>
        <div className="ratings" aria-hidden="true">
          <div className="rating-columns">
            {distribution.map(({ rating, count }, i) => (
              <i key={rating} data-peak={count === most} style={{ '--share': count / most, '--i': i }} />
            ))}
          </div>
          <div className="stars" style={{ '--lit': `${average * 20}%` }} />
        </div>
      </div>
      <Subtitle at={1.9}>{subtitle}</Subtitle>
    </>
  )
}

const SMALLEST = 0.28 // a decade with hardly any films, next to the favorite at 1

/** Decades set in type, each as large as its share of the year. */
export function Decade({ stats }) {
  const { title, subtitle } = getCardText('decade', stats)
  const { favoriteDecade, decades } = stats
  const sized = decades.map(({ decade, count }) => ({
    decade,
    size: SMALLEST + (1 - SMALLEST) * (count / favoriteDecade.count),
  }))
  return (
    <>
      <h2 className="sr-only">{title}</h2>
      <div className="decades" style={{ '--total': sized.reduce((sum, { size }) => sum + size, 0), '--gaps': sized.length - 1 }} aria-hidden="true">
        {sized.map(({ decade, size }, i) => (
          <p key={decade} className="line-in" data-peak={decade === favoriteDecade.decade} style={{ '--size': size, '--i': i * 0.6 }}>
            {decade}s
          </p>
        ))}
      </div>
      <Subtitle at={0.9 + decades.length * 0.17}>{subtitle}</Subtitle>
    </>
  )
}
