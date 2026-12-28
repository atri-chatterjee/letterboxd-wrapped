import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { answersShownBy, cardKey, getCards, getUnready, keepReached, endsHours, passedKinds, placeGuess, placeHours } from './cards.js'
import { preload } from '../data/images.js'
import { loadAsked, saveAsked } from '../data/savedGuess.js'
import { chooseGuess, getGuess, stillHolds } from './guess.js'
import { getPeep } from './peeps.js'
import { CINEMA_PHOTOS } from './cinemaPhotos.js'
import Countdown from './Countdown.jsx'
import { getTease } from './cardText.js'
import { withFive } from './tickets.js'
import Reveal from './Reveal.jsx'
import { useArrived } from './useArrived.js'
import IconButton from './IconButton.jsx'
import Replay from './Replay.jsx'
import { FADE_PACE, PACE, SLOW } from './pace.js'
import { DESIGNS } from './designs/index.js'
import SummaryActions from './designs/SummaryActions.jsx'
import './designs/designs.css'
import { saveImage } from './summaryImage.js'
import { COUNTDOWN, usePlayback } from './usePlayback.js'
import { useSummaryImage } from './useSummaryImage.js'
import { usePhone, useSwipe } from './useSwipe.js'

// Every story begins with these. The opening shows only the year, so it can play before the films are known.
const FIRST_CARDS = [{ id: 'opening' }, { id: 'total' }]

const SKIPPED = 'skipped' // the hours' place when the running times came too late
const SAVED = { load: loadAsked, save: saveAsked } // the guess order, remembered in the browser

// How a card comes and goes. With a `step`, on a phone, the two move together like one page, `rest` px of
// the way being left after the finger; without one they fade.
const SLIDE = { duration: 0.28, ease: [0.2, 0.8, 0.2, 1] }
const CARD_MOVES = {
  from: ({ step, rest }) => (step ? { opacity: 1, y: step * rest } : { opacity: 0, y: 0 }),
  here: ({ step, fadeIn }) => ({ opacity: 1, y: 0, transition: step ? SLIDE : fadeIn }),
  gone: ({ step, rest, fadeOut }) => (step ? { y: -step * rest, transition: SLIDE } : { opacity: 0, transition: fadeOut }),
}

/**
 * One year's story; give each year its own `key`, so nothing carries over from the last one.
 * `stats` is null until the films are settled. onSettle asks for that at once, when a card needs them.
 */
