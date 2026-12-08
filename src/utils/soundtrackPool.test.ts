import { describe, expect, it } from 'vitest'
import {
  getLastWatched,
  getTopMovieTmdbIds,
  seededShuffle,
} from './soundtrackPool'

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

  it("tops up from the viewer's earlier films, most watched first", () => {
    const play = (tmdbId: number, durationMs: number) => ({
      mediaType: 'movie' as const,
      tmdbId,
      durationMs,
    })

    expect(
      getTopMovieTmdbIds([play(1, 10), play(2, 20)], 4, [
        play(1, 10),
        play(2, 20),
        play(3, 5),
        play(4, 50),
        play(5, 1),
      ]),
    ).toEqual([2, 1, 4, 3])
  })
})

describe('seededShuffle', () => {
  const list = Array.from({ length: 20 }, (_, i) => i)

  it('gives the same order for the same seed', () => {
    expect(seededShuffle(list, 'user:2025')).toEqual(
      seededShuffle(list, 'user:2025'),
    )
  })

  it('gives another order for another seed', () => {
    expect(seededShuffle(list, 'user:2025')).not.toEqual(
      seededShuffle(list, 'other:2025'),
    )
    expect(seededShuffle(list, 'user:2025')).not.toEqual(
      seededShuffle(list, 'user:2026'),
    )
  })

  it('keeps every item once and leaves the list as it was', () => {
    const before = [...list]
    const shuffled = seededShuffle(list, 'user:2025')

    expect(shuffled).not.toEqual(list)
    expect([...shuffled].sort((a, b) => a - b)).toEqual(list)
    expect(list).toEqual(before)
  })

  it('handles empty and single lists', () => {
    expect(seededShuffle([], 'seed')).toEqual([])
    expect(seededShuffle(['a'], 'seed')).toEqual(['a'])
  })
})

describe('getLastWatched', () => {
  it('keeps the latest play of each film', () => {
    const film = (tmdbId: number | null, startedAt: number) => ({
      mediaType: 'movie' as const,
      tmdbId,
      title: `Film ${tmdbId}`,
      startedAt,
    })

    expect(
      getLastWatched([
        film(1, 100),
        film(1, 300),
        film(1, 200),
        film(null, 400),
        { ...film(2, 500), mediaType: 'episode' as const },
      ]),
    ).toEqual(new Map([[1, { title: 'Film 1', watchedAt: 300 }]]))
  })
})
