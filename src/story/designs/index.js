import { Streak, Total } from './charts.jsx'
import Cinema from './Cinema.jsx'
import Countries from './Countries.jsx'
import Credits from './Credits.jsx'
import Director from './Director.jsx'
import { FirstLast, Oldest, Rewatches, TopFilms } from './films.jsx'
import Guess from './Guess.jsx'
import Hours from './Hours.jsx'
import MonthAndDay from './MonthAndDay.jsx'
import RatingsAndTake from './RatingsAndTake.jsx'
import Summary from './Summary.jsx'
import Tickets from './Tickets.jsx'
import { MoviegoerType, Opening } from './titles.jsx'
import YearReviews from './YearReviews.jsx'

/** The design for each card id in cards.js. */
export const DESIGNS = {
  opening: Opening,
  total: Total,
  'month-day': MonthAndDay,
  streak: Streak,
  ratings: RatingsAndTake,
  tickets: Tickets,
  'top-films': TopFilms,
  director: Director,
  guess: Guess,
  rewatches: Rewatches,
  hours: Hours,
  'year-reviews': YearReviews,
  oldest: Oldest,
  'first-last': FirstLast,
  countries: Countries,
  cinema: Cinema,
  type: MoviegoerType,
  credits: Credits,
  summary: Summary,
}
