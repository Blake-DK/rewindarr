import { Play } from '@/types/playHistory'
import { Settings } from '@/types/settings'
import { ItemRow } from '@/types/statsSource'
import { sumBy, uniqBy } from 'lodash'
import { EMPTY_ROW, isCountedPlay } from './playStats'
import { canStreamFromPlex, fetchPlex } from './plexAudio'

// A collection row Agregarr keeps on Plex's home screen. Nobody's clicks on
// those rows are recorded, so what was watched from a collection stands in for
// how much it was used.
export type AgregarrCollection = {
  ratingKey: string
  title: string
  thumb: string
  // A show collection holds shows, whose episodes are what gets played
  type: 'movie' | 'show'
  // The rating keys of its movies or shows
  members: Set<string>
}

export type CollectionStats = Omit<AgregarrCollection, 'members'> & {
  // The plays that count
  plays: number
  // In seconds
  duration: number
  // Who has a play that counts
  users: number
  // Its movies or shows with a play that counts
  titles: number
}

type PlexMetadata = {
  key?: string
  type?: string
  title?: string
  ratingKey?: string
  subtype?: string
  thumb?: string
}

// Agregarr labels each collection it makes, such as "Agregarrnetworks16866"
const AGREGARR_LABEL = /^agregarr/i
// Plex's type number for collections
const COLLECTION_TYPE = 18
const CACHE_TTL_MS = 60 * 60 * 1000
// Shared by every chunk Next.js bundles this file into
const globalForCollections = globalThis as unknown as {
  rewindarrAgregarrCollections?: {
    plexUrl: string
    expiresAt: number
    collections: Promise<AgregarrCollection[] | null>
  }
}

// What a Plex list holds, null when Plex couldn't be asked
async function fetchPlexList(
  settings: Settings,
  path: string,
  field: 'Directory' | 'Metadata',
): Promise<PlexMetadata[] | null> {
  const response = await fetchPlex(settings, path, {
    Accept: 'application/json',
  })

  if (!response?.ok) {
    await response?.body?.cancel()

    return null
  }

  const data = await response.json().catch(() => null)

  return data?.MediaContainer ? (data.MediaContainer[field] ?? []) : null
}

// Plex's plain list of a library's collections leaves out their labels, so
// Agregarr's are found through the labels instead. Null when any part of it
// couldn't be read, so a half-read list isn't kept.
export async function findAgregarrCollections(
  settings: Settings,
): Promise<AgregarrCollection[] | null> {
  const sections = await fetchPlexList(
    settings,
    '/library/sections',
    'Directory',
  )

  if (!sections) {
    return null
  }

  const found = await Promise.all(
    sections
      .filter(({ type }) => type === 'movie' || type === 'show')
      .map(async (section) => {
        const base = `/library/sections/${section.key}`
        const labels = await fetchPlexList(
          settings,
          `${base}/label?type=${COLLECTION_TYPE}`,
          'Directory',
        )
        const lists = await Promise.all(
          (labels ?? [])
            .filter(({ title }) => title && AGREGARR_LABEL.test(title))
            .map(({ key }) =>
              fetchPlexList(
                settings,
                `${base}/all?type=${COLLECTION_TYPE}&label=${encodeURIComponent(key ?? '')}`,
                'Metadata',
              ),
            ),
        )

        return labels && lists.every(Boolean)
          ? lists.flatMap((list) => list ?? [])
          : null
      }),
  )

  if (found.some((list) => !list)) {
    return null
  }

  // A collection can carry more than one of Agregarr's labels
  const collections = uniqBy(
    found.flatMap((list) => list ?? []),
    'ratingKey',
  ).filter(({ ratingKey }) => ratingKey)
  const members = await Promise.all(
    collections.map(({ ratingKey }) =>
      fetchPlexList(
        settings,
        `/library/collections/${ratingKey}/children`,
        'Metadata',
      ),
    ),
  )

  if (members.some((list) => !list)) {
    return null
  }

  return collections.map((collection, i) => ({
    ratingKey: String(collection.ratingKey),
    title: collection.title ?? '',
    thumb: collection.thumb ?? '',
    type: collection.subtype === 'show' ? 'show' : 'movie',
    members: new Set(
      (members[i] ?? []).flatMap(({ ratingKey }) =>
        ratingKey ? [String(ratingKey)] : [],
      ),
    ),
  }))
}

// Agregarr's collections as they are now, kept for an hour. Empty without
// Plex, as Jellyfin has no Agregarr, or while Plex can't be read.
export async function getAgregarrCollections(
  settings: Settings,
): Promise<AgregarrCollection[]> {
  if (!canStreamFromPlex(settings)) {
    return []
  }

  const { plexUrl } = settings.connection
  const cached = globalForCollections.rewindarrAgregarrCollections

  if (cached?.plexUrl === plexUrl && cached.expiresAt > Date.now()) {
    return (await cached.collections) ?? []
  }

  const collections = findAgregarrCollections(settings)
  const entry = {
    plexUrl,
    expiresAt: Date.now() + CACHE_TTL_MS,
    collections,
  }

  globalForCollections.rewindarrAgregarrCollections = entry

  const result = await collections

  // A failed read is tried again next time instead of hiding them for an hour
  if (!result && globalForCollections.rewindarrAgregarrCollections === entry) {
    delete globalForCollections.rewindarrAgregarrCollections
  }

  return result ?? []
}

// The collection member a play is of: the movie, or an episode's show
function getMemberKey(play: Play): string | null {
  switch (play.mediaType) {
    case 'movie':
      return play.ratingKey
    case 'episode':
      return play.grandparentRatingKey
    default:
      return null
  }
}

// What was watched from each collection, most watch time first, leaving out
// the ones without a play that counts. Membership is the collection's today,
// not what it held when the play happened, as Plex keeps no history of it.
// Pass one user's plays for their own.
export function getCollectionStats(
  collections: AgregarrCollection[],
  plays: Play[],
  minPercent: number,
): CollectionStats[] {
  return collections
    .map(({ members, ...collection }) => {
      const collectionPlays = plays.filter((play) => {
        const key = getMemberKey(play)

        return key !== null && members.has(String(key))
      })
      const countedPlays = collectionPlays.filter((play) =>
        isCountedPlay(play, minPercent),
      )

      return {
        ...collection,
        plays: countedPlays.length,
        // Like the other stats, plays that don't count still add their time
        duration: Math.round(sumBy(collectionPlays, 'durationMs') / 1000),
        users: uniqBy(countedPlays, 'identityId').length,
        titles: new Set(countedPlays.map(getMemberKey)).size,
      }
    })
    .filter(({ plays }) => plays > 0)
    .sort((a, b) => b.duration - a.duration || b.plays - a.plays)
}

// A dashboard row, whose rating key opens the collection in Plex
export function toCollectionRow(stats: CollectionStats, i: number): ItemRow {
  return {
    ...EMPTY_ROW,
    title: stats.title,
    thumb: stats.thumb,
    total_plays: stats.plays,
    total_duration: stats.duration,
    users_watched: stats.users,
    rating_key: Number(stats.ratingKey),
    rank: i + 1,
  }
}
