import { useEffect, useRef, useSyncExternalStore } from 'react'

// A phone: a finger is the main pointer, and the screen is small held either way up. Tablets are not.
const TOUCH = '(hover: none) and (pointer: coarse)'
export const PHONE = `${TOUCH} and (max-width: 599px), ${TOUCH} and (max-height: 500px)`

const SLOP = 10 // px: a finger that moves less is a tap
const FAR = 0.2 // of the screen's height: a swipe this long counts, however slow
const FLICK = 40 // px, and
const QUICK = 0.4 // px a ms: a short swipe counts if it is quick

/** 1 to go on, -1 to go back, 0 to stay, for a finger that moved `dy` px (up is negative) in `ms`. */
export function swipeStep(dy, ms, height) {
  const moved = Math.abs(dy)
  if (moved < height * FAR && !(moved >= FLICK && moved / Math.max(1, ms) >= QUICK)) return 0
  return dy < 0 ? 1 : -1
}

export function usePhone() {
  return useSyncExternalStore(
    (changed) => {
      const query = window.matchMedia(PHONE)
      query.addEventListener('change', changed)
      return () => query.removeEventListener('change', changed)
    },
    () => window.matchMedia(PHONE).matches,
  )
}

/** A list that still has somewhere to scroll that way keeps the finger to itself. */
function scrolls(target, dy) {
  const list = target.closest?.('.credits-window')
  if (!list || getComputedStyle(list).overflowY !== 'auto') return false
  return dy < 0 ? list.scrollTop + list.clientHeight < list.scrollHeight - 1 : list.scrollTop > 0
}

/**
 * Swiping up and down inside `root`: the card on screen follows the finger. On letting go,
 * onSwipe(step, moved) says whether the story moves; if not, the card springs back.
 */
export function useSwipe(root, enabled, onSwipe) {
  const swipe = useRef(onSwipe)
  swipe.current = onSwipe
  useEffect(() => {
    const element = root.current
    if (!enabled || !element) return
    let touch = null // { x, y, time, card, target, kind: undefined, 'drag', 'side' or 'scroll' }

    const settle = () => {
      if (!touch?.card) return
      touch.card.style.transition = 'translate 0.2s ease-out'
      touch.card.style.translate = ''
    }
    const start = (event) => {
      settle()
      touch = null
      const cards = element.querySelectorAll('.card')
      // One swipe moves one slide: nothing is taken while the last one is still on its way.
      if (event.touches.length > 1 || cards.length !== 1 || cards[0].dataset.settling !== undefined) return
      const { clientX: x, clientY: y } = event.touches[0]
      touch = { x, y, time: event.timeStamp, card: cards[0], target: event.target }
    }
    const move = (event) => {
      if (!touch) return event.preventDefault()
      const dx = event.touches[0].clientX - touch.x
      const dy = event.touches[0].clientY - touch.y
      if (touch.kind === undefined && scrolls(touch.target, dy)) touch.kind = 'scroll'
      if (touch.kind === 'scroll') return
      event.preventDefault() // no bounce, and no pull to reload
      if (touch.kind === undefined && Math.hypot(dx, dy) >= SLOP) touch.kind = Math.abs(dy) > Math.abs(dx) ? 'drag' : 'side'
      if (touch.kind !== 'drag') return
      touch.card.style.transition = 'none'
      if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) touch.card.style.translate = `0 ${dy}px`
    }
    const end = (event) => {
      if (!touch) return
      const { kind, card, y, time } = touch
      if (kind === 'drag' || kind === 'side') {
        event.preventDefault() // not a tap on whatever is under the finger
        const dy = event.changedTouches[0].clientY - y
        const step = kind === 'drag' ? swipeStep(dy, event.timeStamp - time, window.innerHeight) : 0
        if (!step || !swipe.current(step, Math.abs(parseFloat(card.style.translate.split(' ')[1]) || 0))) settle()
      }
      touch = null
    }
    const cancel = () => {
      settle()
      touch = null
    }

    element.addEventListener('touchstart', start, { passive: true })
    element.addEventListener('touchmove', move, { passive: false })
    element.addEventListener('touchend', end, { passive: false })
    element.addEventListener('touchcancel', cancel)
    return () => {
      element.removeEventListener('touchstart', start)
      element.removeEventListener('touchmove', move)
      element.removeEventListener('touchend', end)
      element.removeEventListener('touchcancel', cancel)
    }
  }, [root, enabled])
}
