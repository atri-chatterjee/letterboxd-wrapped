import { useEffect, useRef, useState } from 'react'
import { useReducedMotion } from 'motion/react'
import Poster from '../../ui/Poster.jsx'
import { getCardText } from '../cardText.js'
import { getStubs, getTickets } from '../tickets.js'
import { useBox } from './useBox.js'
import './Tickets.css'

const TALL = 1.6 // a ticket's height for its width, as in Tickets.css
const GAP = 10 // px between tickets, as in Tickets.css
const WIDEST = 260
const BIGGER = 1.25 // number 1 for the others, side by side
const STUBS = getStubs().map(({ width, x, y, y2, spin, delay, color }) => (
  { '--s': width, '--x': x, '--y': y, '--y2': y2, '--spin': `${spin}deg`, '--delay': `${delay}s`, background: color }
))

/**
 * Ticket widths { rest, first } that fit the box. A wide box has them all in one row, number 1 last;
 * a tall one has number 1 on top of the others.
 */
function getSizes({ width, height }, count) {
  if (width > height * 1.15) {
    const rest = Math.min((width - GAP * (count - 1)) / (count - 1 + BIGGER), height / TALL / BIGGER, WIDEST / BIGGER)
    return { row: true, rest, first: rest * BIGGER }
  }
  const both = (height - GAP) / TALL // the two widths together that the height has room for
  const rest = Math.min((width - GAP * (count - 2)) / (count - 1), both * 0.4)
  return { row: false, rest, first: Math.min(both - rest, width, WIDEST) }
}

/**
 * The top films as cinema tickets: tear the pack open, then turn them over one by one, from the last
 * number to number 1. A ticket shows its number until it is turned, then only its film's poster.
 * Turning number 1 bursts little red tickets from behind it. `finished` shows them all turned, with no burst.
 */
export default function Tickets({ stats, finished, onShow }) {
  // The five can still change while the pack is shut, as it shows none of them. Tearing it settles them.
  const [tickets, setTickets] = useState(() => getTickets(stats))
  const count = tickets.length
  const [torn, setTorn] = useState(finished)
  const [turned, setTurned] = useState(finished ? count : 0) // how many, from the last number up
  const [burst, setBurst] = useState(false) // while number 1 is making its entrance
  const reducedMotion = useReducedMotion()
  const [area, box] = useBox()
  const keys = useRef(false)
  // After a key press, focus goes on to the next thing to press.
  useEffect(() => {
    if (keys.current) area.current.querySelector('[data-next]')?.focus()
  }, [torn, turned])
  const { title } = getCardText('tickets', stats)
  // Come back to already open: what it shows is settled now, if it wasn't.
  useEffect(() => {
    if (finished) onShow(tickets)
  }, [])
  const tear = () => {
    const now = getTickets(stats)
    const five = now.length ? now : tickets // a new one's poster may not be in yet
    setTickets(five)
    setTorn(true)
    onShow(five)
  }
  const sizes = box && getSizes(box, count)
  const next = count - turned // the rank to turn next; 0 once all are

  const press = (event, act) => {
    keys.current = event.detail === 0
    if (!keys.current) event.currentTarget.blur()
    act()
  }

  const turn = () => {
    setTurned(turned + 1)
    if (next === 1 && !reducedMotion) setBurst(true)
  }

  return (
    <>
      <div className="tickets" ref={area} style={sizes && { '--w': `${Math.floor(sizes.rest)}px` }}>
        <h2 className="sr-only">{title}</h2>
        {sizes && torn && (
          <ul className="ticket-table" data-row={sizes.row} style={{ '--others': count - 1 }}>
            {/* From number 1. In a row they are shown the other way round, so it comes last. */}
            {tickets.map((film) => {
              const over = film.rank > count - turned
              return (
                <li key={film.rank} data-burst={(film.rank === 1 && burst) || undefined} style={{ '--w': `${Math.floor(film.rank === 1 ? sizes.first : sizes.rest)}px` }}>
                  {/* Gone again once number 1 has settled. */}
                  {film.rank === 1 && burst && (
                    <span className="ticket-burst" aria-hidden="true">
                      <i className="ticket-glow" />
                      {STUBS.map((stub, i) => <i key={i} className="ticket-stub" style={stub} />)}
                    </span>
                  )}
                  <button
                    type="button"
                    className="ticket"
                    data-rank={film.rank}
                    data-turned={over || undefined}
                    data-next={film.rank === next || undefined}
                    aria-disabled={film.rank !== next || undefined}
                    aria-label={over ? `Number ${film.rank}: ${film.title}` : `Number ${film.rank}, face down. Turn it over`}
                    onClick={(event) => press(event, () => film.rank === next && turn())}
                    onAnimationEnd={(event) => event.animationName === 'ticket-pop' && setBurst(false)}
                  >
                    <span className="ticket-face ticket-down" aria-hidden="true"><b>{film.rank}</b></span>
                    <span className="ticket-face ticket-up" aria-hidden="true">
                      <Poster film={{ ...film, year: null }} />
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
        {sizes && !finished && (
          <div className="pack-slot">
            <button
              type="button"
              className="pack arrive-picture"
              data-torn={torn || undefined}
              data-next={!torn || undefined}
              aria-label={`Tear open ${title.replace('Y', 'y')}`}
              aria-hidden={torn || undefined}
              tabIndex={torn ? -1 : undefined}
              onClick={(event) => press(event, tear)}
            >
              <span className="pack-strip" aria-hidden="true">Tear here</span>
              <span className="pack-body" aria-hidden="true"><span>{title}</span></span>
            </button>
          </div>
        )}
      </div>
      {/* Keeps its line once all are open, so nothing moves. */}
      <p className="subtitle ticket-tip arrive-small"><span>{!torn ? 'Tap to tear it open' : next ? 'Tap the next ticket' : '\u00a0'}</span></p>
      <p className="sr-only" role="status">{turned > 0 && !finished && `Number ${next + 1}: ${tickets[next].title}`}</p>
    </>
  )
}
