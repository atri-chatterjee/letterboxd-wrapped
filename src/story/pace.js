/** The shared speed setting: animations take this many times as long as their timings are written. */
export const SLOW = 7 / 6

/** How fast the card fades between slides. It answers Previous and Next, so SLOW leaves it alone. */
export const FADE_PACE = 1.5

/**
 * How fast things appear on a card. Delays and durations are written at pace 1 and
 * divided by this, in the styles through --pace. Timings written in real seconds are
 * multiplied by SLOW instead, in the styles through --slow. The 3-2-1 countdown, the
 * opening curtain and the buttons are affected by neither.
 */
export const PACE = 1.5 / SLOW
