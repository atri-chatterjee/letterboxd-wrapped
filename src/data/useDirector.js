import { useEffect, useMemo, useState } from 'react'
import { pickActor } from '../stats/actor.js'
import { getHours } from '../stats/hours.js'
import { fetchDetails, isPending, pickDirector, yearFilms } from './directors.js'
import { filmKey } from './parseDiary.js'
import { saveDetails } from './savedFilms.js'

const HAS_POSTERS = Boolean(import.meta.env.HAS_POSTERS)

/**
 * Adds `director`, `actor`, `peoplePending`, `directorQuiz`, `directorQuizPending`, `hours` and `hoursPending` to the
 * story's stats. The details of the opened year's films are looked up once `ready` says its posters are in, so
 * they never slow those down.
 */
export function useDirector(storyStats, stats, ready, posters) {
  const [found, setFound] = useState({}) // { directors, runtime, cast, countries } by filmKey
  const [broken, setBroken] = useState(() => new Set()) // photos that wouldn't load
  const [drawn, setDrawn] = useState(() => new Set()) // photos that have loaded

  useEffect(() => {
    if (!stats || !HAS_POSTERS) return setFound({}) // "Use a different file" forgets them
    if (!ready) return
    const request = new AbortController()
    // A year opened again asks only for what is still missing, so a failure can't undo what was found.
    const missing = stats.credits.filter(({ title, year }) => !found[filmKey(title, year)])
    fetchDetails(missing, posters, {
      signal: request.signal,
      onFound: (more) => {
        setFound((known) => ({ ...known, ...more }))
        saveDetails(more)
      },
    })
    return () => request.abort()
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
    return { hoursPending: pending, hours: pending ? null : getHours(storyStats.credits, posters, found) }
  }, [storyStats, posters, found])

  // Photos are loaded before the slide or the guess can show them, so none is ever empty.
  const quiz = picked?.quiz
  const faces = quiz ? [quiz.answer, ...quiz.wrong].map((person) => person.photo) : []
  const portraits = [picked?.director?.photo, picked?.actor?.photo].filter(Boolean)
  const wanted = [...new Set([...faces, ...portraits])]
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

  return useMemo(
    () => (picked
      ? {
          ...storyStats,
          ...time,
          director: portraitsIn ? picked.director : null,
          actor: portraitsIn ? picked.actor : null,
          peoplePending: picked.pending || !portraitsIn,
          directorQuiz: facesIn ? picked.quiz ?? null : null,
          directorQuizPending: picked.pending || !facesIn,
        }
      : storyStats),
    [storyStats, picked, facesIn, portraitsIn, time],
  )
}
