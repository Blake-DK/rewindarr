import { Play } from '@/types/playHistory'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { FoundTitle } from './playTitles'

vi.mock('fs/promises', () => ({
  default: {
    readFile: vi.fn(async () => {
      throw Object.assign(new Error('missing'), { code: 'ENOENT' })
    }),
  },
}))
vi.mock('./files', () => ({
  getErrorCode: (error: { code?: string }) => error.code,
  replaceFile: vi.fn(async () => undefined),
}))
vi.mock('./getSettings', () => ({
  default: () => ({
    connection: {
      mediaServerType: 'plex',
      plexUrl: 'http://plex:32400',
      plexToken: 'token',
    },
  }),
}))
vi.mock('./plexAudio', () => ({ fetchPlex: vi.fn() }))
vi.mock('./fetchTmdb', () => ({ default: vi.fn() }))

const KEY = 'tracearr|http://tracearr:3000|server'
const DAY = 24 * 60 * 60 * 1000
const now = Date.parse('2026-12-08T12:00:00.000Z')
const FILE_NAME = 'Coyote.VS.Acme.2026.2160p.iT.WEB-DL.DV.HDR10+[Ben The Men]'

function play(id: string, startedAt: string, overrides: Partial<Play> = {}) {
  return {
    id,
    startedAt: new Date(startedAt).getTime(),
    mediaType: 'movie',
    durationMs: 60 * 1000,
    percentComplete: null,
    title: id,
    showTitle: null,
    artistName: null,
    year: null,
    thumb: '',
    ratingKey: null,
    grandparentRatingKey: null,
    mediaId: null,
    showMediaId: null,
    imdbId: null,
    tmdbId: null,
    identityId: 'alice',
    avatar: '',
    seasonNumber: null,
    episodeNumber: null,
    transcodeDecision: null,
    lengthMs: null,
    ...overrides,
  } satisfies Play
}

function found(title: string | null, checkedAt = now): FoundTitle {
  return { title, year: 2026, checkedAt }
}

async function load() {
  return {
    ...(await import('./playTitles')),
    fetchPlex: vi.mocked((await import('./plexAudio')).fetchPlex),
    fetchTmdb: vi.mocked((await import('./fetchTmdb')).default),
    replaceFile: vi.mocked((await import('./files')).replaceFile),
  }
}

beforeEach(() => {
  delete (globalThis as { rewindarrPlayTitles?: unknown }).rewindarrPlayTitles
  vi.resetModules()
  vi.clearAllMocks()
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] })
  vi.setSystemTime(now)
})

afterEach(() => {
  vi.useRealTimers()
})

describe('looksLikeFileName', () => {
  it.each([
    FILE_NAME,
    'Hot.Fuzz.2007.REMASTERED.PROPER.1080p.BluRay.x265-RARBG',
    'How.to.Train.Your.Dragon.2.2014.PROPER.1080p.BluRay.H264.AAC-RARBG',
    'Project Hail Mary (2026) - WEBDL-1080p',
    'Dune.Part.Two.2024',
    'The_Matrix_1999',
    'Some.Movie.Name-GROUP',
    'Arrival [2016] [HDR]',
    'Severance S02E05',
    'the.show.s01e01',
    'Show 1x01 720p',
    'Movie.Title.HEVC',
    'Movie Title REMUX',
    'Movie.Title.WEBRip',
  ])('is true for %s', async (title) => {
    const { looksLikeFileName } = await load()

    expect(looksLikeFileName(title)).toBe(true)
  })

  it.each([
    'Coyote vs. Acme',
    'Mr. & Mrs. Smith',
    'Dr. Strangelove',
    '2001: A Space Odyssey',
    'Blade Runner 2049',
    'Se7en',
    '1917',
    '2012',
    '11.22.63',
    'S.W.A.T.',
    'M.D.-CEASED',
    'L.A. Confidential',
    'R.I.P.D. 2: Rise of the Damned',
    'Doctor Who (2005)',
    'Spider-Man: Across the Spider-Verse',
    'M3GAN 2.0',
    'Jackass 3.5',
    'Kill Bill: Vol. 2',
    'Your Name.',
    'Solo Leveling -ReAwakening-',
    "I'm a Celebrity...Get Me Out of Here!",
    'WALL·E',
    '',
    null,
  ])('is false for %s', async (title) => {
    const { looksLikeFileName } = await load()

    expect(looksLikeFileName(title)).toBe(false)
  })
})

