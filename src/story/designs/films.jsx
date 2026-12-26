import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import Poster from '../../ui/Poster.jsx'
import Title, { getTitleFit } from '../../ui/Title.jsx'
import { getCardText } from '../cardText.js'
import Subtitle from './Subtitle.jsx'
import { useBox } from './useBox.js'

// Known from the start, so the layout never changes when the images arrive.
const HAS_POSTERS = Boolean(import.meta.env.HAS_POSTERS)

/** Characters per line that give the best film's title about four lines, without breaking a word. */
const getLine = (title) =>
  Math.max(getTitleFit(title).narrow * 0.65, ...title.split(/\s+/).map((word) => getTitleFit(word).narrow))

/** Counts down to the best one, which gets the most room. */
export function TopFilms({ stats, onShow }) {
  const [topReleases] = useState(stats.topReleases) // as known when the card comes up, so no film is swapped
  // Its first five stay the five for the rest of the play, if tickets haven't settled them.
  useEffect(() => onShow(topReleases.filter((film) => film.poster !== null).slice(0, 5)), [])
  const [reviews] = useState(stats.reviews)
  const { list, quote, subtitle } = getCardText('top-films', { ...stats, topReleases, reviews })
  const hasPosters = HAS_POSTERS && topReleases.some((film) => film.poster !== null)
  // A poster that was still being looked up can arrive while the card is up.
  const latest = ({ title, year, poster }) =>
    poster ?? stats.posterWall?.find((film) => film.title === title && film.year === year)?.poster
  return (
    <>
      <ol className="top-films" data-posters={hasPosters} style={{ '--rows': Math.min(5, list.length - 1), '--columns': list.length > 6 ? 2 : 1, '--share': list.length > 6 ? '1fr' : '1.4fr' }}>
        {list.map(({ label, film }, i) => {
          const review = i === 0 && quote && <blockquote className="top-quote arrive-small">“{quote}”</blockquote>
          // It goes under the poster; without one, under the title.
          const underPoster = hasPosters && Boolean(latest(film))
          return (
            <li key={i} className="top-film" data-quoted={review ? true : undefined} style={{ '--line': getLine(label) }}>
              {hasPosters && <Poster film={{ ...film, poster: latest(film) }} className="arrive-picture" aria-hidden="true" />}
              <span className="rank arrive-head" aria-hidden="true">{i + 1}</span>
              <div className="arrive-head">
                <p className="film-title">{label}</p>
                {!underPoster && review}
              </div>
              {underPoster && review}
            </li>
          )
        })}
      </ol>
      <Subtitle>{subtitle}</Subtitle>
    </>
  )
}

const MOST_COPIES = 5
const CROWD = 12 // more rewatched films than this get some of the number's room
const REWATCH_GAP = 0.08 // between posters, as a share of a poster's width
const PILE_SHARE = 1.5 // a print on the pile, at its smallest, in posters
// Rough widths in average letters: Chinese, Japanese and Korean count double.
const widthOf = (word) => [...word].reduce((sum, char) => sum + (char.codePointAt(0) > 0x2e80 ? 1.8 : /[MWmw]/.test(char) ? 1.4 : 1), 0)

/**
 * Lays `count` posters out in a box, as large as they can be, give or take a little if
 * that leaves fewer gaps. A standout takes the place of four. `lastRow` is how many are
 * in the last row, and `lastColumn` where they start, in half posters, to be centered.
 */
export function getRewatchWall(count, hasStandout, width, height) {
  const least = hasStandout ? 2 : 1
  const cells = count + (hasStandout ? 3 : 0)
  const layouts = Array.from({ length: count }, (_, i) => {
    const columns = least + i
    const rows = Math.max(least, Math.ceil(cells / columns))
    const poster = Math.min(
      width / (columns + (columns - 1) * REWATCH_GAP),
      height / (rows * 1.5 + (rows - 1) * REWATCH_GAP),
    )
    return { columns, rows, poster, empty: rows * columns - cells }
  })
  const largest = Math.max(...layouts.map(({ poster }) => poster))
  const { empty, ...best } = layouts
    .filter(({ poster }) => poster >= largest * 0.9)
    .reduce((a, b) => (b.empty / b.columns < a.empty / a.columns ? b : a))
  const taken = hasStandout && best.rows === 2 ? 2 : 0 // columns of the last row under the standout
  return { ...best, lastRow: Math.max(0, best.columns - taken - empty), lastColumn: taken * 2 + empty + 1 }
}

