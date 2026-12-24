import { describe, expect, it } from 'vitest'
import { countAt } from '../src/story/designs/CountUp.jsx'
import { PACE } from '../src/story/pace.js'

describe('the film count', () => {
  const at = (ms) => countAt(ms / PACE, 137)

  it('waits, counts up evenly and stops at the total', () => {
    expect([0, 300, 700, 1100, 1900, 5000].map(at)).toEqual([0, 0, 34, 69, 137, 137])
  })
})
