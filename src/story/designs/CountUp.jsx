import { useLayoutEffect, useRef } from 'react'
import { useReducedMotion } from 'motion/react'
import { PACE } from '../pace.js'

// With the headline, as the other slides' headlines arrive.
const DELAY = 640 / PACE
const DURATION = 580 / PACE

/** The number on screen `elapsed` ms after the card comes up. */
export const countAt = (elapsed, count) => Math.round(count * Math.min(1, Math.max(0, (elapsed - DELAY) / DURATION)))

/**
 * Counts from 0 to `count`. Written from here because WebKit doesn't redraw a CSS counter while it
 * animates. The hidden total keeps the width steady.
 */
export default function CountUp({ count, suffix = '' }) {
  const now = useRef(null)
  const still = useReducedMotion()
  useLayoutEffect(() => {
    const number = now.current
    let start = null
    let frame = null
    const draw = (time) => {
      start ??= time
      const value = countAt(time - start, count)
      number.textContent = `${value}${suffix}`
      if (value < count) frame = requestAnimationFrame(draw)
    }
    if (still || number.closest('[data-back]')) number.textContent = `${count}${suffix}`
    else {
      number.textContent = `0${suffix}`
      frame = requestAnimationFrame(draw)
    }
    return () => cancelAnimationFrame(frame)
  }, [count, suffix, still])
  return (
    <span className="tally-number" aria-hidden="true">
      <span ref={now} className="tally-now" />
      <span className="tally-total">{count}{suffix}</span>
    </span>
  )
}
