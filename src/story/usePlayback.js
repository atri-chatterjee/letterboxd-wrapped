import { useCallback, useEffect, useState } from 'react'

const BACK_ZONE = 1 / 3 // the left third of the screen goes back

const isControl = (target) => target.closest?.('button, a, input, select') != null

/** Index of the countdown, which plays before the first card. */
export const COUNTDOWN = -1

/** The last card, however many there turn out to be. The count may not be known yet when it is asked for. */
export const LAST = Infinity

export const jumpToLast = (now) => ({ index: LAST, run: now.run + 1 })

/**
 * Moves one step, staying put at either end. Going back never returns to the countdown.
 * `skipped` is a position to pass over, a list of them, or null.
 */
export function movePosition(now, step, cardCount, skipped = null) {
  if (now.index === COUNTDOWN && step < 0) return now
  let next = Math.max(0, Math.min(now.index, cardCount - 1) + step)
  while (next === skipped || skipped?.includes?.(next)) next += step
  return next < 0 || next >= cardCount ? now : { index: next, run: now.run + 1 }
}

/**
 * Position in the story. Only the viewer moves it: a click or tap (the left third goes back), the arrow
 * keys, space, or Escape (calls onClose, which gets `finish`). `getSkipped` is asked at each move for the
 * cards to pass over. While `isHeld` says so, nothing goes forward, and an early press is not kept. A card
 * that takes Space and Enter for itself says so by returning true from `onPress`. `run` changes on every move.
 */
export function usePlayback(cardCount, onClose, startIndex = 0, getSkipped = () => null, isHeld = () => false, onPress = () => false) {
  const [{ index, run, step: stepped = 0 }, setPosition] = useState({ index: startIndex, run: 0 })

  const go = useCallback(
    (step) => {
      if (step > 0 && isHeld()) return
      const skipped = getSkipped()
      setPosition((now) => {
        const next = movePosition(now, step, cardCount, skipped)
        return next === now ? now : { ...next, step } // a jump carries none
      })
    },
    [cardCount, getSkipped, isHeld],
  )
  /** Ends the countdown, unless the viewer has already gone past it. */
  const begin = useCallback(() => setPosition((now) => (now.index === COUNTDOWN ? { index: 0, run: now.run + 1 } : now)), [])
  const restart = useCallback(() => setPosition((now) => ({ index: 0, run: now.run + 1 })), [])
  const finish = useCallback(() => setPosition(jumpToLast), [])
  /** The same card as a new run, so it arrives afresh, as on the way forward. */
  const replay = useCallback(() => setPosition((now) => ({ index: now.index, run: now.run + 1 })), [])

  useEffect(() => {
    const onKey = (event) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return
      if (event.target.closest?.('select')) return // its arrows, space and Escape belong to the list
      if (event.key === 'ArrowRight') go(1)
      else if (event.key === 'ArrowLeft') go(-1)
      else if (event.key === 'Escape') onClose(finish)
      else if ((event.key === ' ' || event.key === 'Enter') && !isControl(event.target)) {
        if (event.key === ' ') event.preventDefault() // it would scroll
        if (!event.repeat && !onPress() && event.key === ' ') go(1)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [go, onClose, finish, onPress])

  const onClick = (event) => {
    if (!isControl(event.target)) go(event.clientX < window.innerWidth * BACK_ZONE ? -1 : 1)
  }

  return { index: Math.min(index, cardCount - 1), run, stepped, go, begin, restart, finish, replay, onClick }
}
