import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import letterboxdLogo from '../assets/letterboxd-logo-h.svg?no-inline'
import { parseUpload } from '../data/parseExport.js'
import { isHandheld } from './device.js'
import { LOADING } from './loading.js'
import ExampleLink from '../demo/ExampleLink.jsx'

// Downloads the export for someone signed in to Letterboxd.
// Tested fallback, a plain page with an "Export Data" link: https://letterboxd.com/user/exportdata/
const EXPORT_URL = 'https://letterboxd.com/data/export/'
// Phones and tablets get the settings page instead: the Letterboxd app claims the address above and,
// having no export, leaves people stuck. Its app link file leaves /settings/ to the browser.
const SETTINGS_URL = 'https://letterboxd.com/settings/data/'
const exportLink = (handheld) => ({ href: handheld ? SETTINGS_URL : EXPORT_URL, target: '_blank', rel: 'noopener noreferrer', draggable: false })

// Whether this tab has moved on to "Import", so a reload doesn't send it back. 'site' if it moved on
// by opening the settings page, where there is one more button to tap.
const STEP_KEY = 'letterboxd-wrapped-has-file'
const savedStep = () => {
  try {
    return sessionStorage.getItem(STEP_KEY)
  } catch {
    return null // storage is blocked, so a reload starts over
  }
}
const saveStep = (step) => {
  try {
    if (step) sessionStorage.setItem(STEP_KEY, step)
    else sessionStorage.removeItem(STEP_KEY)
  } catch {
    // storage is blocked
  }
}

const ERRORS = {
  'too-big': 'That file is too big to be a Letterboxd export.',
  'not-a-zip': "That file couldn't be opened as a ZIP. Choose the export you downloaded from Letterboxd.",
  'no-diary': "There's no diary.csv in that ZIP. Export your data from Letterboxd again and choose the new file.",
  'bad-columns': "That CSV isn't a Letterboxd diary. Choose diary.csv from your export.",
  'empty-diary': 'This diary has no dated films. Log a film with a date on Letterboxd, then export again.',
}
const OTHER_ERROR = "That file couldn't be read. Export your data from Letterboxd again and choose the new file."

export default function UploadScreen({ onEntries, onExample, loading }) {
  const input = useRef(null)
  const [status, setStatus] = useState('idle') // idle | dragging | reading
  const [error, setError] = useState(null)
  const [hasFile, setHasFile] = useState(() => savedStep() !== null)
  const [wentToSite, setWentToSite] = useState(() => savedStep() === 'site')
  const [handheld] = useState(isHandheld)
  const importButton = useRef(null)
  const moveFocus = useRef(false)

  const showImport = () => {
    if (hasFile) return
    moveFocus.current = true
    saveStep('yes')
    setHasFile(true)
  }
  const getData = () => {
    showImport()
    if (!handheld) return
    saveStep('site')
    setWentToSite(true)
  }
  // The button that had focus is gone, so focus goes to the one in its place.
  useEffect(() => {
    // A file or a click that comes as the page shows gets here through the first draw, which has no "Import" yet.
    if (!moveFocus.current || !importButton.current || status === 'reading') return
    moveFocus.current = false
    importButton.current.focus()
  }, [hasFile, status])

  const read = async (file) => {
    if (!file) return
    showImport()
    setError(null)
    setStatus('reading')
    try {
      const { entries, reviews } = await parseUpload(file)
      saveStep(null) // "Use a different file" starts at the first step again
      onEntries(entries, reviews)
    } catch (problem) {
      setError(ERRORS[problem.code] ?? OTHER_ERROR)
      setStatus('idle')
    }
  }
  const latestRead = useRef(read)
  useEffect(() => {
    latestRead.current = read
  })

  // The whole window takes the file, so a near miss never makes the browser open it.
  // A layout effect: it listens from the moment the page shows, not a frame or so later.
  useLayoutEffect(() => {
    let depth = 0
    const enter = (event) => {
      event.preventDefault()
      depth += 1
      setStatus((now) => (now === 'reading' ? now : 'dragging'))
    }
    const leave = () => {
      depth -= 1
      if (depth <= 0) setStatus((now) => (now === 'dragging' ? 'idle' : now))
    }
    const over = (event) => event.preventDefault()
    const drop = (event) => {
      event.preventDefault()
      depth = 0
      setStatus((now) => (now === 'dragging' ? 'idle' : now))
      latestRead.current(event.dataTransfer.files[0])
    }
    const events = { dragenter: enter, dragleave: leave, dragover: over, drop }
    for (const [name, handler] of Object.entries(events)) window.addEventListener(name, handler)
    return () => {
      for (const [name, handler] of Object.entries(events)) window.removeEventListener(name, handler)
    }
  }, [])

  const subtitle =
    status === 'dragging'
      ? 'Let go to open your export.'
      : status === 'reading'
        ? 'Reading your diary.'
        : error ?? LOADING[loading]

  return (
    <>
      <div className="bar" />
      <main className="picture lobby" data-dragging={status === 'dragging'}>
        <div className="lobby-body">
          <h1 className="lobby-title">
            <span>
              <img src={letterboxdLogo} alt="Letterboxd" width="500" height="110" draggable={false} />
            </span>{' '}
            <span className="focus-in">Wrapped</span>
          </h1>
          <div className="lobby-side">
            {/* One step at a time: get the file, then import it. */}
            <div className="lobby-actions">
              {/* On computers, a box that says a file can be dropped. The first step keeps its space. */}
              <div className="drop-zone" data-box={hasFile}>
                <div className="import">
                  {hasFile ? (
                    <button ref={importButton} className="button" disabled={status === 'reading'} onClick={() => input.current.click()}>
                      Import
                    </button>
                  ) : (
                    // Waits for the new tab: a link taken off the page during its own click opens nothing.
                    <a className="button" {...exportLink(handheld)} onClick={() => setTimeout(getData)}>
                      Get my Wrapped
                    </a>
                  )}
                </div>
                {/* Holds its space from the start, so "Import" lands where "Get my Wrapped" was. */}
                {handheld && (
                  <p className="site-hint" data-shown={wentToSite}>On Letterboxd, tap “Export your data”.</p>
                )}
                <p className="drop-hint">{status === 'dragging' ? 'Let go to open your export.' : 'or drop your ZIP here'}</p>
              </div>
              {hasFile ? (
                <a className="text-button other-step" {...exportLink(handheld)} onClick={() => setTimeout(getData)}>Get my data again</a>
              ) : (
                <button className="text-button other-step" onClick={showImport}>I already have my data</button>
              )}
            </div>
            <input
              ref={input}
              type="file"
              accept=".zip,.csv,application/zip,text/csv"
              hidden
              onChange={(event) => {
                read(event.target.files[0])
                event.target.value = '' // lets the same file be chosen again
              }}
            />
          </div>
        </div>
        <p className="subtitle" role="status">
          <span>{subtitle}</span>
        </p>
        <ExampleLink onClick={onExample} disabled={status === 'reading'} />
      </main>
      <div className="bar" />
    </>
  )
}
