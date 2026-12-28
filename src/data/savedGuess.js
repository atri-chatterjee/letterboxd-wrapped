import { KINDS } from '../story/guess.js'

const KIND = 'letterboxd-wrapped-asked'
const DATE = 'letterboxd-wrapped-asked-date'
// Holds what the browser won't save, so the question still changes within the open page.
const unsaved = new Map()

function read(key) {
  try {
    return unsaved.get(key) ?? localStorage.getItem(key)
  } catch {
    return null
  }
}

function write(key, value) {
  try {
    localStorage.setItem(key, value)
    unsaved.delete(key)
  } catch {
    unsaved.set(key, value)
  }
}

/**
 * The last question the guess slide asked, so the next play asks another, and the last day the date
 * question asked about, so it picks another. Each is null when not remembered.
 */
export function loadAsked() {
  const kind = read(KIND)
  return { kind: KINDS.includes(kind) ? kind : null, date: read(DATE) }
}

export function saveAsked({ kind, date }) {
  write(KIND, kind)
  if (date) write(DATE, date)
}

/** The same pair, kept only as long as it is held: for the example, which saves nothing. */
export function askedInMemory() {
  let last = { kind: null, date: null }
  return { load: () => last, save: ({ kind, date }) => { last = { kind, date: date ?? last.date } } }
}

export function clearAsked() {
  unsaved.clear()
  try {
    localStorage.removeItem(KIND)
    localStorage.removeItem(DATE)
  } catch {
    // Storage is blocked, so there is nothing saved to remove.
  }
}
