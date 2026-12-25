/**
 * The line at the bottom of a card: the small text, third to arrive (see styles.css). A slide with its
 * own order says when instead, and the line cuts in `at` seconds after the card appears.
 */
export default function Subtitle({ at, children }) {
  return (
    <p className={`subtitle ${at === undefined ? 'arrive-small' : 'cut-in'}`} style={at === undefined ? undefined : { '--at': `${at}s` }}>
      <span>{children}</span>
    </p>
  )
}
