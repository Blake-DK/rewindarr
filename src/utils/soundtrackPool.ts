import { Play } from '@/types/playHistory'

// How many of the viewer's films the stories' music is drawn from, so it
// doesn't keep coming back to the same few
export const SOUNDTRACK_POOL = 50

// The films the viewer spent the most time on, by TMDB ID, the most first
export function getTopMovieTmdbIds(
  plays: Pick<Play, 'mediaType' | 'tmdbId' | 'durationMs'>[],
  count = SOUNDTRACK_POOL,
): number[] {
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
    .slice(0, count)
    .map(([tmdbId]) => tmdbId)
}
