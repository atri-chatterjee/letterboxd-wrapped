export const POSTER_GAP = 0.08 // between posters, as a share of a poster's width
const LARGEST_OTHER = 0.6 // the other days' posters, next to the favorite's
// Poster widths in pixels to aim for: below these, a larger size counts for more
const GOOD_FAVORITE = 64
const GOOD_OTHER = 12

/**
 * Fits days into a box, `across` of them side by side: posters as large as they can be, with
 * a day going on to the next line if that helps. A day's name is beside its posters or, with
 * `onTop`, above them. Returns null if there is no room.
 */
function fitDays(counts, width, height, across, onTop, label) {
  const lineWidth = (width - (across - 1) * 2 * label.gap) / across - (onTop ? 0 : label.width)
  const rows = Math.ceil(counts.length / across)
  const room = height - (rows - 1) * label.gap - (onTop ? rows * label.height : 0)
  const smallest = onTop ? 0 : label.height // a row is at least as tall as the name beside it
  let best = null
  for (let perLine = 1; perLine <= Math.max(1, ...counts); perLine += 1) {
    // How tall each row of days is, in poster widths
    let tall = Array.from({ length: rows }, (_, row) => {
      const lines = Math.ceil(Math.max(...counts.slice(row * across, (row + 1) * across)) / perLine)
      return lines ? lines * 1.5 + (lines - 1) * POSTER_GAP : 0
    })
    let poster = 0
    for (let left = room; tall.length > 0; ) {
      poster = left / tall.reduce((sum, units) => sum + units, 0)
      const taller = tall.filter((units) => units * poster >= smallest)
      if (taller.length === tall.length) break
      left -= (tall.length - taller.length) * smallest
      tall = taller
      poster = 0
    }
    poster = Math.min(poster, lineWidth / (perLine + (perLine - 1) * POSTER_GAP))
    if (poster > (best?.poster ?? 0)) best = { across, onTop, perLine, poster }
  }
  return best
}

function fitBest(counts, width, height, mostAcross, label) {
  const fits = [false, true].flatMap((onTop) =>
    Array.from({ length: Math.min(mostAcross, counts.length) }, (_, i) => fitDays(counts, width, height, i + 1, onTop, label)))
  return fits.filter(Boolean).reduce((best, fit) => (best && best.poster >= fit.poster ? best : fit), null)
}

/** Days without any posters: only their names, in as few rows as fit. */
function fitNames(count, width, label) {
  const across = Math.max(1, Math.min(3, count, Math.floor((width + 2 * label.gap) / (label.width + 2 * label.gap))))
  const rows = Math.ceil(count / across)
  return { fit: { across, onTop: false, perLine: 1, poster: 0 }, height: rows * label.height + (rows - 1) * label.gap }
}

/**
 * Lays out a week: the favorite day, or two, in large posters, and the others smaller below.
 * Takes the number of posters of each day and the size in pixels of the box and of a day's
 * name ({ width, height, gap }). The gap is between rows of days: columns get twice as much, and
 * the favorite day one and a half times, as in designs.css. Returns { favorite, others }, each { across, onTop, perLine, poster }:
 * the days side by side, whether names go above, the posters per line and a poster's width.
 * Returns null if the favorite day has no posters, or if there is no room.
 */
export function getWeek(favorites, others, width, height, label) {
  if (others.every((count) => count === 0)) {
    const names = fitNames(others.length, width, label)
    const favorite = fitBest(favorites, width, height - names.height - 1.5 * label.gap, 2, label)
    return favorite && { favorite, others: names.fit }
  }
  let best = null
  for (let share = 0.3; share < 0.85; share += 0.025) {
    const favorite = fitBest(favorites, width, height * share - 1.5 * label.gap, 2, label)
    const rest = fitBest(others, width, height * (1 - share), 3, label)
    if (!favorite || !rest) continue
    rest.poster = Math.min(rest.poster, favorite.poster * LARGEST_OTHER)
    const score = favorite.poster * rest.poster * Math.min(1, favorite.poster / GOOD_FAVORITE) * Math.min(1, rest.poster / GOOD_OTHER)
    if (score > (best?.score ?? 0)) best = { favorite, others: rest, score }
  }
  return best && { favorite: best.favorite, others: best.others }
}