const SMALLEST_TITLE = 10 // pixels; smaller than this can't be read
const LETTER = 0.68 // a wide-ish letter's width, as a share of the font size, so no word is cut

/** The font size at which a title fits on a poster this wide, or null if that is too small to read. */
export function getTileTitle(title, poster) {
  // Chinese, Japanese and Korean can break after any character.
  const words = title.split(/\s+|(?<=[\u2e80-\uffff])/).filter(Boolean).map((word) => widthOf(word))
  const width = poster * 0.9
  for (let size = Math.max(poster * 0.12, 11); size >= SMALLEST_TITLE; size -= 0.5) {
    const perLine = width / (size * LETTER)
    if (Math.max(...words) > perLine) continue
    let lines = 1
    let used = 0
    for (const word of words) {
      if (used && used + 1 + word > perLine) [lines, used] = [lines + 1, word]
      else used += (used ? 1 : 0) + word
    }
    if (lines * size * 1.15 <= poster * 1.5 * 0.92) return size
  }
  return null
}

/** Marks a film rewatched more than once this year. */
const Times = ({ times }) => times > 1 && <span className="times">{times}x</span>

/**
 * Posters of the films, never a blank one. A film without one shows its title if that
 * can be read; otherwise it is left out. All keep their places while any film is still
 * being looked up, so late posters fade in without moving anything and gaps close once.
 */
function RewatchWall({ box, film, times, others, revealAt }) {
  const layOut = (hasFilm, rest) => getRewatchWall(rest.length + (hasFilm ? 1 : 0), hasFilm, box.width, box.height)
  const full = layOut(Boolean(film), others)
  const waiting = [film, ...others].some((item) => item && item.poster === undefined)
  const hasRoom = (item, width) => waiting || item.poster || getTileTitle(item.title, width) !== null
  const best = film && hasRoom(film, full.poster * PILE_SHARE) ? film : null
  const rest = others.filter((other) => hasRoom(other, full.poster))
  const { columns, rows, poster, lastRow, lastColumn } = layOut(Boolean(best), rest)
  const copies = best ? Math.min(best.views, MOST_COPIES) : 0

  const layout = { '--tracks': columns * 2, '--poster': `${poster}px`, '--gap': `${poster * REWATCH_GAP}px` }
  const place = (i) => {
    if (best && rows === 2 && lastRow === 0) return { gridRow: '1 / span 2' } // one row, beside the standout
    return i === rest.length - lastRow ? { gridColumnStart: lastColumn } : null
  }
  // A title that can't be read is never shown, so that place stays empty until its poster loads.
  const tile = (item, width) => {
    const size = getTileTitle(item.title, width)
    return { film: item, 'data-readable': size !== null, style: { '--size': `${size ?? 0}px` } }
  }
  return (
    <ul className="rewatch-wall" style={layout} aria-hidden="true">
      {best && (
        <li className="standout">
          <div className="pile" style={{ '--copies': copies }}>
            {Array.from({ length: copies }, (_, i) => {
              const { style, ...print } = tile(best, poster * PILE_SHARE)
              return <Poster key={i} {...print} className="cut-in" style={{ ...style, '--i': i, '--at': `${0.5 + i * 0.3}s` }} />
            })}
          </div>
          <Times times={times} />
        </li>
      )}
      {rest.map((other, i) => (
        <li key={`${other.title}|${other.year}`} className="focus-in" style={{ '--at': `${revealAt(others.indexOf(other))}s`, ...place(i) }}>
          <Poster {...tile(other, poster)} />
          <Times times={other.times} />
        </li>
      ))}
    </ul>
  )
}

