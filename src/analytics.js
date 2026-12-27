import { inject, pageview } from '@vercel/analytics'

// Vercel's address for the script exists only there, so a build run on this computer asks for nothing.
const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])$/

// A made-up page that stands for "started the movie". Always this word, and the browser's address stays as it is.
const MOVIE = '/movie'
let scriptRan = null // settles once Vercel's script has run and sent the visit
let movieCounted = false

/** The page's address as it may be sent: nothing after ? or #. */
export const cleanEvent = (event) => ({ ...event, url: event.url.split(/[?#]/)[0] })

/**
 * Counts page visits with Vercel Web Analytics, and movies started (below), and nothing else: no film, rating,
 * review, date, name or file is ever given to it. Only Vercel's build loads this (COUNT_VISITS=1 in vercel.json).
 */
export function countVisits(host = window.location.hostname) {
  if (LOCAL.test(host)) return
  inject({ mode: 'production', beforeSend: cleanEvent })
  const script = document.head.querySelector('script[src*="/insights/script.js"]')
  scriptRan = new Promise((resolve) => script?.addEventListener('load', resolve, { once: true }))
}

/**
 * Counts the first movie started in this page load, as a view of MOVIE. It waits for Vercel's script: a view
 * asked for while that is still loading would turn the ordinary visit into a view of MOVIE as well.
 */
export function countMovie() {
  if (!scriptRan || movieCounted) return
  movieCounted = true
  return scriptRan.then(() => pageview({ route: MOVIE, path: MOVIE }))
}
