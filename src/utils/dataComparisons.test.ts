import { describe, expect, it } from 'vitest'
import { getDataComparison } from './dataComparisons'

const GB = 1e9
const TB = 1e12

describe('getDataComparison', () => {
  it('counts phones for the largest sizes', () => {
    expect(getDataComparison(48.6 * TB)).toEqual({ key: 'phone', count: 380 })
    expect(getDataComparison(2 * TB)).toEqual({ key: 'phone', count: 16 })
  })

  it('moves to smaller things when there would be fewer than ten', () => {
    expect(getDataComparison(0.9 * TB)).toEqual({ key: 'bluray', count: 36 })
    expect(getDataComparison(200 * GB)).toEqual({ key: 'dvd', count: 43 })
    expect(getDataComparison(30 * GB)).toEqual({ key: 'cd', count: 43 })
  })

  it('counts CDs for small sizes', () => {
    expect(getDataComparison(5 * GB)).toEqual({ key: 'cd', count: 7 })
    expect(getDataComparison(0.7 * GB)).toEqual({ key: 'cd', count: 1 })
  })

  it('rounds large counts to two figures', () => {
    expect(getDataComparison(1.2 * 1000 * TB)).toEqual({
      key: 'phone',
      count: 9400,
    })
  })

  it('is null without a size worth comparing', () => {
    expect(getDataComparison(0.3 * GB)).toBeNull()
    expect(getDataComparison(0)).toBeNull()
    expect(getDataComparison(-1)).toBeNull()
    expect(getDataComparison(NaN)).toBeNull()
  })
})
