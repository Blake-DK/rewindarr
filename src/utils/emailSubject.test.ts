import { describe, expect, it } from 'vitest'
import { fillSubject } from './emailSubject'

describe('fillSubject', () => {
  it('fills in the year, server and name', () => {
    expect(
      fillSubject('{name}, your {year} on {server}', {
        year: 2026,
        server: 'Blake+',
        name: 'Rowan',
      }),
    ).toBe('Rowan, your 2026 on Blake+')
  })

  it('leaves out the year and its space without one', () => {
    expect(
      fillSubject('Your {year} year in review', {
        year: null,
        server: 'Blake+',
        name: 'Rowan',
      }),
    ).toBe('Your year in review')
  })

  it('keeps a subject without placeholders as it is', () => {
    expect(
      fillSubject('Plex Year in Review', {
        year: 2026,
        server: 'Blake+',
        name: 'Rowan',
      }),
    ).toBe('Plex Year in Review')
  })
})
