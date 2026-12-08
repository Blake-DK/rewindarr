import { ItemRow, Library } from '@/types/statsSource'
import { uniqBy } from 'lodash'

// How many artists the music discovery story suggests
export const DISCOVER_ARTIST_COUNT = 5

// What the music libraries hold. Tautulli counts artists, albums and tracks;
// Tracearr only tracks, so artists and albums are null without albums.
export type MusicLibraryCounts = {
  artists: number | null
  albums: number | null
  tracks: number
}

export function getMusicLibraries(libraries: Library[]): Library[] {
  return libraries.filter((library) => library.section_type === 'artist')
}

// For a viewer with a music library who played none of it
export function isMusicDiscoverShown(
  libraries: Library[],
  userArtists: ItemRow[],
): boolean {
  return getMusicLibraries(libraries).length > 0 && userArtists.length === 0
}

const toCount = (value: string) => parseInt(value) || 0

export function getMusicLibraryCounts(
  libraries: Library[],
): MusicLibraryCounts {
  const music = getMusicLibraries(libraries)
  const sum = (key: 'count' | 'parent_count' | 'child_count') =>
    music.reduce((total, library) => total + toCount(library[key]), 0)
  const albums = sum('parent_count')

  return {
    artists: albums ? sum('count') : null,
    albums: albums || null,
    tracks: sum('child_count'),
  }
}

// What the music discovery story shows
export type MusicDiscover = {
  counts: MusicLibraryCounts
  // The server's most played artists, of all time when nobody listened in
  // the period. Empty when nobody ever did.
  artists: ItemRow[]
  isAllTime: boolean
}

// The most played artists of each music library, as one ranking
export function mergeTopArtists(
  lists: ItemRow[][],
  count = DISCOVER_ARTIST_COUNT,
): ItemRow[] {
  const ranked = lists
    .flat()
    .sort(
      (a, b) =>
        b.total_plays - a.total_plays || b.total_duration - a.total_duration,
    )

  return uniqBy(ranked, 'title').slice(0, count)
}

// The server's most played artists in the period, of all time when nobody
// listened in it
export function pickDiscoverArtists(
  periodTop: ItemRow[],
  allTimeTop: ItemRow[],
): { artists: ItemRow[]; isAllTime: boolean } {
  return periodTop.length
    ? { artists: periodTop, isAllTime: false }
    : { artists: allTimeTop, isAllTime: allTimeTop.length > 0 }
}
