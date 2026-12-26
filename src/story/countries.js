// The words and the layout of the countries slide.

const names = new Intl.DisplayNames(['en'], { type: 'region' })
const SHORT = { HK: 'Hong Kong', MO: 'Macao' }
export const countryName = (code) => SHORT[code] ?? names.of(code)

const BIGGEST = 3 // times the area of a country with one film
const WIDEST = 0.72 // of the box, for one flag

/**
 * Sizes and rows for the flags, given most films first as { count, ratio }, ratio being width over height.
 * A flag's area goes by its films. Rows fill from the top, as large as the box allows: returns
 * [[{ width, height }]].
 */
export function layFlags(flags, { width, height }, gap) {
  const most = flags[0].count
  const least = flags.at(-1).count
  const shapes = flags.map(({ count, ratio }) => {
    const area = most === least ? 1 : 1 + (BIGGEST - 1) * Math.sqrt((count - least) / (most - least))
    return { width: Math.sqrt(area * ratio), height: Math.sqrt(area / ratio) }
  })
  const rowsAt = (scale) => {
    const rows = []
    let used = 0
    for (const shape of shapes) {
      const flag = { width: shape.width * scale, height: shape.height * scale }
      // Of three, the first has a row to itself, as in the drawing that was approved.
      if (!rows.length || (shapes.length === 3 && rows.flat().length === 1) || used + gap + flag.width > width) {
        rows.push([flag])
        used = flag.width
      } else {
        rows.at(-1).push(flag)
        used += gap + flag.width
      }
    }
    return rows
  }
  const fits = (rows) => rows.reduce((sum, row) => sum + Math.max(...row.map((flag) => flag.height)), gap * (rows.length - 1)) <= height
  // Down from the widest until they fit. Smaller isn't always lower, as rows break elsewhere, so no halving.
  let scale = (width * WIDEST) / Math.max(...shapes.map((shape) => shape.width))
  while (!fits(rowsAt(scale))) scale *= 0.98
  return rowsAt(scale)
}
