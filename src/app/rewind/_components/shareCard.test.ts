import { UserRewind } from '@/types/rewind'
import { ItemRow } from '@/types/statsSource'
import { describe, expect, it } from 'vitest'
import {
  getCardHeroes,
  getCardLists,
  getCardStats,
  getLargeTmdbImage,
} from './shareCard'

function row(title: string, overrides: Partial<ItemRow> = {}): ItemRow {
  return { title, thumb: '', ...overrides } as ItemRow
}

function library(top: ItemRow[], duration: number | null) {
  return { top, duration_value: duration }
}

function rewind(overrides: Record<string, unknown> = {}): UserRewind {
  return {
    shows: library([], null),
    movies: library([], null),
    audio: library([], null),
    genres: { shows: [], movies: [], match: null },
    duration: { user: '12 days 5 hrs', average: null, topPercent: null },
    social: { dataStreamed: null },
    personality: null,
    ...overrides,
  } as unknown as UserRewind
}

describe('getCardLists', () => {
  it('puts the kind with the most time first, five titles each', () => {
    const shows = ['A', 'B', 'C', 'D', 'E', 'F'].map((title) => row(title))
    const lists = getCardLists(
      rewind({
        shows: library(shows, 100),
        movies: library([row('Dune')], 500),
      }),
    )

    expect(lists.map(({ type }) => type)).toEqual(['movies', 'shows'])
    expect(lists[1].items.map(({ title }) => title)).toEqual([
      'A',
      'B',
      'C',
      'D',
      'E',
    ])
  })

  it('keeps two lists when there is music too', () => {
    const lists = getCardLists(
      rewind({
        shows: library([row('Dark')], 300),
        movies: library([row('Dune')], 100),
        audio: library([row('Radiohead')], 200),
      }),
    )

    expect(lists.map(({ type }) => type)).toEqual(['shows', 'artists'])
  })

  it('leaves out a kind without any', () => {
    expect(
      getCardLists(rewind({ movies: library([row('Dune')], null) })).map(
        ({ type }) => type,
      ),
    ).toEqual(['movies'])
    expect(getCardLists(rewind())).toEqual([])
  })

  it('keeps shows before movies on a tie', () => {
    const lists = getCardLists(
      rewind({
        shows: library([row('Dark')], null),
        movies: library([row('Dune')], null),
      }),
    )

    expect(lists.map(({ type }) => type)).toEqual(['shows', 'movies'])
  })
})

describe('getLargeTmdbImage', () => {
  it("asks TMDB for a larger size, and leaves others' alone", () => {
    expect(getLargeTmdbImage('https://image.tmdb.org/t/p/w300/a.jpg')).toBe(
      'https://image.tmdb.org/t/p/w1280/a.jpg',
    )
    expect(getLargeTmdbImage('/library/metadata/1/thumb/2')).toBe(
      '/library/metadata/1/thumb/2',
    )
  })
})

describe('getCardHeroes', () => {
  it('tries the backdrop, then the posters', () => {
    expect(
      getCardHeroes(
        row('Dune', {
          tmdb_backdrop: 'https://image.tmdb.org/t/p/w300/b.jpg',
          thumb: '/library/metadata/1/thumb/2',
          fallback_poster: 'https://image.tmdb.org/t/p/w300/p.jpg',
        }),
      ),
    ).toEqual([
      { src: 'https://image.tmdb.org/t/p/w1280/b.jpg', isBackdrop: true },
      { src: '/library/metadata/1/thumb/2', isBackdrop: false },
      { src: 'https://image.tmdb.org/t/p/w300/p.jpg', isBackdrop: false },
    ])
  })

  it('blurs a poster without a backdrop, once', () => {
    expect(
      getCardHeroes(
        row('Dune', {
          thumb: 'https://image.tmdb.org/t/p/w300/p.jpg',
          fallback_poster: 'https://image.tmdb.org/t/p/w300/p.jpg',
        }),
      ),
    ).toEqual([
      { src: 'https://image.tmdb.org/t/p/w300/p.jpg', isBackdrop: false },
    ])
  })

  it('is empty without a title or its art', () => {
    expect(getCardHeroes(undefined)).toEqual([])
    expect(getCardHeroes(row('Dune'))).toEqual([])
  })
})

describe('getCardStats', () => {
  it('shows the total time, genre, data and personality', () => {
    expect(
      getCardStats(
        rewind({
          genres: {
            shows: [{ name: 'Drama' }],
            movies: [{ name: 'Sci-Fi' }],
            match: null,
          },
          social: { dataStreamed: { user: 7.2e9, server: null } },
          personality: { type: 'nightOwl' },
        }),
      ),
    ).toEqual([
      { type: 'total', duration: '12 days 5 hrs' },
      { type: 'genre', name: 'Drama' },
      { type: 'data', bytes: 7.2e9 },
      { type: 'personality', personality: 'nightOwl' },
    ])
  })

  it('leaves out what the viewer does not have', () => {
    expect(
      getCardStats(
        rewind({ social: { dataStreamed: { user: 0, server: null } } }),
      ),
    ).toEqual([{ type: 'total', duration: '12 days 5 hrs' }])
  })
})
