/**
 * Gives as many genres as possible a film of their own. `films` come best first, each
 * with its `genres`; the result is [{ genre, film }], also best first.
 *
 * Films are placed in order. If all of a film's genres are taken, a film already placed
 * moves to another of its genres when that makes room. No choice of films fills more
 * genres, or fills as many with higher ratings, and the same films always give the same
 * result.
 */
export function pickGenreFilms(films) {
  const filmOf = new Map() // genre: index in films

  const place = (index, tried) => {
    const open = films[index].genres.filter((genre) => !tried.has(genre))
    const free = open.find((genre) => !filmOf.has(genre))
    if (free) {
      filmOf.set(free, index)
      return true
    }
    return open.some((genre) => {
      if (tried.has(genre)) return false
      tried.add(genre)
      if (!place(filmOf.get(genre), tried)) return false
      filmOf.set(genre, index)
      return true
    })
  }
  films.forEach((_, index) => place(index, new Set()))

  return [...filmOf]
    .sort(([, a], [, b]) => a - b)
    .map(([genre, index]) => ({ genre, film: films[index] }))
}
