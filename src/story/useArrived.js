import { useEffect, useState } from 'react'
import { SLOW } from './pace.js'

const DECORATION = ['push-in'] // the slow zoom
const LOOK = 100 // ms between looks
// Going on is never held for longer than this, so a picture that never comes can't stop the story. A slide
// whose own animations run longer (the credits) is allowed them, and SPARE more.
const LIMIT = 7000 * SLOW // ms, about 8 seconds
const SPARE = 3000 // ms

/** The streak's strip only moves when its days don't all fit. */
const standsStill = ({ animationName, effect }) =>
  animationName === 'strip-run' && effect.target.offsetWidth <= effect.target.parentElement.clientWidth

/** The card's animations that have yet to end. Loops never count. */
const moving = (card) => card.getAnimations({ subtree: true }).filter((animation) =>
  animation.animationName && animation.playState !== 'finished' && animation.effect.getComputedTiming().endTime !== Infinity
  && !DECORATION.includes(animation.animationName) && !standsStill(animation))

/**
 * Whether the card of this `run` has shown all it has, so the story may go on: its animations have ended
 * and its pictures have loaded or failed. Animations are read from the card itself, so this follows their
 * timings. `atOnce` is for a card with nothing to wait for. Once true it stays true for that run, whatever
 * a tap sets moving afterwards. While `awaiting.current` is true there is more to come, up to the same limit.
 */
export function useArrived(root, run, atOnce, awaiting) {
  const [arrived, setArrived] = useState(null)
  const done = atOnce || arrived === run
  useEffect(() => {
    if (done) return
    const from = Date.now()
    let limit = LIMIT
    // A timer, not frames or animation events, which a hidden tab holds back.
    const timer = setInterval(() => {
      const card = root.current.querySelector(`.card[data-run="${run}"]`)
      const animations = card ? moving(card) : []
      for (const { effect } of animations) limit = Math.max(limit, effect.getComputedTiming().endTime + SPARE)
      // Not drawn yet, only its teaser, or still waiting for its posters.
      const coming = awaiting?.current || !card?.firstElementChild || card.querySelector('.tease, .is-waiting') !== null
        || animations.length > 0 || [...card.querySelectorAll('img')].some((image) => !image.complete)
      if (!coming || Date.now() - from > limit) setArrived(run)
    }, LOOK)
    return () => clearInterval(timer)
  }, [root, run, done])
  return done
}
