import './IconButton.css'

// Every icon is drawn in the same 14 by 16 box with 3.5-wide lines, and touches the edge it sits on.
const ICONS = {
  Close: <path d="M1.24 2.24L12.76 13.76M12.76 2.24L1.24 13.76" />,
  // A circle with an arrowhead at the top, going back round.
  'Replay this slide': <><path d="M7 3.6A5 5 0 1 1 2 8.6" /><path d="M2.6 3.6L7.6 0V7.2Z" fill="currentColor" stroke="none" /></>,
  Previous: <path d="M9.24 1.24L2.47 8L9.24 14.76" />,
  Next: <path d="M4.76 1.24L11.53 8L4.76 14.76" />,
  // On phones the story runs down the screen, like a page: these point the way it scrolls.
  'Next slide': <path d="M0.9 4.8L7 10.9L13.1 4.8" />,
  'Previous slide': <path d="M0.9 11.2L7 5.1L13.1 11.2" />,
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
