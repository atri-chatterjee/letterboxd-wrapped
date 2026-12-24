import './SummaryActions.css'

/** Everything to do after the movie. `years` are the diary's other years, newest first. */
export default function SummaryActions({ image, years, onSave, onRestart, onYear, onForget }) {
  return (
    // A tap that just misses a button must not turn the page.
    <div className="summary-actions" onPointerDown={(event) => event.stopPropagation()}>
      <div className="actions">
        {image.status !== 'failed' && (
          <button className="button" onClick={onSave} disabled={image.status !== 'ready'}>Save image</button>
        )}
        <button className="text-button" onClick={onRestart}>Play again</button>
      </div>
      <div className="after-movie">
        {years.length > 0 && (
          <div className="other-years" role="group" aria-label="Other years">
            {years.map((year) => (
              <button key={year} className="text-button" aria-label={`Play ${year}`} onClick={() => onYear(year)}>{year}</button>
            ))}
          </div>
        )}
        <button className="text-button other-file" onClick={onForget}>Use a different file</button>
      </div>
    </div>
  )
}
