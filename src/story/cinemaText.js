// The words for each cinema in ../stats/cinema.js. A joke never leans on the persona's on the next slide.
const PLACES = {
  palace: ['A velvet picture palace', 'Dress for the chandeliers.'],
  observatory: ['A night at the observatory', 'Look up. Question reality.'],
  'late-show': ['A rainy late show', 'Stay for the twist. Miss the last bus.'],
  library: ['A film club in a library', 'Discussion to follow. Quietly, please.'],
  rooftop: ['A rooftop screening', 'The neighbors can hear you laughing. Let them.'],
}

/** { kicker, title, subtitle, joke } for a pickCinema. */
export function getCinemaText({ id, reason, genres }) {
  let [title, joke] = PLACES[id]
  if (id === 'palace' && genres.includes('Romance')) joke = 'Bring tissues. Share your popcorn.'
  if (id === 'rooftop' && !genres.includes('Comedy')) joke = 'Bring a blanket. Stay for the sunset.'
  return { kicker: 'Your year belongs in', title, subtitle: reason, joke }
}
