import { ItemRow, Library } from '@/types/statsSource'
import { describe, expect, it } from 'vitest'
import {
  getMusicLibraries,
  getMusicLibraryCounts,
  isMusicDiscoverShown,
  mergeTopArtists,
  pickDiscoverArtists,
} from './musicDiscover'

function library(
  id: string,
  type: Library['section_type'],
  counts: Partial<Pick<Library, 'count' | 'parent_count' | 'child_count'>> = {},
): Library {
  return {
    section_id: id,
    section_name: id,
    section_type: type,
    count: '0',
    parent_count: '0',
    child_count: '0',
    is_active: 1,
    ...counts,
  }
}

function artist(title: string, plays: number, duration = 0): ItemRow {
  return { title, total_plays: plays, total_duration: duration } as ItemRow
}

const movies = library('1', 'movie', { count: '40' })
const music = library('2', 'artist', {
  count: '10',
  parent_count: '25',
  child_count: '300',
})

describe('getMusicLibraries', () => {
  it('keeps only the music libraries', () => {
    expect(getMusicLibraries([movies, music])).toEqual([music])
  })
})

describe('isMusicDiscoverShown', () => {
  it('shows for a viewer with a music library and no music plays', () => {
    expect(isMusicDiscoverShown([movies, music], [])).toBe(true)
  })

  it('stays hidden for a viewer who played music', () => {
    expect(isMusicDiscoverShown([music], [artist('Albert King', 1)])).toBe(
      false,
    )
  })

  it('stays hidden without a music library', () => {
    expect(isMusicDiscoverShown([movies], [])).toBe(false)
  })
})

describe('getMusicLibraryCounts', () => {
  it("adds up Tautulli's artists, albums and tracks", () => {
    const other = library('3', 'artist', {
      count: '5',
      parent_count: '5',
      child_count: '50',
    })

    expect(getMusicLibraryCounts([movies, music, other])).toEqual({
      artists: 15,
      albums: 30,
      tracks: 350,
    })
  })

  it('gives only the tracks without albums, as from Tracearr', () => {
    const tracearr = library('artist', 'artist', {
      count: '120',
      child_count: '900',
    })

    expect(getMusicLibraryCounts([tracearr])).toEqual({
      artists: null,
      albums: null,
      tracks: 900,
    })
  })
})

describe('mergeTopArtists', () => {
  it('ranks every library by plays, then listening time', () => {
    const merged = mergeTopArtists(
      [
        [artist('B', 5), artist('C', 2, 100)],
        [artist('A', 9), artist('D', 2, 500)],
      ],
      3,
    )

    expect(merged.map(({ title }) => title)).toEqual(['A', 'B', 'D'])
  })

  it('lists an artist in two libraries once', () => {
    const merged = mergeTopArtists([[artist('A', 3)], [artist('A', 1)]])

    expect(merged).toEqual([artist('A', 3)])
  })
})

describe('pickDiscoverArtists', () => {
  it("picks the period's artists first", () => {
    expect(pickDiscoverArtists([artist('A', 1)], [artist('B', 9)])).toEqual({
      artists: [artist('A', 1)],
      isAllTime: false,
    })
  })

  it('falls back to all time when nobody listened in the period', () => {
    expect(pickDiscoverArtists([], [artist('B', 9)])).toEqual({
      artists: [artist('B', 9)],
      isAllTime: true,
    })
  })

  it('has no artists when nobody ever listened', () => {
    expect(pickDiscoverArtists([], [])).toEqual({
      artists: [],
      isAllTime: false,
    })
  })
})
