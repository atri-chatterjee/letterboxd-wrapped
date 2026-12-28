import { parseDiary } from '../data/parseDiary.js'

// A made-up 2026 for "See an example": real films, but nobody's diary and nobody's reviews.
// Fetched only when it is asked for. Each row: day, film, year, stars, rewatch.
const WATCHED = [
  ['01-03', 'Paddington', 2014, 4.5],
  ['01-10', "Singin' in the Rain", 1952, 5],
  ['01-17', 'My Neighbor Totoro', 1988, 5],
  ['01-24', 'Toy Story', 1995, 4.5],
  ['01-31', 'The Red Balloon', 1956, 4],
  ['02-07', 'Paddington 2', 2017, 5],
  ['02-11', 'The Iron Giant', 1999, 4.5],
  ['02-21', 'GOAT', 2026, 3.5],
  ['02-28', "Kiki's Delivery Service", 1989, 4.5],
  ['03-07', 'Hoppers', 2026, 5],
  ['03-14', 'Children of Heaven', 1997, 5],
  ['03-21', 'Big', 1988, 4],
  ['03-29', 'The Wizard of Oz', 1939, 4],
  ['04-04', 'The Super Mario Galaxy Movie', 2026, 3],
  ['04-11', 'Song of the Sea', 2014, 4.5],
  ['04-19', 'Ratatouille', 2007, 5],
  ['04-25', 'Babe', 1995, 4],
  ['05-02', 'Spirited Away', 2001, 5],
  ['05-09', 'The Sheep Detectives', 2026, 4],
  ['05-16', 'The Incredibles', 2004, 4.5],
  ['05-27', 'Shaun the Sheep Movie', 2015, 4],
  ['06-06', 'Ernest & Celestine', 2012, 4.5],
  ['06-13', 'Swapped', 2026, 3],
  ['06-20', 'Toy Story 5', 2026, 4],
  ['06-27', 'Paddington 2', 2017, 5, true],
  ['07-04', 'Minions & Monsters', 2026, 3],
  ['07-08', "Howl's Moving Castle", 2004, 5],
  ['07-11', 'Moana', 2026, 2.5],
  // A week of one film a night.
  ['07-13', 'Matilda', 1996, 4],
  ['07-14', 'Wallace & Gromit: The Curse of the Were-Rabbit', 2005, 4.5],
  ['07-15', 'Finding Nemo', 2003, 4.5],
  ['07-16', 'The Way Home', 2002, 4],
  ['07-17', 'WALL·E', 2008, 5],
  ['07-18', 'Ponyo', 2008, 4],
  ['07-19', 'E.T. the Extra-Terrestrial', 1982, 4.5],
  ['07-25', 'My Neighbor Totoro', 1988, 5, true],
  ['07-28', 'Not One Less', 1999, 4],
  ['08-08', 'The Lion King', 1994, 1.5], // the hottest take
  ['08-15', 'Coco', 2017, 5],
  ['08-22', 'Lagaan: Once Upon a Time in India', 2001, 4],
  ['09-05', 'Klaus', 2019, 4.5],
  ['09-19', 'The Princess Bride', 1987, 4.5],
  ['09-26', 'Forgotten Island', 2026, 3.5],
  ['10-03', 'Coraline', 2009, 4],
  ['10-17', 'The NeverEnding Story', 1984, 3.5],
  ['10-24', 'Wildwood', 2026, 4],
  ['10-31', 'Paddington 2', 2017, 5, true],
  ['11-07', 'Up', 2009, 4.5],
  ['11-14', 'Modern Times', 1936, 4.5],
  ['11-28', 'Kubo and the Two Strings', 2016, 4],
  ['12-05', 'The Muppet Christmas Carol', 1992, 5],
  ['12-12', 'Home Alone', 1990, 4],
  ['12-19', "It's a Wonderful Life", 1946, 5],
]

const REVIEWS = [
  ['01-10', 'I walked home trying to dance on the kerb. There was no rain and it did not work, but I regret nothing.'],
  ['01-17', 'A film where almost nothing happens, and I never wanted it to end. The bus stop alone is worth it.'],
  ['02-07', 'Bear. Marmalade. Perfect.'],
  ['03-07', 'I came for the beaver and stayed for everything else. Funny from the first minute, then suddenly I cared far too much about a pond.'],
  ['04-19', 'Made me want to cook, and I made toast.'],
  ['05-02', 'Every time I think I remember it all, there is another room, another creature, another quiet train ride I had forgotten.'],
  ['06-20', 'I told myself I would not get emotional about toys again. I lasted about an hour.'],
  ['07-17', 'The first half hour has hardly a word in it and says more than most films manage in two.'],
  ['08-08', 'Great songs. I still think the meerkat should have been king.'],
  ['12-05', 'The best Scrooge is the one who takes the puppets completely seriously.'],
]

const cell = (value) => `"${String(value).replaceAll('"', '""')}"`

/** The demo as the app holds a diary: { year, entries, reviews }, read by the same code as an import. */
export function demoDiary() {
  const rows = WATCHED.map(([day, title, year, rating, rewatch]) =>
    [title, year, rating, rewatch ? 'Yes' : '', `2026-${day}`].map(cell).join(','))
  const { entries } = parseDiary(['Name,Year,Rating,Rewatch,Watched Date', ...rows].join('\n'))
  const reviews = REVIEWS.map(([day, text]) => {
    const [, title, year, rating] = WATCHED.find(([watched]) => watched === day)
    return { title, year, rating, watchedDate: `2026-${day}`, text }
  })
  return { year: 2026, entries, reviews }
}
