/** What follows the example, on its last page: there is nothing of the viewer's to share, pick or replace. */
export default function ExampleEnd({ onOwn, onRestart }) {
  return (
    // A tap that just misses a button must not turn the page.
    <div className="summary-actions" onPointerDown={(event) => event.stopPropagation()}>
      <div className="actions">
        <button className="button" onClick={onOwn}>Make yours</button>
        <button className="text-button" onClick={onRestart}>Play again</button>
      </div>
    </div>
  )
}
