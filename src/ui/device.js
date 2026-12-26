const TOUCH = '(hover: none) and (pointer: coarse)'

/**
 * Whether this is a phone or a tablet, where the Letterboxd app may be installed. An iPad can present
 * itself as a Mac, with a trackpad too, so there the touch screen tells them apart.
 */
export function isHandheld() {
  const { userAgent = '', maxTouchPoints = 0 } = globalThis.navigator ?? {}
  return (
    /iPhone|iPad|iPod|Android/.test(userAgent) ||
    (/Macintosh/.test(userAgent) && maxTouchPoints > 1) ||
    Boolean(globalThis.matchMedia?.(TOUCH).matches)
  )
}
