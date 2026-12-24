// TMDB's movie genres. The list is fixed, so it needs no request of its own.
const GENRES = {
  28: 'Action', 12: 'Adventure', 16: 'Animation', 35: 'Comedy', 80: 'Crime', 99: 'Documentary',
  18: 'Drama', 10751: 'Family', 14: 'Fantasy', 36: 'History', 27: 'Horror', 10402: 'Music',
  9648: 'Mystery', 10749: 'Romance', 878: 'Science Fiction', 10770: 'TV Movie', 53: 'Thriller',
  10752: 'War', 37: 'Western',
}

/** Names for the genre ids in a search result, in TMDB's order. Unknown ids are left out. */
export const genreNames = (ids) => (Array.isArray(ids) ? ids : []).map((id) => GENRES[id]).filter(Boolean)
