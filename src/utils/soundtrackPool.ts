import { Play } from '@/types/playHistory'

// How many of the viewer's films the stories' music is drawn from, so it
// doesn't keep coming back to the same few
export const SOUNDTRACK_POOL = 50

type MoviePlay = Pick<Play, 'mediaType' | 'tmdbId' | 'durationMs'>

export type WatchedFilm = { title: string; watchedAt: number }

// Each film's title and when the viewer last watched it, by TMDB ID
export function getLastWatched(
  plays: Pick<Play, 'mediaType' | 'tmdbId' | 'title' | 'startedAt'>[],
): Map<number, WatchedFilm> {
  const films = new Map<number, WatchedFilm>()

  for (const play of plays) {
    if (play.mediaType !== 'movie' || !play.tmdbId) {
      continue
    }

    const seen = films.get(play.tmdbId)

    if (!seen || play.startedAt > seen.watchedAt) {
      films.set(play.tmdbId, { title: play.title, watchedAt: play.startedAt })
    }
  }

  return films
}

// The films the viewer spent the most time on, by TMDB ID, the most first.
// With fewer than the count in the period, the rest are their most watched
// from before it.
export function getTopMovieTmdbIds(
  plays: MoviePlay[],
  count = SOUNDTRACK_POOL,
  earlierPlays: MoviePlay[] = [],
): number[] {
  const top = rankMovies(plays).slice(0, count)
  const extra = rankMovies(earlierPlays).filter((id) => !top.includes(id))

  return [...top, ...extra].slice(0, count)
}

function rankMovies(plays: MoviePlay[]): number[] {
  const durations = new Map<number, number>()

  for (const play of plays) {
    if (play.mediaType === 'movie' && play.tmdbId) {
      durations.set(
        play.tmdbId,
        (durations.get(play.tmdbId) ?? 0) + play.durationMs,
      )
    }
  }

  return [...durations]
    .sort((a, b) => b[1] - a[1] || a[0] - b[0])
    .map(([tmdbId]) => tmdbId)
}

// The list in an order picked by the seed, so the same seed always gives the
// same order. A Fisher-Yates shuffle, fed by mulberry32 from an FNV-1a hash.
export function seededShuffle<T>(list: readonly T[], seed: string): T[] {
  let state = 0x811c9dc5

  for (let i = 0; i < seed.length; i++) {
    state = Math.imul(state ^ seed.charCodeAt(i), 0x01000193)
  }

  const random = () => {
    state = (state + 0x6d2b79f5) | 0

    let t = Math.imul(state ^ (state >>> 15), 1 | state)

    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t

    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  const shuffled = [...list]

  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    const swapped = shuffled[i]

    shuffled[i] = shuffled[j]
    shuffled[j] = swapped
  }

  return shuffled
}
