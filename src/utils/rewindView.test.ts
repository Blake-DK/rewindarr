import { describe, expect, it } from 'vitest'
import {
  getRewindEdition,
  getRewindView,
  getRewindViewHref,
  isOwnRewind,
  isRewindPage,
} from './rewindView'

describe('getRewindView', () => {
  it("plays the viewer's own Rewind until they have seen it", () => {
    expect(getRewindView({ view: undefined, isOwn: true, isSeen: false })).toBe(
      'stories',
    )
    expect(getRewindView({ view: undefined, isOwn: true, isSeen: true })).toBe(
      'page',
    )
  })

  it('shows the view the link asks for', () => {
    expect(getRewindView({ view: 'stories', isOwn: true, isSeen: true })).toBe(
      'stories',
    )
    expect(getRewindView({ view: 'page', isOwn: true, isSeen: false })).toBe(
      'page',
    )
    expect(getRewindView({ view: 'other', isOwn: true, isSeen: true })).toBe(
      'page',
    )
  })

  it("always plays someone else's Rewind or a shared link", () => {
    expect(getRewindView({ view: 'page', isOwn: false, isSeen: true })).toBe(
      'stories',
    )
    expect(getRewindView({ view: undefined, isOwn: false, isSeen: true })).toBe(
      'stories',
    )
  })
})

describe('getRewindEdition', () => {
  it('names an edition by its year', () => {
    expect(
      getRewindEdition({ since: '2024-01-01T00:00:00.000Z', year: 2024 }),
    ).toBe('2024')
  })

  it('names the other periods by their start', () => {
    expect(getRewindEdition({ since: '2024-03-01', year: null })).toBe(
      '2024-03-01',
    )
  })
})

describe('getRewindViewHref', () => {
  it('keeps the edition', () => {
    expect(getRewindViewHref('page', '2024')).toBe(
      '/rewind?view=page&year=2024',
    )
    expect(getRewindViewHref('stories', undefined)).toBe('/rewind?view=stories')
  })
})

describe('isOwnRewind', () => {
  it("is the signed-in viewer's own without anyone named", () => {
    expect(isOwnRewind(new URLSearchParams('view=page'), true)).toBe(true)
    expect(isOwnRewind(new URLSearchParams('userId='), true)).toBe(true)
  })

  it("isn't another user's, a shared link or anyone's when signed out", () => {
    expect(isOwnRewind(new URLSearchParams('userId=5'), true)).toBe(false)
    expect(isOwnRewind(new URLSearchParams('userId=5&key=abc'), true)).toBe(
      false,
    )
    expect(isOwnRewind(new URLSearchParams(''), false)).toBe(false)
  })
})

describe('isRewindPage', () => {
  it("shows the viewer's own Rewind as a page when the address asks", () => {
    expect(isRewindPage(new URLSearchParams('view=page&year=2024'), true)).toBe(
      true,
    )
  })

  it('plays everything else', () => {
    expect(isRewindPage(new URLSearchParams('view=stories'), true)).toBe(false)
    expect(isRewindPage(new URLSearchParams(''), true)).toBe(false)
    expect(isRewindPage(new URLSearchParams('view=page&userId=5'), true)).toBe(
      false,
    )
    expect(isRewindPage(new URLSearchParams('view=page'), false)).toBe(false)
  })
})
