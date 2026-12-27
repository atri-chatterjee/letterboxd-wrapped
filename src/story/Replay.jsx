import IconButton from './IconButton.jsx'

/**
 * Plays the slide on screen again, from the top right corner. Its place is kept while the button is away, so
 * a second quick press there does nothing, rather than counting as a click that goes on.
 */
export default function Replay({ show, onReplay }) {
  const press = (event) => {
    // The button goes while the slide replays. For the keyboard, focus moves on to Next.
    if (event.detail === 0) event.currentTarget.closest('.story').querySelector('.story-bottom [aria-label^="Next"]')?.focus()
    else event.currentTarget.blur()
    onReplay()
  }
  return (
    <span className="replay" onClick={(event) => event.stopPropagation()}>
      {show && <IconButton label="Replay this slide" edge="right" onClick={press} />}
    </span>
  )
}
