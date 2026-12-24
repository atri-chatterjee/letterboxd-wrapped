import { BusiestMonth, Ratings, Streak, Total } from './charts.jsx'
import Credits from './Credits.jsx'
import Director from './Director.jsx'
import { FirstLast, Oldest, Rewatches, TopFilms } from './films.jsx'
import Guess from './Guess.jsx'
import HotTake from './HotTake.jsx'
import Summary from './Summary.jsx'
import { MoviegoerType, Opening } from './titles.jsx'
import Weekday from './Weekday.jsx'
import YearReviews from './YearReviews.jsx'

/** The design for each card id in cards.js. */
export const DESIGNS = {
  opening: Opening,
  total: Total,
  'busiest-month': BusiestMonth,
  weekday: Weekday,
  streak: Streak,
  ratings: Ratings,
  'hot-take': HotTake,
  'top-films': TopFilms,
  director: Director,
  guess: Guess,
  rewatches: Rewatches,
  'year-reviews': YearReviews,
  oldest: Oldest,
  'first-last': FirstLast,
  type: MoviegoerType,
  credits: Credits,
  summary: Summary,
}
