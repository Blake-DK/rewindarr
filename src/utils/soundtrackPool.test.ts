import { describe, expect, it } from 'vitest'
import { getTopMovieTmdbIds } from './soundtrackPool'

describe('getTopMovieTmdbIds', () => {
  it('ranks films by the time spent on them, across their plays', () => {
    expect(
      getTopMovieTmdbIds([
        { mediaType: 'movie', tmdbId: 1, durationMs: 100 },
        { mediaType: 'movie', tmdbId: 2, durationMs: 150 },
        { mediaType: 'movie', tmdbId: 1, durationMs: 100 },
        { mediaType: 'episode', tmdbId: 3, durationMs: 900 },
        { mediaType: 'movie', tmdbId: null, durationMs: 900 },
      ]),
    ).toEqual([1, 2])
  })

  it('keeps to the count', () => {
    const plays = [1, 2, 3].map((tmdbId) => ({
      mediaType: 'movie' as const,
      tmdbId,
      durationMs: tmdbId,
    }))

    expect(getTopMovieTmdbIds(plays, 2)).toEqual([3, 2])
  })
})
