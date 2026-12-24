// The movie's code is apart from the first page's, and is fetched once that page has shown.
let Player = null
let request = null

/** The StoryPlayer component, or null until its code has arrived. */
export const getStory = () => Player

export function loadStory() {
  request ??= import('./StoryPlayer.jsx').then(
    (module) => {
      forgetReload() // a later failure may reload again
      return (Player = module.default)
    },
    (error) => {
      request = null // so it can be asked for again
      throw error
    },
  )
  return request
}

// Kept for the tab: 'start' until the reloaded page has taken it up, then 'done'.
const RELOAD_KEY = 'letterboxd-wrapped-reloaded'

function forgetReload() {
  try {
    sessionStorage.removeItem(RELOAD_KEY)
  } catch {
    // storage is blocked
  }
}

/**
 * Reloads the page, for a new version that went live while this one was open. Returns false when it mustn't:
 * offline (the page would be lost), already tried, or no way to remember that it has.
 */
export function reloadOnce() {
  try {
    if (!navigator.onLine || sessionStorage.getItem(RELOAD_KEY) !== null) return false
    sessionStorage.setItem(RELOAD_KEY, 'start')
  } catch {
    return false
  }
  location.reload()
  return true
}

/** True once, on the page that reloadOnce brought back, so the movie it was asked for can start. */
export function takeReload() {
  try {
    if (sessionStorage.getItem(RELOAD_KEY) !== 'start') return false
    sessionStorage.setItem(RELOAD_KEY, 'done')
    return true
  } catch {
    return false
  }
}
