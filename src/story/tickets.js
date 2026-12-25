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
