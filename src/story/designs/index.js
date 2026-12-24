import { BusiestMonth, Decade, Ratings, Streak, Total } from './charts.jsx'
import Credits from './Credits.jsx'
import { FirstLast, Oldest, Rewatches, TopFilms } from './films.jsx'
import Genres from './Genres.jsx'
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
  'top-films': TopFilms,
  genres: Genres,
  rewatches: Rewatches,
  'year-reviews': YearReviews,
  decade: Decade,
  oldest: Oldest,
  'first-last': FirstLast,
  type: MoviegoerType,
  credits: Credits,
  summary: Summary,
}
