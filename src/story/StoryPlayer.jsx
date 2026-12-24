import { useEffect, useLayoutEffect, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { getCards, hasGenres } from './cards.js'
import { preload } from '../data/images.js'
import { getPeep } from './peeps.js'
import Countdown from './Countdown.jsx'
import IconButton from './IconButton.jsx'
import { FADE_PACE, PACE, SLOW } from './pace.js'
import { DESIGNS } from './designs/index.js'
import SummaryActions from './designs/SummaryActions.jsx'
import './designs/designs.css'
import { saveImage } from './summaryImage.js'
import { COUNTDOWN, usePlayback } from './usePlayback.js'
import { useSummaryImage } from './useSummaryImage.js'

// Every story begins with these. The opening shows only the year, so it can play before the films are known.
const FIRST_CARDS = [{ id: 'opening', seconds: 4 }, { id: 'total', seconds: 5 }]

/**
 * One year's story; give each year its own `key`, so nothing carries over from the last one.
 * `stats` is null until the films are settled. onSettle asks for that at once, when a card needs them.
 */
export default function StoryPlayer({ year, otherYears, stats, onSettle, onYear, onForget }) {
  // Settled together with the films, so the progress bar never changes once it shows.
  const [settledCards, setSettledCards] = useState(null)
  if (stats && !settledCards) setSettledCards(getCards(stats))
  const cards = settledCards ?? FIRST_CARDS
  // Fetched as soon as the type is settled, so it's there when its slide comes up.
  const peep = getPeep(stats?.moviegoerType)
  useEffect(() => {
    if (peep) preload(peep, () => {})
  }, [peep])
  // The genre card is passed over if its films still aren't known when it's due.
  const skipped = !stats || hasGenres(stats) ? null : cards.findIndex(({ id }) => id === 'genres')
  const reducedMotion = useReducedMotion()
  // Closing goes to the summary. The films are settled in the same update, so its place among the cards is known.
  const close = (finish) => {
    onSettle()
    finish()
  }
  const { index, run, go, restart, finish, paused, togglePaused, running, onPointerDown } =
    usePlayback(cards.length, close, reducedMotion ? 0 : COUNTDOWN, skipped)
  // Before anything is painted, so a card never shows without its films.
  useLayoutEffect(() => {
    if (index > 0 && !stats) onSettle()
  }, [index, stats])
  const seconds = (duration) => ({ duration: reducedMotion ? 0 : duration / FADE_PACE })
  const counting = index === COUNTDOWN
  const card = cards[index]
  const timing = { '--seconds': `${card?.seconds ?? 0}s`, '--pace': PACE, '--slow': SLOW }
  const isLast = index === cards.length - 1
  // Without motion the credits are a list to scroll, so they wait for the viewer too.
  const waits = isLast || (reducedMotion && card?.id === 'credits')
  const image = useSummaryImage(stats, stats !== null && index >= cards.length - 2) // ready by the last card
  const actions = isLast && (
    <SummaryActions
      image={image}
      years={otherYears}
      onSave={() => saveImage(image)}
      onRestart={restart}
      onYear={onYear}
      onForget={onForget}
    />
  )
  const Design = card && (stats || card.id === 'opening') ? DESIGNS[card.id] : null

  return (
    <div
      className="story"
      data-card={card?.id}
      data-running={running}
      style={timing}
      onPointerDown={onPointerDown}
      onContextMenu={(event) => {
        if (event.target.tagName !== 'IMG' || !isLast) event.preventDefault() // the summary can be saved this way too
      }}
    >
      <header className="bar story-top">
        <div className="progress" data-settled={stats !== null} role="img" aria-label={counting || !stats ? 'Starting' : `Card ${index + 1} of ${cards.length}`}>
          {cards.map(({ id }, i) => (
            <span key={id} className="segment">
              {i === index && !waits ? (
                // This fill is the timer: when it finishes, the story moves on.
                <span key={run} className="fill fill-running" onAnimationEnd={() => go(1)} />
              ) : (
                <span className="fill" data-full={i <= index} />
              )}
            </span>
          ))}
        </div>
        <div className="story-controls">
          {/* The summary has nowhere to close to. Hidden rather than removed, so nothing moves. */}
          <IconButton label="Close" edge="left" onClick={() => close(finish)} style={{ visibility: isLast ? 'hidden' : undefined }} />
          {!waits && (
            <IconButton label={paused ? 'Play' : 'Pause'} edge="right" onClick={togglePaused} />
          )}
        </div>
      </header>

      <main className="picture" aria-live={card?.id === 'credits' ? 'off' : 'polite'} aria-atomic={!isLast}>
        <AnimatePresence mode="wait">
          <motion.section
            key={index}
            className={`card card-${card?.id ?? 'countdown'}`}
            style={timing} // its own copy, so the zoom doesn't jump while fading out
            initial={{ opacity: 0 }}
            animate={{ opacity: 1, transition: seconds(0.4) }}
            exit={{ opacity: 0, transition: seconds(0.25) }}
          >
            {counting ? <Countdown onDone={() => go(1)} /> : Design && <Design stats={stats ?? { year }} image={image} actions={actions} />}
          </motion.section>
        </AnimatePresence>
      </main>

      {/* The last card brings its own buttons. */}
      {!isLast && (
        <footer className="bar story-bottom">
          <IconButton label="Previous" edge="left" className="step-button" onClick={() => go(-1)} disabled={index <= 0} />
          <IconButton label="Next" edge="right" className="step-button" onClick={() => go(1)} />
        </footer>
      )}
    </div>
  )
}
