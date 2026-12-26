import { useEffect, useMemo, useRef, useState } from 'react'
import { pickActor } from '../stats/actor.js'
import { pickCountries } from '../stats/countries.js'
import { getHours } from '../stats/hours.js'
import { fetchDetails, isPending, pickDirector, yearFilms } from './directors.js'
import { filmKey } from './parseDiary.js'
import { nearbyFilms, withoutSpecials } from './posters.js'
import { saveDetails } from './savedFilms.js'
import { flagUrl } from './flagUrl.js'

const HAS_POSTERS = Boolean(import.meta.env.HAS_POSTERS)

/**
 * Adds `director`, `actor`, `peoplePending`, `directorQuiz`, `directorQuizPending`, `hours`, `hoursPending`, `hoursComing`, `countries` and `countriesPending` to the
 * story's stats, and takes specials out of its top films. The details of the opened year's films are looked up: its top
 * films' as soon as their posters are in, the rest once `ready` says all of them are.
 */
export function useDirector(storyStats, stats, ready, posters, postersFailing) {
  const [found, setFound] = useState({}) // { directors, runtime, cast, countries } by filmKey
  const [broken, setBroken] = useState(() => new Set()) // photos that wouldn't load
  const [drawn, setDrawn] = useState(() => new Set()) // photos that have loaded
  const [failing, setFailing] = useState(false) // a request for details has come to nothing

  // Each film's details are asked for once a year opened, however many times this asks.
  const run = useRef(null)
  useEffect(() => {
    if (!stats || !HAS_POSTERS) return setFound({}) // "Use a different file" forgets them
    setFailing(false)
    const request = new AbortController()
    run.current = { signal: request.signal, asked: new Set() }
    return () => request.abort()
  }, [stats])

  const ask = (films) => {
    const { signal, asked } = run.current
    // A year opened again asks only for what is still missing, so a failure can't undo what was found.
    const missing = films.filter(({ title, year }) => {
      const key = filmKey(title, year)
      return posters[key] && !found[key] && !asked.has(key)
    })
    for (const { title, year } of missing) asked.add(filmKey(title, year))
    fetchDetails(missing, posters, {
      signal,
      onFail: () => setFailing(true),
      onFound: (more) => {
        setFound((known) => ({ ...known, ...more }))
        saveDetails(more)
      },
    })
  }

  // The films that could be in the top 10 go as soon as their own posters are in: it has to know which are specials.
  useEffect(() => {
    if (!stats || !HAS_POSTERS) return
    const top = [...stats.topReleases, ...nearbyFilms(stats)]
    if (top.every(({ title, year }) => posters[filmKey(title, year)] !== undefined)) ask(top)
  }, [stats, posters])

  // The rest once every poster is in, so they never slow those down.
  useEffect(() => {
    if (stats && HAS_POSTERS && ready) ask(stats.credits)
  }, [stats, ready]) // not `posters`: what it holds for this year is complete once ready

  const picked = useMemo(
    () => (storyStats && HAS_POSTERS
      ? {
          ...pickDirector(storyStats.credits, posters, found, broken),
          actor: pickActor(storyStats.credits, posters, found, broken),
        }
      : null),
    [storyStats, posters, found, broken],
  )

  // Only once every film is answered, so a total is never of just those that happen to be in.
  const time = useMemo(() => {
    if (!storyStats || !HAS_POSTERS) return null
    const pending = isPending(yearFilms(storyStats.credits), posters, found)
    return {
      hoursPending: pending,
      // Worth holding the films watched for (see StoryPlayer): not once a request has failed.
      hoursComing: pending && !postersFailing && !failing,
      hours: pending ? null : getHours(storyStats.credits, posters, found),
      countries: pending ? null : pickCountries(storyStats.credits, posters, found),
    }
  }, [storyStats, posters, found, postersFailing, failing])

  // Photos and flags are loaded before a slide or the guess can show them, so none is ever empty.
  const quiz = picked?.quiz
  const faces = quiz ? [quiz.answer, ...quiz.wrong].map((person) => person.photo) : []
  const portraits = [picked?.director?.photo, picked?.actor?.photo].filter(Boolean)
  const flags = time?.countries?.length >= 2 ? time.countries.map(({ code }) => flagUrl(code)) : []
  const wanted = [...new Set([...faces, ...portraits, ...flags])]
  useEffect(() => {
    for (const url of wanted.filter((url) => !drawn.has(url))) {
      const image = new Image()
      image.onload = () => setDrawn((now) => new Set(now).add(url))
      image.onerror = () => setBroken((now) => new Set(now).add(url))
      image.referrerPolicy = 'no-referrer'
      image.src = url
    }
  }, [wanted.join()])
  const facesIn = faces.every((url) => drawn.has(url))
  const portraitsIn = portraits.every((url) => drawn.has(url))
  const flagsIn = flags.every((url) => drawn.has(url))

  return useMemo(
    () => (picked
      ? {
          ...withoutSpecials(storyStats, posters, found),
          ...time,
          countries: flagsIn ? time.countries : null,
          countriesPending: time.hoursPending || !flagsIn,
          director: portraitsIn ? picked.director : null,
          actor: portraitsIn ? picked.actor : null,
          peoplePending: picked.pending || !portraitsIn,
          directorQuiz: facesIn ? picked.quiz ?? null : null,
          directorQuizPending: picked.pending || !facesIn,
        }
      : storyStats),
    [storyStats, posters, found, picked, facesIn, portraitsIn, flagsIn, time],
  )
}
