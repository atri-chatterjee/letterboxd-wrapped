import { useEffect, useLayoutEffect, useMemo, useState } from 'react'
import { preload } from './data/images.js'
import { answersFor, fetchPosters, getPosterFilms, withoutAnswer, withoutShows, withPosters } from './data/posters.js'
import { clearDiary, loadDiary, saveDiary } from './data/savedDiary.js'
import { clearFilms, loadFilms, saveFilms } from './data/savedFilms.js'
import { getStats, getYears } from './stats/getStats.js'
import StoryPlayer from './story/StoryPlayer.jsx'
import UploadScreen from './ui/UploadScreen.jsx'
import YearScreen from './ui/YearScreen.jsx'

const HAS_POSTERS = Boolean(import.meta.env.HAS_POSTERS)

export default function App() {
  const [entries, setEntries] = useState(loadDiary) // null until there is a diary
  const [year, setYear] = useState(() => entries && getYears(entries)[0])
  const [playing, setPlaying] = useState(false)
  // Settled while the story opens: the diary without TV shows, and what was known about its films then.
  const [story, setStory] = useState(null) // { entries, details }
  const [posters, setPosters] = useState(() => (HAS_POSTERS ? loadFilms() : {})) // { poster, genres, language, average, votes } by filmKey
  const stats = useMemo(() => (entries ? getStats(entries, year) : null), [entries, year])
  const [checked, setChecked] = useState(null) // the stats whose lookup has finished
  const filmStats = useMemo(() => (story ? getStats(story.entries, year, story.details) : null), [story, year])
  const storyStats = useMemo(
    () => (filmStats && HAS_POSTERS ? withPosters(filmStats, posters) : filmStats),
    [filmStats, posters],
  )

  // Starts as soon as a year is shown. Leaving the year stops it. Only films without a remembered answer are looked up.
  useEffect(() => {
    if (!stats || !HAS_POSTERS) return
    const request = new AbortController()
    const preloadAll = (found) => {
      for (const [key, film] of Object.entries(found)) {
        if (!film?.poster) continue
        // A film whose image won't load is shown like any other without a poster.
        preload(film.poster, () => setPosters((known) => ({ ...known, [key]: { ...film, poster: null } })))
      }
    }
    const films = getPosterFilms(stats)
    preloadAll(answersFor(films, posters))
    fetchPosters(withoutAnswer(films, posters), {
      signal: request.signal,
      onFound: (found) => {
        setPosters((known) => ({ ...known, ...found }))
        saveFilms(found)
        preloadAll(found)
      },
    }).then(() => !request.signal.aborted && setChecked(stats))
    return () => request.abort()
  }, [stats]) // not `posters`: each batch changes them, and must not start the lookup again

  // The list of films and the moviegoer type are settled once per story, so nothing changes while it plays:
  // when the lookup is finished, or when the first card that needs them comes up. A TV show that isn't known
  // by then stays in until the story is started again.
  const settle = () => setStory((now) => now ?? { entries: withoutShows(entries, posters), details: posters })
  const ready = !HAS_POSTERS || checked === stats
  useLayoutEffect(() => {
    if (playing && ready) settle()
  }, [playing, ready, stats]) // `stats` too: another year can follow while both stay true

  // Everything that belongs to a year changes together, so no year is ever shown with another's films.
  const play = (next) => {
    setYear(next)
    setStory(null)
    setPlaying(true)
  }
  const stop = () => {
    setYear(getYears(entries)[0]) // the start page always offers the newest
    setStory(null)
    setPlaying(false)
  }

  const open = (diary) => {
    setEntries(diary)
    setYear(getYears(diary)[0])
    saveDiary(diary)
  }
  const forget = () => {
    clearDiary()
    clearFilms()
    setPosters({})
    setStory(null)
    setPlaying(false)
    setEntries(null)
  }

  let screen
  if (!entries) {
    screen = <UploadScreen onEntries={open} />
  } else if (!playing) {
    screen = <YearScreen year={year} onStart={() => play(year)} />
  } else {
    screen = (
      <StoryPlayer
        key={year}
        year={year}
        otherYears={getYears(entries).filter((other) => other !== year)}
        stats={storyStats}
        onSettle={settle}
        onYear={play}
        onForget={forget}
        onExit={stop}
      />
    )
  }

  // The frame outlives each screen, so its bars can move when the story starts.
  return (
    <div className="frame" data-mask={playing ? 'scope' : 'open'}>
      {screen}
    </div>
  )
}
