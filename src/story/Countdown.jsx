import { useState } from 'react'

const START = 3

/** Film-leader countdown. Each number is one turn of the sweep, which is also the timer. */
export default function Countdown({ onDone }) {
  const [count, setCount] = useState(START)
  return (
    <div
      className="countdown"
      style={{ '--turns': START }}
      aria-hidden="true"
      onAnimationIteration={() => setCount((now) => now - 1)}
      onAnimationEnd={onDone}
    >
      <span>{count}</span>
    </div>
  )
}
