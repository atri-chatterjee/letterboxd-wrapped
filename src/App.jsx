import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { preload } from './data/images.js'
import { answersFor, fetchPosters, getPosterFilms, withoutAnswer, withoutShows, withPosters } from './data/posters.js'
import { clearDiary, loadDiary, loadReviews, saveDiary } from './data/savedDiary.js'
import { clearFilms, loadFilms, saveFilms } from './data/savedFilms.js'
import { askedInMemory, clearAsked } from './data/savedGuess.js'
import { clearTypes, loadTypes, saveType } from './data/savedTypes.js'
import { useDirector } from './data/useDirector.js'
import { getOpeningYear, getStats, getYears } from './stats/getStats.js'
import { settleType } from './stats/settleType.js'
import { getStory, loadStory, reloadOnce, takeReload } from './story/loadStory.js'
import UploadScreen from './ui/UploadScreen.jsx'
import YearScreen from './ui/YearScreen.jsx'
import { countDemoStart, countMovieStart } from './visits.js'

const HAS_POSTERS = Boolean(import.meta.env.HAS_POSTERS)

export default function App() {
  const [ownEntries, setEntries] = useState(loadDiary) // null until there is a diary
  const [ownReviews, setReviews] = useState(loadReviews)
  const [ownYear, setYear] = useState(() => ownEntries && getOpeningYear(ownEntries, new Date()))
  // The example, while it plays: a made-up diary in the viewer's place. Nothing of the viewer's own is read or
  // saved for it, only the poster answers, which are the same for everyone.
  const [demo, setDemo] = useState(null) // { year, entries, reviews, asked }
  const { entries, reviews, year } = demo ?? { entries: ownEntries, reviews: ownReviews, year: ownYear }
  const [playing, setPlaying] = useState(false)
  // Settled while the story opens: the diary without TV shows, and what was known about its films then.
  const [story, setStory] = useState(null) // { entries, details, type }
  const [posters, setPosters] = useState(() => (HAS_POSTERS ? loadFilms() : {})) // { poster, genres, language, average, votes } by filmKey
  const stats = useMemo(() => (entries ? getStats(entries, year, null, reviews) : null), [entries, year, reviews])
  const [checked, setChecked] = useState(null) // the stats whose lookup has finished
  const [failing, setFailing] = useState(false) // a request for posters has come to nothing
  const filmStats = useMemo(
    () => (story ? { ...getStats(story.entries, year, story.details, reviews), moviegoerType: story.type } : null),
    [story, year, reviews],
  )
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
    setFailing(false)
    const films = getPosterFilms(stats)
    preloadAll(answersFor(films, posters))
    fetchPosters(withoutAnswer(films, posters), {
      signal: request.signal,
      onFail: () => setFailing(true),
      onFound: (found) => {
        setPosters((known) => ({ ...known, ...found }))
        saveFilms(found)
        preloadAll(found)
      },
    }).then(() => !request.signal.aborted && setChecked(stats))
    return () => request.abort()
  }, [stats]) // not `posters`: each batch changes them, and must not start the lookup again

  const directedStats = useDirector(storyStats, stats, checked === stats, posters, failing)

  // The list of films and the moviegoer type are settled once per story, so nothing changes while it plays:
  // when the lookup is finished, or when the first card that needs them comes up. A TV show that isn't known
  // by then stays in until the story is started again.
  const ready = !HAS_POSTERS || checked === stats
  const settle = () => {
    if (story) return
    const kept = withoutShows(entries, posters)
    const saved = demo ? {} : loadTypes()
    const { type, remember } = settleType(getStats(kept, year, posters), posters, saved, { finished: ready, hasLookup: HAS_POSTERS })
    if (remember && !demo) saveType(year, type)
    setStory((now) => now ?? { entries: kept, details: posters, type })
  }
  useLayoutEffect(() => {
    if (playing && ready) settle()
  }, [playing, ready, stats]) // `stats` too: another year can follow while both stay true

  // Everything that belongs to a year changes together, so no year is ever shown with another's films.
  const play = (next) => {
    setYear(next)
    setStory(null)
    setPlaying(true)
    countMovieStart() // counted once a page load, however many times this runs
  }
  // The start screen stays until the movie's code is here, so there is never a blank screen between them.
  const [loading, setLoading] = useState(null) // null | 'waiting' | 'failed'
  const asked = useRef(false)
  const start = () => {
    if (getStory()) return play(year)
    if (asked.current) return
    asked.current = true
    setLoading('waiting')
    loadStory()
      .catch(loadStory)
      .then(
        () => {
          setLoading(null)
          play(year)
        },
        () => {
          // Never reloads away a diary that couldn't be saved.
          if (!(loadDiary() && reloadOnce())) setLoading('failed')
        },
      )
      .finally(() => (asked.current = false))
  }
  // Fetched quietly once the first page has shown. A failure here waits for the button.
  useEffect(() => {
    if (takeReload() && entries) start()
    else loadStory().catch(() => {})
  }, [])
  // The example's diary is fetched only now, with the movie if that isn't here yet. It never reloads the page:
  // that would start the viewer's own movie.
  const wantsExample = useRef(false)
  const startExample = () => {
    if (asked.current) return
    asked.current = true
    wantsExample.current = true
    setLoading('waiting')
    Promise.all([import('./demo/demoDiary.js'), loadStory().catch(loadStory)])
      .then(
        ([{ demoDiary }]) => {
          if (!wantsExample.current) return // a file was imported meanwhile
          setLoading(null)
          setDemo({ ...demoDiary(), asked: askedInMemory() })
          setStory(null)
          setPlaying(true)
          countDemoStart()
        },
        () => setLoading('failed'),
      )
      .finally(() => (asked.current = false))
  }
  const leaveExample = () => {
    setDemo(null)
    setStory(null)
    setPlaying(false)
  }
  const open = (diary, found) => {
    wantsExample.current = false
    setLoading(null)
    clearTypes() // a new diary starts afresh
    clearAsked()
    setEntries(diary)
    setReviews(found)
    setYear(getOpeningYear(diary, new Date()))
    saveDiary(diary, found)
  }
  const forget = () => {
    clearDiary()
    clearFilms()
    clearTypes()
    clearAsked()
    setPosters({})
    setReviews([])
    setStory(null)
    setPlaying(false)
    setEntries(null)
  }

  const StoryPlayer = getStory() // here whenever `playing` is true
  let screen
  if (!entries) {
    screen = <UploadScreen onEntries={open} onExample={startExample} loading={loading} />
  } else if (!playing) {
    screen = <YearScreen onStart={start} loading={loading} />
  } else {
    screen = (
      <StoryPlayer
        key={demo ? 'demo' : year}
        year={year}
        otherYears={getYears(entries).filter((other) => other !== year)}
        asked={demo?.asked}
        onOwn={demo ? leaveExample : undefined}
        stats={directedStats}
        onSettle={settle}
        onYear={play}
        onForget={forget}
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
