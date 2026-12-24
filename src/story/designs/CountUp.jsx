import { useLayoutEffect, useRef } from 'react'
import { useReducedMotion } from 'motion/react'
import { PACE } from '../pace.js'

const DELAY = 300 / PACE
const DURATION = 1600 / PACE

/** The number on screen after `elapsed` ms of the movie. */
export const countAt = (elapsed, count) => Math.round(count * Math.min(1, Math.max(0, (elapsed - DELAY) / DURATION)))

/**
 * Counts from 0 to `count`, holding still while the movie is paused. Written from here because
 * WebKit doesn't redraw a CSS counter while it animates. The hidden total keeps the width steady.
 */
export default function CountUp({ count }) {
  const now = useRef(null)
  const still = useReducedMotion()
  useLayoutEffect(() => {
    const number = now.current
    const story = number.closest('[data-running]')
    let elapsed = 0
    let last = null
    let frame = null
    const draw = (time) => {
      if (last !== null && story?.dataset.running !== 'false') elapsed += time - last
      last = time
      const value = countAt(elapsed, count)
      number.textContent = value
      if (value < count) frame = requestAnimationFrame(draw)
    }
    if (still) number.textContent = count
    else {
      number.textContent = 0
      frame = requestAnimationFrame(draw)
    }
    return () => cancelAnimationFrame(frame)
  }, [count, still])
  return (
    <span className="tally-number" aria-hidden="true">
      <span ref={now} className="tally-now" />
      <span className="tally-total">{count}</span>
    </span>
  )
}
