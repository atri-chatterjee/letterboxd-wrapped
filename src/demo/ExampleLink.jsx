import './example.css'

/** The way into the example: a red ticket at the foot of the import page. */
export default function ExampleLink({ onClick, disabled }) {
  return (
    <button className="example-ticket" onClick={onClick} disabled={disabled}>
      {/* The notches are cut from the paper, not the button, so the focus ring stays whole. */}
      <span>See an example</span>
    </button>
  )
}
