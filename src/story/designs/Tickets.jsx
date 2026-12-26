import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useReducedMotion } from 'motion/react'
import Poster from '../../ui/Poster.jsx'
import { getCardText } from '../cardText.js'
import { SLOW } from '../pace.js'
import { getStubs, getTickets } from '../tickets.js'
import { useBox } from './useBox.js'
import './Tickets.css'

const TALL = 1.6 // a ticket's height for its width, as in Tickets.css
const GAP = 10 // px between tickets, as in Tickets.css
const WIDEST = 260
const BIGGER = 1.25 // number 1 for the others, side by side
// How every visit that isn't a return begins: the pack shut.
const SEALED = { torn: false, turned: 0 } // turned: how many, from the last number up
const TEAR = 800 // ms the pack takes to be out of the way
const TURN = 400 // ms a ticket takes to turn, as in Tickets.css
const BURST = 2000 * SLOW // ms, number 1's entrance in Tickets.css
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
 * The top films as cinema tickets. One tap tears the pack open, and each one after turns the next ticket
 * over, from the last number to number 1. A ticket shows its number until it is turned, then only its film's
 * poster. Turning number 1 bursts little red tickets from behind it. `finished` shows them all turned, with
 * no burst.
 *
 * The player hands over every tap on the screen through `tap`: it returns false once all are open, when a tap
 * is the story's again. A tap while something is still moving is ignored, so a double tap counts once.
 * `onState(busy, midway)` says while something moves, so the story can't go on, and from the tear until all
 * are open.
 */
export default function Tickets({ stats, finished, onShow, tap, onState }) {
  // The five can still change while the pack is shut, as it shows none of them. Tearing it settles them.
  const [tickets, setTickets] = useState(() => getTickets(stats))
  const count = tickets.length
  const [{ torn, turned }, setStage] = useState(() => (finished ? { torn: true, turned: count } : SEALED))
  const [moving, setMoving] = useState(null) // { ms } while the pack tears or a ticket turns
  const [burst, setBurst] = useState(false) // while number 1 is making its entrance
  const reducedMotion = useReducedMotion()
  const [area, box] = useBox()
  const freeAt = useRef(0) // when the next tap counts
  const { title } = getCardText('tickets', stats)
  // Come back to already open: what it shows is settled now, if it wasn't.
  useEffect(() => {
    if (finished) onShow(tickets)
  }, [])
  /** Takes no tap for `ms`. With reduced motion nothing moves, and the pause only stops a double tap. */
  const hold = (ms, still) => {
    freeAt.current = performance.now() + (reducedMotion ? still : ms)
    if (!reducedMotion) setMoving({ ms })
  }
  const tear = () => {
    const now = getTickets(stats)
    const five = now.length ? now : tickets // a new one's poster may not be in yet
    setTickets(five)
    setStage((stage) => ({ ...stage, torn: true }))
    hold(TEAR, TURN)
    onShow(five)
  }
  const sizes = box && getSizes(box, count)
  const next = count - turned // the rank to turn next; 0 once all are

  const turn = () => {
    setStage((stage) => ({ ...stage, turned: turned + 1 }))
    hold(TURN, TURN)
    if (next === 1 && !reducedMotion) setBurst(true)
  }
  useEffect(() => {
    if (!moving) return
    const timer = setTimeout(() => setMoving(null), moving.ms)
    return () => clearTimeout(timer)
  }, [moving])
  // In case the end of the entrance goes unheard, as it can in a hidden tab.
  useEffect(() => {
    if (!burst) return
    const timer = setTimeout(() => setBurst(false), BURST + 3000)
    return () => clearTimeout(timer)
  }, [burst])

  const busy = moving !== null || burst
  const open = torn && turned === count && !burst
  const midway = torn && !open && !finished
  useEffect(() => onState(busy, midway), [busy, midway])

  const press = () => {
    if (burst || performance.now() < freeAt.current) return true
    if (open) return false
    if (!sizes) return true
    if (torn) turn()
    else tear()
    return true
  }
  useLayoutEffect(() => {
    tap.current = press
    return () => { if (tap.current === press) tap.current = null }
  })

  return (
    <>
      <div className="tickets" ref={area} data-waiting={!open || undefined} style={sizes && { '--w': `${Math.floor(sizes.rest)}px` }}>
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
              aria-label={`Tear open ${title.replace('Y', 'y')}`}
              aria-hidden={torn || undefined}
              tabIndex={torn ? -1 : undefined}
            >
              <span className="pack-strip" aria-hidden="true">Tear here</span>
              <span className="pack-body" aria-hidden="true"><span>{title}</span></span>
            </button>
          </div>
        )}
      </div>
      {/* Keeps its line once all are open, so nothing moves. */}
      <p className="subtitle ticket-tip arrive-small"><span>{!torn ? 'Tap anywhere to open' : next ? 'Tap anywhere for the next one' : '\u00a0'}</span></p>
      <p className="sr-only" role="status">{turned > 0 && !finished && `Number ${next + 1}: ${tickets[next].title}`}</p>
    </>
  )
}
