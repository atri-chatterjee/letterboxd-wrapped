import { useEffect, useRef, useState } from 'react'
import letterboxdLogo from '../assets/letterboxd-logo-h.svg?no-inline'
import { parseUpload } from '../data/parseExport.js'
import ExportHelp from './ExportHelp.jsx'

const ERRORS = {
  'not-a-zip': "That file couldn't be opened as a ZIP. Choose the export you downloaded from Letterboxd.",
  'no-diary': "There's no diary.csv in that ZIP. Export your data from Letterboxd again and choose the new file.",
  'bad-columns': "That CSV isn't a Letterboxd diary. Choose diary.csv from your export.",
  'empty-diary': 'This diary has no dated films. Log a film with a date on Letterboxd, then export again.',
}
const OTHER_ERROR = "That file couldn't be read. Export your data from Letterboxd again and choose the new file."

export default function UploadScreen({ onEntries }) {
  const input = useRef(null)
  const [status, setStatus] = useState('idle') // idle | dragging | reading
  const [error, setError] = useState(null)

  const read = async (file) => {
    if (!file) return
    setError(null)
    setStatus('reading')
    try {
      const { entries } = await parseUpload(file)
      onEntries(entries)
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
  useEffect(() => {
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
        : error

  return (
    <>
      <div className="bar" />
      <main className="picture lobby" data-dragging={status === 'dragging'}>
        <div className="lobby-body">
          <h1 className="lobby-title">
            <a href="https://letterboxd.com" target="_blank" rel="noreferrer" draggable={false}>
              <img src={letterboxdLogo} alt="Letterboxd" width="500" height="110" draggable={false} />
            </a>{' '}
            <span className="focus-in">Wrapped</span>
          </h1>
          <div className="lobby-side">
            <div className="actions">
              <div className="import">
                <button className="button" disabled={status === 'reading'} onClick={() => input.current.click()}>
                  Import
                </button>
                <ExportHelp />
              </div>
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
      </main>
      <div className="bar" />
    </>
  )
}
