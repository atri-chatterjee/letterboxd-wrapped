const MOST = 5
const FEWEST = 3

/** The films that get a ticket, number 1 first: the top of the top 10 that may have a poster. Empty below three. */
export function getTicketFilms({ posterWall, topReleases }) {
  if (!posterWall) return [] // no posters, no tickets
  const films = topReleases.filter((film) => film.poster !== null).slice(0, MOST)
  return films.length >= FEWEST ? films : []
}

/** The tickets as { ...film, rank }, number 1 first. Empty until every one of them has its poster. */
export function getTickets(stats) {
  const films = getTicketFilms(stats)
  return films.every((film) => film.poster) ? films.map((film, i) => ({ ...film, rank: i + 1 })) : []
}

const STUB_COUNT = 34
const STUB_COLORS = ['#e6b84c', '#f6d98a', '#c4902f', '#f1e6d2']

/**
 * The gold stubs that burst from behind number 1: scattered like chance, but the same every time.
 * Lengths are in ticket widths (width, and x, y to y2 from the ticket's middle), `delay` in seconds.
 */
export function getStubs() {
  let seed = 7
  const chance = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  return Array.from({ length: STUB_COUNT }, (_, i) => {
    const width = 0.128 + chance() * 0.085
    const angle = ((i + chance() * 0.6) / STUB_COUNT) * Math.PI * 2
    const far = 0.745 + chance() * 0.6
    const x = Math.cos(angle) * far
    const y = Math.sin(angle) * far * 1.15 - 0.142
    const spin = (chance() - 0.5) * 300
    const delay = 0.72 + chance() * 0.08
    const y2 = y + 0.64 + chance() * 0.5
    return { width, x, y, y2, spin, delay, color: STUB_COLORS[i % STUB_COLORS.length] }
  })
}
