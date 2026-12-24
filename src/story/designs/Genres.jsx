import { useState } from 'react'
import Poster from '../../ui/Poster.jsx'
import { getCardText } from '../cardText.js'
import Subtitle from './Subtitle.jsx'
import { useBox } from './useBox.js'

const SMALLEST_TEXT = 11.5
const NARROWEST = 88 // the least room for words beside a poster; wide screens keep more
const MOST_COLUMNS = 6
const LINE = 1.2

/** Picks the columns that make the posters largest, then sizes the text to the room left. */
export function getGrid(count, width, height) {
  const narrowest = Math.max(NARROWEST, width * 0.11)
  const options = Array.from({ length: Math.min(MOST_COLUMNS, count) }, (_, i) => {
    const columns = i + 1
    const rows = Math.ceil(count / columns)
    const gap = Math.min(24, (height / rows) * 0.14)
    const cell = (width - (columns - 1) * gap) / columns
    const poster = Math.min((height - (rows - 1) * gap) / rows, 300, (cell - gap - narrowest) * 1.5)
    return { columns, gap, poster, words: cell - gap - poster / 1.5 }
  })
  const { words, ...grid } = options.reduce((best, option) => (option.poster > best.poster ? option : best))
  // "Science Fiction", the longest name, is about seven times as wide as its text size.
  const genre = Math.max(SMALLEST_TEXT, Math.min(40, grid.poster * 0.2, words / 7.4))
  const title = Math.max(SMALLEST_TEXT, genre * 0.78)
  const lines = Math.max(1, Math.min(4, Math.floor((grid.poster - genre * LINE) / (title * LINE))))
  return { ...grid, genre, title, lines }
}

/** Reads out the categories first, then a film for each, one at a time. */
export default function Genres({ stats }) {
  const [films] = useState(stats.genreFilms) // as known when the card comes up, so nothing moves
  const [list, box] = useBox()
  const { subtitle } = getCardText('genres', stats)
  const grid = box && getGrid(films.length, box.width, box.height)
  const step = Math.min(0.5, 2.4 / (films.length - 1))
  return (
    <>
      <ul
        className="genres"
        ref={list}
        style={grid && {
          '--columns': grid.columns,
          '--gap': `${grid.gap}px`,
          '--poster': `${grid.poster / 1.5}px`,
          '--genre': `${grid.genre}px`,
          '--title': `${grid.title}px`,
          '--lines': grid.lines,
        }}
      >
        {grid && films.map(({ genre, film }, i) => (
          <li key={genre} style={{ '--at': `${1.2 + i * step}s` }}>
            <Poster film={film} className="cut-in" aria-hidden="true" />
            <div>
              <h3 className="genre-name">{genre}</h3>
              <p className="genre-film cut-in">{film.title}</p>
            </div>
          </li>
        ))}
      </ul>
      <Subtitle at={0.4}>{subtitle}</Subtitle>
    </>
  )
}
