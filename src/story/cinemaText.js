// The words for each cinema in ../stats/cinema.js. A joke never leans on the persona's on the next slide.
const PLACES = {
  'drive-in': ['A midnight drive-in', 'Keep the headlights off. And the doors locked.'],
  palace: ['A velvet picture palace', 'Dress for the chandeliers.'],
  planetarium: ['A planetarium after hours', 'Recline your seat. Question reality.'],
  matinee: ['The Saturday matinee', 'No children were required.'],
  'late-show': ['A rainy late show', 'Stay for the twist. Miss the last bus.'],
  library: ['A film club in a library', 'Discussion to follow. Quietly, please.'],
  multiplex: ['Opening night at the multiplex', 'Large popcorn. No plans to sit still.'],
  rooftop: ['A rooftop screening', 'The neighbors can hear you laughing. Let them.'],
  corner: ['The little cinema on the corner', 'Whatever is showing, there is a seat for you.'],
}

/** { kicker, title, subtitle, joke } for a pickCinema, given the persona that follows it. */
export function getCinemaText({ id, reason, genres }, persona) {
  let [title, joke] = PLACES[id]
  if (id === 'palace' && genres.includes('Romance')) joke = 'The back row is reserved. You know why.'
  if (id === 'drive-in' && !genres.includes('Horror')) joke = 'Park up close. Tip your hat to the screen.'
  // That persona is about cartoons on Saturdays, so the matinee doesn't say it first.
  if (id === 'matinee' && persona?.id === 'saturday-cartoon') title = 'The morning matinee'
  return { kicker: 'Your year belongs in', title, subtitle: reason, joke }
}