describe('withCurrentTitles', () => {
  it("gives a movie's plays its newest title and year", async () => {
    const { withCurrentTitles } = await load()
    const plays = withCurrentTitles([
      play('new', '2026-02-01', {
        title: 'Coyote vs. Acme',
        year: 2026,
        mediaId: 'm1',
      }),
      play('old', '2026-01-01', { title: FILE_NAME, mediaId: 'm1' }),
      play('other', '2026-01-15', { title: 'Dune', mediaId: 'm2' }),
    ])

    expect(plays.map(({ title, year }) => [title, year])).toEqual([
      ['Coyote vs. Acme', 2026],
      ['Coyote vs. Acme', 2026],
      ['Dune', null],
    ])
  })

  it("gives an episode its show's newest title and keeps its own", async () => {
    const { withCurrentTitles } = await load()
    const [old] = withCurrentTitles([
      play('Pilot', '2026-01-01', {
        mediaType: 'episode',
        showTitle: 'show.s01e01.1080p',
        showMediaId: 's1',
      }),
      play('Second', '2026-02-01', {
        mediaType: 'episode',
        showTitle: 'The Show',
        showMediaId: 's1',
      }),
    ])

    expect([old.title, old.showTitle]).toEqual(['Pilot', 'The Show'])
  })

  it('goes by the rating key without a media id, as for Tautulli', async () => {
    const { withCurrentTitles } = await load()
    const [, old] = withCurrentTitles([
      play('new', '2026-02-01', { title: 'Arrival', ratingKey: '7' }),
      play('old', '2026-01-01', {
        title: 'Arrival.2016.1080p',
        ratingKey: '7',
      }),
    ])

    expect(old.title).toBe('Arrival')
  })

  it('leaves plays without an id as they are', async () => {
    const { withCurrentTitles } = await load()
    const plays = [play('a', '2026-01-01'), play('b', '2026-02-01')]

    expect(withCurrentTitles(plays)).toEqual(plays)
  })
})

describe('getTitleLookups', () => {
  const movie = play('a', '2026-10-04', {
    title: FILE_NAME,
    mediaId: 'm1',
    ratingKey: '356636',
    tmdbId: 1204680,
  })
  const episode = play('b', '2026-10-04', {
    mediaType: 'episode',
    title: 'Pilot',
    showTitle: 'The.Show.S01E01.1080p',
    showMediaId: 's1',
    ratingKey: '11',
    grandparentRatingKey: '10',
    tmdbId: 99,
  })

  it('looks up each item whose title is a file name once', async () => {
    const { getTitleLookups } = await load()

    expect(
      getTitleLookups(
        KEY,
        [movie, { ...movie, id: 'c' }, episode, play('Dune', '2026-10-01')],
        new Map(),
        now,
        true,
      ),
    ).toEqual([
      {
        key: `${KEY}|movie|media:m1`,
        kind: 'movie',
        ratingKey: '356636',
        tmdbId: 1204680,
      },
      // An episode's TMDB ID may be the episode's own
      {
        key: `${KEY}|episode|media:s1`,
        kind: 'show',
        ratingKey: '10',
        tmdbId: null,
      },
    ])
  })

  it('leaves out the items looked up in the last day', async () => {
    const { getTitleLookups } = await load()
    const lookups = (checkedAt: number) =>
      getTitleLookups(
        KEY,
        [movie],
        new Map([[`${KEY}|movie|media:m1`, found(null, checkedAt)]]),
        now,
        true,
      )

    expect(lookups(now - DAY + 1)).toEqual([])
    expect(lookups(now - DAY)).toHaveLength(1)
  })

  it("only uses the history's own rating keys", async () => {
    const { getTitleLookups } = await load()

    expect(
      getTitleLookups(KEY, [movie, episode], new Map(), now, false),
    ).toEqual([expect.objectContaining({ ratingKey: null, tmdbId: 1204680 })])
  })

  it('leaves out titles that are not file names, and songs', async () => {
    const { getTitleLookups } = await load()

    expect(
      getTitleLookups(
        KEY,
        [
          play('Coyote vs. Acme', '2026-10-01', { mediaId: 'm1', tmdbId: 1 }),
          play('Track.2026.1080p', '2026-10-01', {
            mediaType: 'track',
            mediaId: 't1',
            ratingKey: '5',
          }),
        ],
        new Map(),
        now,
        true,
      ),
    ).toEqual([])
  })
})

