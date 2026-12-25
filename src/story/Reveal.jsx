import { useEffect, useState } from 'react'

/**
 * A slide that teases: `line` shows first, then gives way to the slide by itself. It does so once a play.
 * Going back (`back`), coming again, or to a slide left during its line, shows the finished slide. `children(finished)` draws it.
 * The line's animation is its clock, so it waits with the others while the card is still on its way in.
 */
export default function Reveal({ id, line, seen, still, back, children }) {
  const [finished] = useState(() => back || seen.has(id))
  const [teasing, setTeasing] = useState(!finished && !still)
  useEffect(() => {
    seen.add(id)
  }, [])
  if (teasing) return <p className="tease" onAnimationEnd={() => setTeasing(false)}>{line}</p>
  return (
    <>
      {children(finished)}
      {/* Marks the card, so its styles can leave the animations out. */}
      {finished && <span data-finished hidden />}
    </>
  )
}
