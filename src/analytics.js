import { inject, pageview } from '@vercel/analytics'

// Vercel's address for the script exists only there, so a build run on this computer asks for nothing.
const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])$/

// Made-up pages that stand for "started the movie" and "started the example". Always these words, and the
// browser's address stays as it is.
const MOVIE = '/movie'
const DEMO = '/demo'
let scriptRan = null // settles once Vercel's script has run and sent the visit
const counted = new Set() // the made-up pages already sent in this page load

/** The page's address as it may be sent: nothing after ? or #. */
export const cleanEvent = (event) => ({ ...event, url: event.url.split(/[?#]/)[0] })

/**
 * Counts page visits with Vercel Web Analytics, and movies and examples started (below), and nothing else: no film, rating,
 * review, date, name or file is ever given to it. Only Vercel's build loads this (COUNT_VISITS=1 in vercel.json).
 */
export function countVisits(host = window.location.hostname) {
  if (LOCAL.test(host)) return
  inject({ mode: 'production', beforeSend: cleanEvent })
  const script = document.head.querySelector('script[src*="/insights/script.js"]')
  scriptRan = new Promise((resolve) => script?.addEventListener('load', resolve, { once: true }))
}

/**
 * One view of a made-up page, the first time in this page load. It waits for Vercel's script: a view asked for
 * while that is still loading would turn the ordinary visit into a view of that page as well.
 */
function countOnce(path) {
  if (!scriptRan || counted.has(path)) return
  counted.add(path)
  return scriptRan.then(() => pageview({ route: path, path }))
}

export const countMovie = () => countOnce(MOVIE)
export const countDemo = () => countOnce(DEMO)
