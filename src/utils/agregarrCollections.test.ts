import { Play } from '@/types/playHistory'
import { Settings } from '@/types/settings'
import { cloneDeep, omit } from 'lodash'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  AgregarrCollection,
  findAgregarrCollections,
  getAgregarrCollections,
  getCollectionStats,
} from './agregarrCollections'
import { DEFAULT_SETTINGS } from './constants'

vi.mock('./hostBackoff', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./hostBackoff')>()),
  isHostDown: vi.fn(() => false),
  markHostDown: vi.fn(),
  markHostUp: vi.fn(),
}))

const fetchMock = vi.fn()

function testSettings(): Settings {
  const settings = cloneDeep(DEFAULT_SETTINGS)

  settings.connection.plexUrl = 'http://plex:32400'
  settings.connection.plexToken = 'plex-token'

  return settings
}

// Plex's answers by path, a 404 for any other
function servePlex(answers: Record<string, unknown>) {
  fetchMock.mockImplementation(async (url: string) => {
    const path = url.replace('http://plex:32400', '')

    return Object.hasOwn(answers, path)
      ? Response.json({ MediaContainer: answers[path] })
      : new Response(null, { status: 404 })
  })
}

const PLEX = {
  '/library/sections': {
    Directory: [
      { key: '1', type: 'movie' },
      { key: '2', type: 'show' },
      { key: '3', type: 'artist' },
    ],
  },
  '/library/sections/1/label?type=18': {
    Directory: [
      { key: '10', title: 'Agregarrnetworks1' },
      { key: '11', title: 'Holiday' },
      { key: '12', title: 'agregarrimdb2' },
    ],
  },
  '/library/sections/2/label?type=18': {
    Directory: [{ key: '20', title: 'AgregarrTrakt3' }],
  },
  '/library/sections/1/all?type=18&label=10': {
    Metadata: [
      { ratingKey: '100', title: 'Popular on Netflix', subtype: 'movie' },
    ],
  },
  // The same collection under a second label
  '/library/sections/1/all?type=18&label=12': {
    Metadata: [
      { ratingKey: '100', title: 'Popular on Netflix', subtype: 'movie' },
    ],
  },
  '/library/sections/2/all?type=18&label=20': {
    Metadata: [{ ratingKey: '200', title: 'Trending shows', subtype: 'show' }],
  },
  '/library/collections/100/children': {
    Metadata: [{ ratingKey: '1001' }, { ratingKey: '1002' }],
  },
  '/library/collections/200/children': {
    Metadata: [{ ratingKey: '2001' }],
  },
}

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  fetchMock.mockReset()
  vi.unstubAllGlobals()
  delete (globalThis as { rewindarrAgregarrCollections?: unknown })
    .rewindarrAgregarrCollections
})

describe('findAgregarrCollections', () => {
  it("finds the collections with Agregarr's labels, each once", async () => {
    servePlex(PLEX)

    const collections = await findAgregarrCollections(testSettings())

    expect(collections).toEqual([
      {
        ratingKey: '100',
        title: 'Popular on Netflix',
        thumb: '',
        type: 'movie',
        members: new Set(['1001', '1002']),
      },
      {
        ratingKey: '200',
        title: 'Trending shows',
        thumb: '',
        type: 'show',
        members: new Set(['2001']),
      },
    ])
    // Neither the other label nor the music library is read
    expect(fetchMock).not.toHaveBeenCalledWith(
      expect.stringContaining('label=11'),
      expect.anything(),
    )
    expect(fetchMock).not.toHaveBeenCalledWith(
      expect.stringContaining('/sections/3/'),
      expect.anything(),
    )
  })

  it('sends the token with each request', async () => {
    servePlex(PLEX)

    await findAgregarrCollections(testSettings())

    expect(fetchMock).toHaveBeenCalledWith(
      'http://plex:32400/library/sections',
      expect.objectContaining({
        headers: expect.objectContaining({ 'X-Plex-Token': 'plex-token' }),
      }),
    )
  })

  it("is null when a collection's titles can't be read", async () => {
    servePlex(omit(PLEX, '/library/collections/200/children'))

    expect(await findAgregarrCollections(testSettings())).toBeNull()
  })
})