/** Makes a list of titles as large as fits its box. If need be it shortens the long ones, then counts the last ones instead. */
function fitTitles(list, box) {
  const items = [...list.children]
  const more = items.pop()
  const fits = () => list.offsetHeight <= box.height && list.scrollWidth <= box.width
  const shrink = () => {
    let size = Math.min(44, box.width / 9)
    list.style.fontSize = `${size}px`
    while (!fits() && size > SMALLEST_TITLE) {
      size = Math.max(SMALLEST_TITLE, size * 0.94)
      list.style.fontSize = `${size}px`
    }
  }
  for (const item of list.children) item.hidden = item === more
  list.dataset.short = false
  shrink()
  if (fits()) return
  list.dataset.short = true
  shrink()
  for (let left = items.length - 1; left > 0 && !fits(); left -= 1) {
    items[left].hidden = true
    more.hidden = false
    more.textContent = `and ${items.length - left} more`
  }
}

/** Without posters: the titles. */
function RewatchTitles({ box, film, times, others, revealAt }) {
  const list = useRef(null)
  const titles = [film, ...others].map((item) => item?.title).join('|')
  useLayoutEffect(() => fitTitles(list.current, box), [box, titles])
  return (
    <ul className="rewatch-titles" ref={list} aria-hidden="true">
      {film && <li className="standout focus-in" style={{ '--at': '0.5s' }}><span>{film.title}</span><Times times={times} /></li>}
      {others.map((other, i) => (
        <li key={i} className="focus-in" style={{ '--at': `${revealAt(i)}s` }}><span>{other.title}</span><Times times={other.times} /></li>
      ))}
      <li className="more" />
    </ul>
  )
}

/** Every film seen again this year. The one seen most is a pile, with a print for each time. */
export function Rewatches({ stats }) {
  const { title, film, times, others, subtitle } = getCardText('rewatches', stats)
  const [area, box] = useBox()
  const [number, word] = title.split(' ')
  const all = film ? [{ ...film, times }, ...others] : others
  // Undefined means still being looked up. Only when every answer is "none" do titles take over.
  const Films = HAS_POSTERS && all.some(({ poster }) => poster !== null) ? RewatchWall : RewatchTitles
  const revealAt = (i) => 0.6 + Math.min(0.25, 1.6 / others.length) * i // all within 1.6 seconds
  return (
    <>
      <div className="split rewatched" data-crowded={all.length > CROWD} data-films={all.length}>
        <h2 className="tally" style={{ '--digits': Math.max(number.length, 2) }}>
          <span className="sr-only">{title}</span>
          <span className="tally-number focus-in" aria-hidden="true">{number}</span>
          <span aria-hidden="true">{word}</span>
        </h2>
        <p className="sr-only">{all.map((item) => (item.times > 1 ? `${item.title}, ${item.times} times` : item.title)).join('. ')}</p>
        <div className="rewatched-films" ref={area}>
          {box && <Films box={box} film={film} times={times} others={others} revealAt={revealAt} />}
        </div>
      </div>
      <Subtitle at={2.6}>{subtitle}</Subtitle>
    </>
  )
}

/** A silent-film title card. */
export function Oldest({ stats }) {
  const { title, film, subtitle } = getCardText('oldest', stats)
  return (
    <>
      <div className="intertitle" data-posters={HAS_POSTERS}>
        {HAS_POSTERS && <Poster film={film} className="arrive-picture" aria-hidden="true" />}
        <div className="arrive-head">
          <Title>{title}</Title>
          <p>{film.year}</p>
        </div>
      </div>
      <Subtitle>{subtitle}</Subtitle>
    </>
  )
}

/** Split screen: the year's first film and its last. */
export function FirstLast({ stats }) {
  const { list, subtitle } = getCardText('first-last', stats)
  return (
    <>
      <div className="split-screen">
        {list.map(({ label, value, film }, i) => (
          <div key={i} className="half">
            {HAS_POSTERS && <Poster film={film} className="arrive-picture" aria-hidden="true" />}
            <div className="arrive-head">
              <p>{value}</p>
              <Title as="h3">{label}</Title>
            </div>
          </div>
        ))}
      </div>
      <Subtitle>{subtitle}</Subtitle>
    </>
  )
}
