export const POSTER_GAP = 0.08 // between posters, as a share of a poster's width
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
  const onTop = counts.length > 1
  const fits = Array.from({ length: Math.min(mostAcross, counts.length) }, (_, i) => fitDays(counts, width, height, i + 1, onTop, label))
  return fits.filter(Boolean).reduce((best, fit) => (best && best.poster >= fit.poster ? best : fit), null)
}

/**
 * Lays out the favorite day, or the two that tie, from the number of posters of each and the size in
 * pixels of the box and of a day's name ({ height, gap, width: 0 }). Names go above, and only with two days.
 * Returns { across, onTop, perLine, poster }, or null if there are no posters or there is no room.
 */
export function getDays(counts, width, height, label) {
  return counts.some((count) => count > 0) ? fitBest(counts, width, height, 2, label) : null
}
