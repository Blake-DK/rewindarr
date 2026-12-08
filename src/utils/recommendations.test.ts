import { Play } from '@/types/playHistory'
import { ItemRow } from '@/types/statsSource'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import fetchSeerr from './fetchSeerr'
import { EMPTY_ROW } from './playStats'
import getRecommendations from './recommendations'

vi.mock('./fetchSeerr', () => ({ default: vi.fn() }))

function top(tmdbId: number): ItemRow {
  return { ...EMPTY_ROW, title: `Top ${tmdbId}`, tmdb_id: tmdbId }
}

function title(id: number, ratingKey: string | null, status = 5) {
  return {
    id,
    name: `Title ${id}`,
    firstAirDate: '2019-05-01',
    posterPath: `/poster-${id}.jpg`,
    mediaInfo: { status, ratingKey },
  }
}

function play(ratingKey: string, grandparentRatingKey: string | null) {
  return { ratingKey, grandparentRatingKey } as Play
}

beforeEach(() => {
  vi.mocked(fetchSeerr).mockReset()
})

describe('getRecommendations', () => {
  it('keeps titles on the server the viewer never played, the most shared first', async () => {
    vi.mocked(fetchSeerr).mockImplementation(async (endpoint) => {
      switch (endpoint) {
        case 'tv/1/recommendations':
          return {
            results: [
              title(10, '100'),
              // Not on the server
              title(11, null, 1),
              // Watched, from one of its episodes
              title(12, '120'),
              title(13, '130'),
            ],
          }
        case 'tv/2/recommendations':
          // Another favourite
          return { results: [title(13, '130'), title(1, '1')] }
        default:
          return { results: [] }
      }
    })

    const result = await getRecommendations(
      { shows: [top(1), top(2)], movies: [] },
      [play('121', '120')],
    )

    expect(result?.shows.map((item) => item.rating_key)).toEqual([130, 100])
    expect(result?.shows[0]).toMatchObject({
      title: 'Title 13',
      year: 2019,
      thumb: 'https://image.tmdb.org/t/p/w300/poster-13.jpg',
      tmdb_id: 13,
    })
    expect(result?.movies).toEqual([])
  })

  it('has nothing to show without any', async () => {
    vi.mocked(fetchSeerr).mockResolvedValue(null)

    await expect(
      getRecommendations({ shows: [top(1)], movies: [top(2)] }, []),
    ).resolves.toBeNull()
  })
})
