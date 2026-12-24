import './IconButton.css'

// Every icon is drawn in the same 14 by 16 box with 3.5-wide lines, and touches the edge it sits on.
const ICONS = {
  Close: <path d="M1.24 2.24L12.76 13.76M12.76 2.24L1.24 13.76" />,
  Previous: <path d="M9.24 1.24L2.47 8L9.24 14.76" />,
  Next: <path d="M4.76 1.24L11.53 8L4.76 14.76" />,
  Pause: <path d="M1.75 0V16M12.25 0V16" />,
  Play: <path d="M0 0L14 8L0 16Z" fill="currentColor" stroke="none" />,
}

/** A story control shown as an icon. `edge` is the side of the screen it lines up with. */
export default function IconButton({ label, edge, className = '', ...props }) {
  return (
    <button className={`icon-button ${className}`} data-edge={edge} aria-label={label} {...props}>
      <svg viewBox="0 0 14 16" fill="none" stroke="currentColor" strokeWidth="3.5" aria-hidden="true">
        {ICONS[label]}
      </svg>
    </button>
  )
}
