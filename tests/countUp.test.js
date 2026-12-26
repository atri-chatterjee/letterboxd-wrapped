import { describe, expect, it } from 'vitest'
import { countAt } from '../src/story/designs/CountUp.jsx'
import { PACE } from '../src/story/pace.js'

describe('the film count', () => {
  const at = (ms) => countAt(ms / PACE, 137)

  it('waits, counts up evenly and stops at the total', () => {
    expect([0, 640, 785, 1075, 1220, 5000].map(at)).toEqual([0, 0, 34, 103, 137, 137])
  })
})
