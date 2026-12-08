import { Play } from '@/types/playHistory'
import { RewindRecommendations } from '@/types/rewind'
import { ItemRow } from '@/types/statsSource'
import fetchSeerr from './fetchSeerr'
import { EMPTY_ROW, toSourceId } from './playStats'

// TMDB's recommendations as Seerr gives them, with what the media server has
type SeerrTitle = {
  id: number
  mediaType?: string
  title?: string
  name?: string
  releaseDate?: string
  firstAirDate?: string
  posterPath?: string | null
  backdropPath?: string | null
  mediaInfo?: {
    // 4 partly and 5 fully available
    status?: number
    ratingKey?: string | null
    jellyfinMediaId?: string | null
  } | null
}

type SeerrRecommendations = { results?: SeerrTitle[] }

// How many of the viewer's top titles to find more like, and how many to show
const SOURCES = 3
const SHOWN = 3
const AVAILABLE = [4, 5]
const TMDB_POSTER_URL = 'https://image.tmdb.org/t/p/w300'
const TMDB_BACKDROP_URL = 'https://image.tmdb.org/t/p/w780'

function toItemRow(title: SeerrTitle, ratingKey: string): ItemRow {
  const date = title.releaseDate || title.firstAirDate
  const year = date ? Number(date.slice(0, 4)) : null

  return {
    ...EMPTY_ROW,
    title: title.title || title.name || '',
    year: year || null,
    rating_key: toSourceId(ratingKey),
    thumb: title.posterPath ? `${TMDB_POSTER_URL}${title.posterPath}` : '',
    tmdb_backdrop: title.backdropPath
      ? `${TMDB_BACKDROP_URL}${title.backdropPath}`
      : null,
    tmdb_id: title.id,
  }
}

// Titles like the viewer's top ones that are on the media server and that
// they've never played, the ones more of their favourites lead to first
async function getLibraryRecommendations(
  type: 'movie' | 'tv',
  top: ItemRow[],
  watched: Set<string>,
): Promise<ItemRow[]> {
  const sources = top.filter((item) => item.tmdb_id).slice(0, SOURCES)
  const topIds = new Set(sources.map((item) => item.tmdb_id))
  const lists = await Promise.all(
    sources.map((item) =>
      fetchSeerr<SeerrRecommendations>(
        `${type}/${item.tmdb_id}/recommendations`,
        true,
      ),
    ),
  )
  const found = new Map<number, { item: ItemRow; score: number }>()

  lists.forEach((list, sourceIndex) => {
    list?.results?.forEach((title, position) => {
      const ratingKey =
        title.mediaInfo?.ratingKey || title.mediaInfo?.jellyfinMediaId

      if (
        !ratingKey ||
        !AVAILABLE.includes(title.mediaInfo?.status ?? 0) ||
        watched.has(ratingKey) ||
        topIds.has(title.id)
      ) {
        return
      }

      // Each favourite adds more the higher it ranks and the higher it puts
      // the title
      const score = (SOURCES - sourceIndex) * (100 - position)
      const existing = found.get(title.id)

      if (existing) {
        existing.score += score
      } else {
        found.set(title.id, { item: toItemRow(title, ratingKey), score })
      }
    })
  })

  return [...found.values()]
    .sort((a, b) => b.score - a.score)
    .slice(0, SHOWN)
    .map(({ item }) => item)
}

export default async function getRecommendations(
  top: { shows: ItemRow[]; movies: ItemRow[] },
  plays: Play[],
): Promise<RewindRecommendations | null> {
  // A show counts as watched from any of its episodes
  const watched = new Set(
    plays.flatMap((play) =>
      [play.ratingKey, play.grandparentRatingKey].filter(
        (key): key is string => !!key,
      ),
    ),
  )
  const [shows, movies] = await Promise.all([
    getLibraryRecommendations('tv', top.shows, watched),
    getLibraryRecommendations('movie', top.movies, watched),
  ])

  return shows.length || movies.length ? { shows, movies } : null
}
