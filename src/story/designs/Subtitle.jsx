/** The line at the bottom of a card. It cuts in `at` seconds after the card appears. */
export default function Subtitle({ at = 1.1, children }) {
  return <p className="subtitle cut-in" style={{ '--at': `${at}s` }}><span>{children}</span></p>
}