describe('withFoundTitles', () => {
  it('gives the plays still named by file the title found', async () => {
    const { withFoundTitles } = await load()
    const titles = new Map([
      [`${KEY}|movie|media:m1`, found('Coyote vs. Acme')],
      [`${KEY}|episode|media:s1`, found('The Show')],
      [`${KEY}|movie|media:m2`, found('Not used')],
    ])
    const plays = withFoundTitles(
      KEY,
      [
        play('a', '2026-10-04', { title: FILE_NAME, mediaId: 'm1' }),
        play('b', '2026-10-04', {
          mediaType: 'episode',
          title: 'Pilot',
          showTitle: 'The.Show.S01E01',
          showMediaId: 's1',
        }),
        play('Dune', '2026-10-04', { mediaId: 'm2' }),
      ],
      titles,
    )

    expect(
      plays.map(({ title, showTitle, year }) => [title, showTitle, year]),
    ).toEqual([
      ['Coyote vs. Acme', null, 2026],
      ['Pilot', 'The Show', null],
      ['Dune', null, null],
    ])
  })
})

describe('correctTitles', () => {
  const plays = [
    play('a', '2026-10-04', {
      title: FILE_NAME,
      mediaId: 'm1',
      ratingKey: '356636',
      tmdbId: 1204680,
    }),
  ]

  it('looks the title up in Plex in the background, once a day', async () => {
    const { correctTitles, fetchPlex, getTitlesVersion, replaceFile } =
      await load()

    fetchPlex.mockResolvedValue(
      Response.json({
        MediaContainer: {
          Metadata: [{ type: 'movie', title: 'Coyote vs. Acme', year: 2026 }],
        },
      }),
    )

    // The saved titles are read first
    expect(correctTitles(KEY, plays, true)).toEqual(plays)
    await vi.waitFor(() => expect(getTitlesVersion()).toBe(1))
    expect(correctTitles(KEY, plays, true)[0].title).toBe(FILE_NAME)
    await vi.advanceTimersByTimeAsync(1000)

    expect(fetchPlex).toHaveBeenCalledTimes(1)
    expect(fetchPlex.mock.calls[0][1]).toBe('/library/metadata/356636')
    expect(getTitlesVersion()).toBe(2)
    expect(correctTitles(KEY, plays, true)[0]).toMatchObject({
      title: 'Coyote vs. Acme',
      year: 2026,
    })

    await vi.advanceTimersByTimeAsync(10 * 1000)

    expect(fetchPlex).toHaveBeenCalledTimes(1)
    expect(String(replaceFile.mock.calls[0][1])).toContain('Coyote vs. Acme')
  })

  it("falls back to TMDB when Plex still has the file's name", async () => {
    const { correctTitles, fetchPlex, fetchTmdb, getTitlesVersion } =
      await load()

    fetchPlex.mockResolvedValue(
      Response.json({ MediaContainer: { Metadata: [{ title: FILE_NAME }] } }),
    )
    fetchTmdb.mockResolvedValue({
      title: 'Coyote vs. Acme',
      release_date: '2026-08-28',
    })

    correctTitles(KEY, plays, true)
    await vi.waitFor(() => expect(getTitlesVersion()).toBe(1))
    correctTitles(KEY, plays, true)
    await vi.advanceTimersByTimeAsync(1000)

    expect(fetchTmdb).toHaveBeenCalledWith('movie/1204680')
    expect(correctTitles(KEY, plays, true)[0].title).toBe('Coyote vs. Acme')
  })

  it('keeps the file name when nothing is found', async () => {
    const { correctTitles, fetchPlex, fetchTmdb, getTitlesVersion } =
      await load()

    fetchPlex.mockResolvedValue(null)
    fetchTmdb.mockResolvedValue(null)

    correctTitles(KEY, plays, true)
    await vi.waitFor(() => expect(getTitlesVersion()).toBe(1))
    correctTitles(KEY, plays, true)
    await vi.advanceTimersByTimeAsync(1000)

    expect(correctTitles(KEY, plays, true)[0].title).toBe(FILE_NAME)
    expect(fetchPlex).toHaveBeenCalledTimes(1)
  })
})
