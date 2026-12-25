// Tells a comedy or TV special from a film, from what TMDB says about it. Tried on public titles: it is meant to
// let a special through rather than take a real film for one.
const STAND_UP = 9716 // TMDB keyword ids
const TV_SPECIAL = 264598
const VARIETY_SHOW = 194610
const REUNION = 9824
const HOLIDAY = 65
const SHORT_SPECIAL = 60 // minutes

const plain = (text) => (text ?? '').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')

/** Whether a stand-up film played in cinemas, as far as TMDB says: in the US, or in two countries. */
function inCinemas(releases) {
  const countries = (releases ?? []).filter(({ release_dates: dates }) => dates?.some(({ type }) => type === 3))
  return countries.length >= 2 || countries.some((country) => country.iso_3166_1 === 'US')
}

/**
 * Whether TMDB's movie/{id}, with credits, keywords and release_dates appended, is a comedy or TV special.
 * Anything it can't tell is a film.
 */
export function isSpecial(movie) {
  const genres = new Set((movie.genres ?? []).map(({ id }) => id))
  const keywords = new Set((movie.keywords?.keywords ?? []).map(({ id }) => id))
  const [lead] = (movie.credits?.cast ?? []).toSorted((a, b) => a.order - b.order)
  const comedy = genres.has(35)
  const music = genres.has(10402)
  const documentary = genres.has(99)
  const tvMovie = genres.has(10770)
  const asSelf = /^(self|himself|herself|themselves)\b/i.test(lead?.character ?? '')
  const ownName = asSelf || (plain(lead?.name) !== '' && plain(lead?.name) === plain(lead?.character))
  const namedInTitle = plain(lead?.name) !== '' && plain(movie.title).includes(plain(lead?.name))

  const standUp = asSelf && (keywords.has(STAND_UP) || (comedy && namedInTitle))
  if (standUp && !inCinemas(movie.release_dates?.results)) return true
  return (
    keywords.has(TV_SPECIAL) ||
    (tvMovie && ownName && (comedy || music) && !documentary) ||
    (tvMovie && keywords.has(VARIETY_SHOW)) ||
    (tvMovie && keywords.has(HOLIDAY) && movie.runtime > 0 && movie.runtime <= SHORT_SPECIAL) ||
    (documentary && asSelf && keywords.has(REUNION))
  )
}
