import { describe, expect, it } from 'vitest'
import { getCountdownStart, isTopLeftForCountdown } from './countdown'

describe('getCountdownStart', () => {
  it('shows the last place first', () => {
    expect(getCountdownStart(5, 0)).toBe(4)
  })

  it('shows one place more each step, up to the first', () => {
    expect(getCountdownStart(5, 1)).toBe(3)
    expect(getCountdownStart(5, 4)).toBe(0)
  })

  it('stops at the first place', () => {
    expect(getCountdownStart(5, 9)).toBe(0)
  })

  it('shows a single place right away', () => {
    expect(getCountdownStart(1, 0)).toBe(0)
  })
})

describe('isTopLeftForCountdown', () => {
  it('leaves the top title to a countdown that will play', () => {
    expect(isTopLeftForCountdown(5, [], 'shows_top')).toBe(true)
  })

  it('keeps the top title when the countdown is hidden', () => {
    expect(isTopLeftForCountdown(5, ['shows_top'], 'shows_top')).toBe(false)
  })

  it('keeps the top title when there is no list to count down', () => {
    expect(isTopLeftForCountdown(1, [], 'shows_top')).toBe(false)
  })
})
