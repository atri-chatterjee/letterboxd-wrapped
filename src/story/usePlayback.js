import { useCallback, useEffect, useRef, useState } from 'react'

const HOLD_MS = 250
const BACK_ZONE = 1 / 3 // the left third of the screen goes back

const isControl = (target) => target.closest?.('button, a, input, select') != null

function usePageHidden() {
  const [hidden, setHidden] = useState(document.hidden)
  useEffect(() => {
    const update = () => setHidden(document.hidden)
    document.addEventListener('visibilitychange', update)
    return () => document.removeEventListener('visibilitychange', update)
  }, [])
  return hidden
}

/** Index of the countdown, which plays before the first card. */
export const COUNTDOWN = -1

/** The last card, however many there turn out to be. The count may not be known yet when it is asked for. */
export const LAST = Infinity

export const jumpToLast = (now) => ({ index: LAST, run: now.run + 1 })

/** Moves one step, staying put at either end. Going back never returns to the countdown. */
export function movePosition(now, step, cardCount, skipped = null) {
  if (now.index === COUNTDOWN && step < 0) return now
  let next = Math.max(0, Math.min(now.index, cardCount - 1) + step)
  if (next === skipped) next += step
  return next >= cardCount ? now : { index: next, run: now.run + 1 }
}

/**
 * Position and pausing for the story: tap the sides, hold to pause, arrow keys,
 * space, Escape (calls onClose, which gets `finish`). `run` changes on every move, so a card's timer can restart.
 */
export function usePlayback(cardCount, onClose, startIndex = 0, skipped = null) {
  const [{ index, run }, setPosition] = useState({ index: startIndex, run: 0 })
  const [paused, setPaused] = useState(false)
  const [held, setHeld] = useState(false)
  const hidden = usePageHidden()
  const press = useRef(null)

  const go = useCallback(
    (step) => setPosition((now) => movePosition(now, step, cardCount, skipped)),
    [cardCount, skipped],
  )
  const restart = useCallback(() => setPosition((now) => ({ index: 0, run: now.run + 1 })), [])
  const finish = useCallback(() => setPosition(jumpToLast), [])
  const togglePaused = useCallback(() => setPaused((now) => !now), [])

  useEffect(() => {
    const onKey = (event) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return
      if (event.target.closest?.('select')) return // its arrows, space and Escape belong to the list
      if (event.key === 'ArrowRight') go(1)
      else if (event.key === 'ArrowLeft') go(-1)
      else if (event.key === 'Escape') onClose(finish)
      else if (event.key === ' ' && !isControl(event.target)) {
        event.preventDefault()
        if (!event.repeat) togglePaused()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [go, onClose, finish, togglePaused])

  // Releases are caught on the window, so a hold always ends wherever it finishes.
  useEffect(() => {
    const release = (event) => {
      if (press.current?.pointerId !== event.pointerId) return
      const { time } = press.current
      press.current = null
      setHeld(false)
      if (event.type === 'pointerup' && event.timeStamp - time < HOLD_MS) {
        go(event.clientX < window.innerWidth * BACK_ZONE ? -1 : 1)
      }
    }
    window.addEventListener('pointerup', release)
    window.addEventListener('pointercancel', release)
    return () => {
      window.removeEventListener('pointerup', release)
      window.removeEventListener('pointercancel', release)
    }
  }, [go])

  const onPointerDown = (event) => {
    if (!event.isPrimary || event.button !== 0 || isControl(event.target)) return
    press.current = { pointerId: event.pointerId, time: event.timeStamp }
    setHeld(true)
  }

  return { index: Math.min(index, cardCount - 1), run, go, restart, finish, paused, togglePaused, running: !paused && !held && !hidden, onPointerDown }
}
