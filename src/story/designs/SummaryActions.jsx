import ExampleEnd from '../../demo/ExampleEnd.jsx'
import './SummaryActions.css'

/**
 * The phone's or computer's own list, so any number of years fits. Some computers change a closed list's
 * value on each arrow press, so a year reached by keys only starts on Enter.
 */
function YearSelect({ years, onYear }) {
  const onKeyDown = ({ key, currentTarget: select }) => {
    if (key !== 'Enter') select.dataset.browsing = 'true'
    else if (select.value) onYear(Number(select.value))
  }
  return (
    <select
      className="year-select"
      aria-label="Select a different year"
      defaultValue=""
      onKeyDown={onKeyDown}
      onPointerDown={({ currentTarget }) => delete currentTarget.dataset.browsing}
      onChange={({ currentTarget }) => { if (!currentTarget.dataset.browsing) onYear(Number(currentTarget.value)) }}
    >
      <option value="" disabled>Select a different year</option>
      {years.map((year) => <option key={year} value={year}>{year}</option>)}
    </select>
  )
}

/** Everything to do after the movie. `years` are the diary's other years, newest first. `onOwn` is given after the example. */
export default function SummaryActions({ image, years, onSave, onRestart, onYear, onForget, onOwn }) {
  if (onOwn) return <ExampleEnd onOwn={onOwn} onRestart={onRestart} />
  return (
    // A tap that just misses a button must not turn the page.
    <div className="summary-actions" onPointerDown={(event) => event.stopPropagation()}>
      <div className="actions">
        {image.status !== 'failed' && (
          <button className="button" onClick={onSave} disabled={image.status !== 'ready'}>Share</button>
        )}
        <button className="text-button" onClick={onRestart}>Play again</button>
      </div>
      <div className="after-movie">
        {years.length > 0 && <YearSelect years={years} onYear={onYear} />}
        <button className="text-button other-file" onClick={onForget}>Use a different file</button>
      </div>
    </div>
  )
}