describe('getAgregarrCollections', () => {
  it('is empty without Plex', async () => {
    const settings = testSettings()

    settings.connection.mediaServerType = 'jellyfin'

    expect(await getAgregarrCollections(settings)).toEqual([])
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('keeps what it found', async () => {
    servePlex(PLEX)

    await getAgregarrCollections(testSettings())

    const calls = fetchMock.mock.calls.length

    expect(await getAgregarrCollections(testSettings())).toHaveLength(2)
    expect(fetchMock).toHaveBeenCalledTimes(calls)
  })

  it('tries again after a failed read', async () => {
    servePlex({})

    expect(await getAgregarrCollections(testSettings())).toEqual([])

    servePlex(PLEX)

    expect(await getAgregarrCollections(testSettings())).toHaveLength(2)
  })
})

function play(overrides: Partial<Play>): Play {
  return {
    id: String(Math.random()),
    startedAt: 0,
    mediaType: 'movie',
    durationMs: 60 * 60 * 1000,
    lengthMs: 60 * 60 * 1000,
    percentComplete: 100,
    title: '',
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
    identityId: 'a',
    avatar: '',
    seasonNumber: null,
    episodeNumber: null,
    transcodeDecision: null,
    ...overrides,
  }
}

describe('getCollectionStats', () => {
  const collections: AgregarrCollection[] = [
    {
      ratingKey: '100',
      title: 'Popular on Netflix',
      thumb: '',
      type: 'movie',
      members: new Set(['1001', '1002']),
    },
    {
      ratingKey: '200',
      title: 'Trending shows',
      thumb: '',
      type: 'show',
      members: new Set(['2001']),
    },
    {
      ratingKey: '300',
      title: 'Unwatched',
      thumb: '',
      type: 'movie',
      members: new Set(['3001']),
    },
  ]

  it('matches movies by their key and episodes by their show', () => {
    const plays = [
      play({ ratingKey: '1001', identityId: 'a' }),
      play({ ratingKey: '1001', identityId: 'b' }),
      play({ ratingKey: '1002', identityId: 'a' }),
      play({
        mediaType: 'episode',
        ratingKey: '9',
        grandparentRatingKey: '2001',
        durationMs: 4 * 60 * 60 * 1000,
        lengthMs: 4 * 60 * 60 * 1000,
      }),
      // Not in any collection
      play({ ratingKey: '5000' }),
      // A track is in neither
      play({ mediaType: 'track', ratingKey: '1001' }),
    ]

    expect(getCollectionStats(collections, plays, 50)).toEqual([
      {
        ratingKey: '200',
        title: 'Trending shows',
        thumb: '',
        type: 'show',
        plays: 1,
        duration: 4 * 60 * 60,
        users: 1,
        titles: 1,
      },
      {
        ratingKey: '100',
        title: 'Popular on Netflix',
        thumb: '',
        type: 'movie',
        plays: 3,
        duration: 3 * 60 * 60,
        users: 2,
        titles: 2,
      },
    ])
  })

  it("adds the time of plays that don't count, but not their play", () => {
    const plays = [
      play({ ratingKey: '1001' }),
      play({ ratingKey: '1002', identityId: 'b', durationMs: 60 * 1000 }),
    ]
    const [stats] = getCollectionStats(collections, plays, 50)

    expect(stats).toMatchObject({
      plays: 1,
      duration: 61 * 60,
      users: 1,
      titles: 1,
    })
  })

  it('leaves out collections without a play that counts', () => {
    const plays = [play({ ratingKey: '3001', durationMs: 60 * 1000 })]

    expect(getCollectionStats(collections, plays, 50)).toEqual([])
  })
})
