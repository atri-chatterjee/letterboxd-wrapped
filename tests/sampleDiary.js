import Papa from 'papaparse'
import { parseDiary } from '../src/data/parseDiary.js'

// An invented viewer watching real films. Not anyone's actual diary.
// [watched date, title, release year, rating, rewatch]
const ROWS = [
  ['2024-01-06', 'Paddington 2', 2017, 4.5],
  ['2024-02-14', 'Before Sunrise', 1995, 4.5],
  ['2024-03-02', 'Dune: Part Two', 2024, 4.5],
  ['2024-04-20', 'Heat', 1995, 4],
  ['2024-05-11', 'Challengers', 2024, 4],
  ['2024-07-05', 'Jaws', 1975, 4.5],
  ['2024-08-17', 'Alien', 1979, 5],
  ['2024-10-31', 'The Thing', 1982, 5],
  ['2024-11-23', 'Moonstruck', 1987, 4.5],
  ['2024-12-24', 'The Apartment', 1960, 5],
  ['2025-01-01', 'Singin\' in the Rain', 1952, 5],
  ['2025-01-11', 'Nosferatu', 2024, 3.5],
  ['2025-01-18', 'The Brutalist', 2024, 4],
  ['2025-01-26', 'Moonstruck', 1987, 5, 'Yes'],
  ['2025-02-08', 'Paris, Texas', 1984, 4.5],
  ['2025-02-14', 'In the Mood for Love', 2000, 5],
  ['2025-02-22', 'The Fugitive', 1993, 3.5],
  ['2025-03-08', 'Mickey 17', 2025, 3],
  ['2025-03-15', 'Black Bag', 2025, 3.5],
  ['2025-03-29', 'Thief', 1981, 4],
  ['2025-04-05', 'Clueless', 1995, 4],
  ['2025-04-19', 'Sinners', 2025, 4.5],
  ['2025-04-26', 'The Conversation', 1974, 4.5],
  ['2025-05-10', 'Speed Racer', 2008, 3.5],
  ['2025-05-24', 'Tampopo', 1985, 4.5],
  ['2025-06-07', 'The Phoenician Scheme', 2025, 3],
  ['2025-06-21', '28 Years Later', 2025, 3.5],
  ['2025-06-28', 'F1', 2025, 3],
  ['2025-07-04', 'Jaws', 1975, 5, 'Yes'],
  ['2025-07-12', 'Superman', 2025, 3.5],
  ['2025-07-19', 'Eddington', 2025, 2.5],
  ['2025-08-02', 'The Naked Gun', 2025, 3.5],
  ['2025-08-09', 'Weapons', 2025, 4],
  ['2025-08-23', 'Point Break', 1991, 4],
  ['2025-09-06', 'After Hours', 1985, 4.5],
  ['2025-09-27', 'One Battle After Another', 2025, 5],
  ['2025-10-04', 'Suspiria', 1977, 4],
  ['2025-10-11', 'Scream', 1996, 4],
  ['2025-10-18', 'Frankenstein', 2025, 3.5],
  ['2025-10-25', 'The Fly', 1986, 4],
  ['2025-10-27', 'Halloween', 1978, 4],
  ['2025-10-28', 'Possession', 1981, 3.5],
  ['2025-10-29', 'Ringu', 1998, 3.5],
  ['2025-10-30', 'Poltergeist', 1982, 3],
  ['2025-10-31', 'The Thing', 1982, 5, 'Yes'],
  ['2025-11-08', 'Bugonia', 2025],
  ['2025-11-15', 'Predator: Badlands', 2025, 3.5],
  ['2025-11-28', 'Planes, Trains and Automobiles', 1987, 4],
  ['2025-12-06', 'Hamnet', 2025, 4],
  ['2025-12-13', 'Wake Up Dead Man', 2025, 3.5],
  ['2025-12-21', 'Moonstruck', 1987, 5, 'Yes'],
  ['2025-12-24', 'The Apartment', 1960, 5, 'Yes'],
]

export function getSampleEntries() {
  const csv = Papa.unparse({
    fields: ['Watched Date', 'Name', 'Year', 'Rating', 'Rewatch'],
    data: ROWS.map(([date, title, year, rating = '', rewatch = '']) => [date, title, year, rating, rewatch]),
  })
  return parseDiary(csv).entries
}
