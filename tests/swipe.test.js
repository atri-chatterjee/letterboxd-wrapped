import { describe, expect, it } from 'vitest'
import { swipeStep } from '../src/story/useSwipe.js'

describe('swipeStep', () => {
  it('goes on for a swipe up and back for a swipe down', () => {
    expect([swipeStep(-200, 600, 664), swipeStep(200, 600, 664)]).toEqual([1, -1])
  })
  it('stays for a short slow one, and counts a short quick one', () => {
    expect(swipeStep(-80, 800, 664)).toBe(0)
    expect(swipeStep(-80, 100, 664)).toBe(1)
    expect(swipeStep(-30, 20, 664)).toBe(0)
  })
  it('moves one slide however fast it is', () => {
    expect(swipeStep(-600, 30, 664)).toBe(1)
  })
})
