import { useEffect, useRef, useState } from 'react'

const HELP_URL = 'https://support.letterboxd.com/hc/en-us/articles/15179196880911-Can-I-get-a-copy-of-my-account-data'

// Opens on hover, focus or tap, and stays open while the pointer or focus is on the link.
export default function ExportHelp() {
  const [open, setOpen] = useState(false)
  const closing = useRef(null)
  useEffect(() => () => clearTimeout(closing.current), [])

  return (
    <span
      onMouseEnter={() => {
        clearTimeout(closing.current)
        setOpen(true)
      }}
      onMouseLeave={() => {
        // The path to the link can cross the import button, so wait before closing.
        closing.current = setTimeout(() => setOpen(false), 300)
      }}
      onFocus={() => setOpen(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false)
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape') setOpen(false)
      }}
    >
      <button
        type="button"
        className="help-button"
        aria-label="How to export your data"
        aria-expanded={open}
        onClick={() => setOpen(true)}
      >
        <span aria-hidden="true">i</span>
      </button>
      {open && (
        <span className="help-tip">
          <span>
            Need your data first?{' '}
            <a href={HELP_URL} target="_blank" rel="noreferrer">
              See Letterboxd’s export instructions
            </a>
          </span>
        </span>
      )}
    </span>
  )
}
