import { useEffect, useMemo, useState } from 'react'
import { fetchDirectors, pickDirector } from './directors.js'
import { preload } from './images.js'
import { filmKey } from './parseDiary.js'
import { saveDirectors } from './savedFilms.js'

const HAS_POSTERS = Boolean(import.meta.env.HAS_POSTERS)

/**
 * Adds `director`, `directorPending`, `directorQuiz` and `directorQuizPending` to the story's stats. The directors of the opened year are looked
 * up once `ready` says its posters are in, so they never slow those down.
 */
export function useDirector(storyStats, stats, ready, posters) {
  const [found, setFound] = useState({}) // directors by filmKey
  const [broken, setBroken] = useState(() => new Set()) // photos that wouldn't load
  const [drawn, setDrawn] = useState(() => new Set()) // the guess's photos that have

  useEffect(() => {
    if (!stats || !HAS_POSTERS) return setFound({}) // "Use a different file" forgets them
    if (!ready) return
    const request = new AbortController()
    // A year opened again asks only for what is still missing, so a failure can't undo what was found.
    const missing = stats.credits.filter(({ title, year }) => !found[filmKey(title, year)])
    fetchDirectors(missing, posters, {
      signal: request.signal,
      onFound: (more) => {
        setFound((known) => ({ ...known, ...more }))
        saveDirectors(more)
      },
    })
    return () => request.abort()
  }, [stats, ready]) // not `posters`: what it holds for this year is complete once ready

  const picked = useMemo(
    () => (storyStats && HAS_POSTERS ? pickDirector(storyStats.credits, posters, found, broken) : null),
    [storyStats, posters, found, broken],
  )
  const photo = picked?.director?.photo
  useEffect(() => {
    if (photo) preload(photo, () => setBroken((now) => new Set(now).add(photo)))
  }, [photo])

  // The guess's three photos are loaded before it can be asked, so none shows up empty.
  const quiz = picked?.quiz
  const faces = quiz ? [quiz.answer, ...quiz.wrong].map((person) => person.photo) : []
  useEffect(() => {
    for (const url of faces.filter((url) => !drawn.has(url))) {
      const image = new Image()
      image.onload = () => setDrawn((now) => new Set(now).add(url))
      image.onerror = () => setBroken((now) => new Set(now).add(url))
      image.referrerPolicy = 'no-referrer'
      image.src = url
    }
  }, [faces.join()])
  const facesIn = faces.every((url) => drawn.has(url))

  return useMemo(
    () => (picked
      ? {
          ...storyStats,
          director: picked.director,
          directorPending: picked.pending,
          directorQuiz: facesIn ? picked.quiz ?? null : null,
          directorQuizPending: picked.pending || !facesIn,
        }
      : storyStats),
    [storyStats, picked, facesIn],
  )
}
