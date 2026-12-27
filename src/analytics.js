import { inject } from '@vercel/analytics'

// Vercel's address for the script exists only there, so a build run on this computer asks for nothing.
const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])$/

/** The page's address as it may be sent: nothing after ? or #. */
export const cleanEvent = (event) => ({ ...event, url: event.url.split(/[?#]/)[0] })

/**
 * Counts page visits with Vercel Web Analytics, and nothing else: no film, rating, review, date, name or file
 * is ever given to it. main.jsx loads this only in Vercel's build (COUNT_VISITS=1 in vercel.json).
 */
export function countVisits(host = window.location.hostname) {
  if (!LOCAL.test(host)) inject({ mode: 'production', beforeSend: cleanEvent })
}