export default function StoryPlayer({ year, otherYears, stats: latest, onSettle, onYear, onForget, asked: memory = SAVED, onOwn }) {
  // The five top films the viewer has been shown. Every slide after goes by them (see withFive).
  const [five, setFive] = useState(null)
  const stats = useMemo(() => withFive(latest, five), [latest, five])
  const showFive = (films) => {
    if (films.length >= 3) setFive((now) => now ?? films.map(({ rank, ...film }) => film))
  }
  // Settled together with the films, so the progress bar never changes once it shows.
  const [settledCards, setSettledCards] = useState(null)
  if (stats && !settledCards) setSettledCards(getCards(stats))
  // How far the story has got: cards up to there keep their places (see keepReached).
  const reached = useRef({ cards: [], count: 0 })
  // Where the hours go: the cardKey of the card they follow, or SKIPPED. Null until that is settled, once a play.
  const hoursPlace = useRef(null)
  // The questions whose answer has been on screen. It only grows, until the story is played again.
  const seen = useRef(new Set())
  // The guess card's choices are taken as it opens, and stay. From then on it is the one question of this
  // play, so going back asks it again. Playing again asks the next one.
  const [last, setLast] = useState(memory.load) // as it was when this play began
  const [opened, setOpened] = useState(null) // { run, ask, guess, picked }
  // Only the guess card is still open to change: a question that can't be asked yet gives way to another.
  const before = reached.current.cards.slice(0, reached.current.count)
  const passed = [...passedKinds(before), ...seen.current]
  // Once the running times are in, the hours are the next card after the one on screen.
  const here = reached.current.cards[reached.current.count - 1]
  const place = hoursPlace.current ?? (stats?.hours && here ? (here.id === 'opening' ? 'total' : cardKey(here)) : null)
  const listed = settledCards ? placeHours(placeGuess(settledCards, opened?.ask ?? chooseGuess(stats, passed, last.kind)), place === SKIPPED ? null : place) : FIRST_CARDS
  const cards = keepReached(reached.current.cards, reached.current.count, listed)
  // Fetched as soon as the type is settled, so it's there when its slide comes up.
  const peep = getPeep(stats?.moviegoerType)
  useEffect(() => {
    if (peep) preload(peep, () => {})
  }, [peep])
  // The same for the cinema's photo, the one this year shows.
  const photo = CINEMA_PHOTOS[stats?.cinema?.id]?.src
  useEffect(() => {
    if (photo) preload(photo, () => {})
  }, [photo])
  const reducedMotion = useReducedMotion()
  const teased = useRef(new Set()) // the slides whose teaser has had its turn this play
  // Closing goes to the summary. The films are settled in the same update, so its place among the cards is known.
  const close = (finish) => {
    onSettle()
    finish()
  }
  // A card whose lookup still isn't in is passed over when it's due.
  const getSkipped = () => {
    if (!stats) return null
    const unready = getUnready(cards, stats, opened?.ask, seen.current)
    return hoursPlace.current === SKIPPED ? [...unready, cards.findIndex(({ id }) => id === 'hours')] : unready
  }
  // Set below, once it is known whether the card on screen has shown everything.
  const held = useRef(false)
  const isHeld = useCallback(() => held.current, [])
  // The tickets take taps and keys from the whole screen until all are open (see Tickets).
  const ticketTap = useRef(null)
  const onTickets = useRef(false)
  const pressTickets = useCallback(() => onTickets.current && (ticketTap.current?.() ?? true), [])
  const [tickets, setTickets] = useState({}) // the `run` they are on, and whether they are `closed` or `midway`
  const { index, run, stepped, go, begin, restart, finish, replay, onClick } =
    usePlayback(cards.length, close, reducedMotion ? 0 : COUNTDOWN, getSkipped, isHeld, pressTickets)
  useLayoutEffect(() => {
    reached.current = { cards, count: index + 1 }
    // The hours stay where they were first put past the films watched, or out, for the rest of this play.
    if (stats?.hours) {
      if (index > 1) hoursPlace.current ??= place
    } else if (cards[index] && endsHours(cards[index])) hoursPlace.current ??= SKIPPED
    for (const ask of answersShownBy(cards[index]?.id)) seen.current.add(ask)
  })
  // Before anything is painted, so a card never shows without its films.
  useLayoutEffect(() => {
    if (index > 0 && !stats) onSettle()
  }, [index, stats])
  const guessing = cards[index]?.id === 'guess'
  if (guessing && opened?.run !== run) {
    const { ask } = cards[index]
    const same = opened?.ask === ask && opened.guess && stillHolds(stats, opened.guess)
    const guess = same ? opened.guess : getGuess(stats, ask, last.date)
    // An answer already given stays with its question.
    setOpened({ run, ask: guess ? ask : opened?.ask, guess, picked: same ? opened.picked : null })
  }
  // Only a question that has been on screen counts as asked.
  const asked = guessing && opened?.run === run ? opened.guess : null
  useEffect(() => {
    if (asked) memory.save(asked)
  }, [asked])
  // A poster can fail just as the card opens. Then there is nothing to ask.
  const missed = guessing && opened?.run === run && !opened.guess
  useEffect(() => {
    if (missed) go(1)
  }, [missed])
  const seconds = (duration) => ({ duration: reducedMotion ? 0 : duration / FADE_PACE })
  const phone = usePhone()
  const root = useRef(null)
  const released = useRef(0) // how far the finger had already taken the card
  const [arrived, setArrived] = useState(null) // the `run` whose card has finished sliding in
  // While two cards are on screen, the one leaving is for the eyes only.
  useLayoutEffect(() => {
    const cards = [...root.current.querySelectorAll('.card')]
    cards.forEach((card, i) => { card.inert = i < cards.length - 1 })
  }, [run])
  useSwipe(root, phone, (step, moved) => {
    if (step > 0 ? index === cards.length - 1 || held.current : index <= 0) return false
    released.current = moved
    go(step)
    return true
  })
  const press = (step) => {
    released.current = 0
    go(step)
  }
  const slide = phone && !reducedMotion ? stepped : 0
  const moves = { step: slide, rest: window.innerHeight - released.current, fadeIn: seconds(0.4), fadeOut: seconds(0.25) }
  const counting = index === COUNTDOWN
  const card = cards[index]
  const timing = { '--pace': PACE, '--slow': SLOW }
  const isLast = index === cards.length - 1
  const image = useSummaryImage(stats, stats !== null && index >= cards.length - 2) // ready by the last card
  const actions = isLast && (
    <SummaryActions
      image={image}
      years={otherYears}
      onSave={() => saveImage(image)}
      onRestart={() => {
        // A new play: nothing is reached or seen yet, and the next question takes its turn.
        seen.current.clear()
        teased.current.clear()
        hoursPlace.current = null
        setFive(null)
        reached.current = { cards: [], count: 0 }
        setOpened(null)
        setLast(memory.load())
        restart()
      }}
      onYear={onYear}
      onForget={onForget}
      onOwn={onOwn}
    />
  )
  // A card gone back to is already finished; the countdown, the last card and a missed guess have nothing to wait for.
  // On the films watched, the running times too, so the hours can come right after (see placeHours). Not once
  // the viewer has been further, when their place is settled, nor when they can't come.
  const awaiting = useRef(false)
  awaiting.current = card?.id === 'total' && stepped >= 0 && hoursPlace.current === null &&
    Boolean(stats?.hoursComing) && stats.totalEntries >= 5 && navigator.onLine !== false
  const atOnce = stepped < 0 || counting || isLast || missed || (reducedMotion && !awaiting.current)
  const arrivedAll = useArrived(root, run, atOnce, awaiting)
  // The tickets hold the story until all have been seen: the viewer's part, so useArrived's limit doesn't end
  // it. Before they say, they are closed, unless gone back to.
  const ticketsNow = tickets.run === run ? tickets : null
  const closed = card?.id === 'tickets' && (ticketsNow ? ticketsNow.closed : stepped >= 0)
  const ready = arrivedAll && !closed
  held.current = !ready
  onTickets.current = card?.id === 'tickets'
  // A button clicked with the mouse keeps the focus, and Enter or Space would press it again in place of
  // opening the tickets. One reached with the keyboard keeps it.
  useEffect(() => {
    if (card?.id !== 'tickets') return
    const focused = document.activeElement
    if (focused?.matches('.story button:not(:focus-visible)')) focused.blur()
  }, [card?.id])
  const onTicketClick = (event) => {
    // Enter or Space on Next while it is off opens the tickets, so the keys can't get stuck there.
    if (event.detail === 0 && event.target.closest('.story-bottom [aria-label^="Next"][aria-disabled]')) return pressTickets()
    if (event.target.closest('.story-top button, .story-bottom button, .progress')) return
    if (event.detail > 0) event.target.closest('.pack, .ticket')?.blur() // the keys stay with the whole slide
    if (!pressTickets() && !phone) onClick(event)
  }
  const Design = card && !missed && (stats || card.id === 'opening') ? DESIGNS[card.id] : null
  const tease = Design && stats ? getTease(card.id, stats) : null
  const draw = (finished) => <Design stats={stats ?? { year }} image={image} actions={actions} finished={finished} onShow={showFive}
    tap={ticketTap} onState={(closed, midway) => setTickets((now) => (now.run > run ? now : { run, closed, midway }))}
    guess={opened?.guess} picked={opened?.picked} onPick={(picked) => setOpened((now) => ({ ...now, picked }))} />

  return (
    <div
      ref={root}
      className="story"
      data-swipe={phone || undefined}
      data-card={card?.id}
      style={timing}
      // A missed tap on a poster must not turn the page, so the guess slide has no click areas.
      onClick={card?.id === 'tickets' ? onTicketClick : phone || card?.id === 'guess' ? undefined : onClick}
      onContextMenu={(event) => {
        if (event.target.tagName !== 'IMG' || !isLast) event.preventDefault() // the summary can be saved this way too
      }}
    >
      <header className="bar story-top">
        <div className="progress" data-settled={stats !== null} role="img" aria-label={counting || !stats ? 'Starting' : `Card ${index + 1} of ${cards.length}`}>
          {cards.map((card, i) => (
            <span key={cardKey(card)} className="segment">
              <span className="fill" data-full={i <= index} data-current={i === index && !isLast} />
            </span>
          ))}
        </div>
        <div className="story-controls">
          {/* The summary has nowhere to close to. Hidden rather than removed, so nothing moves. */}
          <IconButton label="Close" edge="left" onClick={() => close(finish)} style={{ visibility: isLast ? 'hidden' : undefined }} />
          {onOwn && <p className="example-mark">Example</p>}
          <Replay show={arrivedAll && !ticketsNow?.midway && Boolean(Design) && !counting && !isLast && !guessing && !reducedMotion}
            onReplay={() => { teased.current.delete(card.id); replay() }} />
        </div>
      </header>

      <main className="picture" aria-live={card?.id === 'credits' ? 'off' : 'polite'} aria-atomic={!isLast}>
        <AnimatePresence mode={slide ? 'sync' : 'wait'} custom={moves}>
          <motion.section
            key={run} // a new one at every move, so going back quickly never finds the old one still there
            data-run={run}
            className={`card card-${card?.id ?? 'countdown'}`}
            style={timing} // its own copy, so the zoom doesn't jump while fading out
            custom={moves}
            variants={CARD_MOVES}
            initial="from"
            animate="here"
            exit="gone"
            // Its animations wait until it has arrived.
            data-back={stepped < 0 || undefined} // what was seen before is already in place
            data-settling={slide && arrived !== run ? '' : undefined}
            onAnimationComplete={(name) => { if (name === 'here') setArrived(run) }}
          >
            {counting ? <Countdown onDone={begin} /> : Design && (tease
              ? <Reveal id={card.id} line={tease} seen={teased.current} still={reducedMotion} back={stepped < 0}>{draw}</Reveal>
              : draw())}
          </motion.section>
        </AnimatePresence>
      </main>

      {phone ? (
        // Swiping does this too. The first slide says so, and has nothing to go back to.
        <footer className="bar story-bottom swipe-bar" data-last={isLast || undefined}>
          {index > 0 && <IconButton label="Previous slide" onClick={() => press(-1)} />}
          {!isLast && (
            <span className="swipe-next" data-hint={card?.id === 'opening' || undefined}>
              {card?.id === 'opening' && <span className="swipe-words" aria-hidden="true">Swipe up</span>}
              <IconButton label="Next slide" onClick={() => press(1)} aria-disabled={!ready || undefined} />
            </span>
          )}
        </footer>
      ) : !isLast && ( // the last card brings its own buttons
        <footer className="bar story-bottom">
          <IconButton label="Previous" edge="left" className="step-button" onClick={() => go(-1)} disabled={index <= 0} />
          <IconButton label="Next" edge="right" className={card?.id === 'opening' ? 'step-button nudge' : 'step-button'} onClick={() => go(1)} aria-disabled={!ready || undefined} />
        </footer>
      )}
    </div>
  )
}
