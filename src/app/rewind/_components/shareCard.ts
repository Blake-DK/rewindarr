import { UserRewind } from '@/types/rewind'
import { PersonalityType } from '@/types/rewindPersonality'
import { ItemRow } from '@/types/statsSource'
import { getTopGenre } from './summary'

export type CardList = {
  type: 'shows' | 'movies' | 'artists'
  items: ItemRow[]
}

// A picture for the top of the card, tried in turn. A poster is blurred to
// fill the width, as it's too narrow and small to show sharp.
export type CardHero = {
  src: string
  isBackdrop: boolean
}

export type CardStat =
  | { type: 'total'; duration: string }
  | { type: 'genre'; name: string }
  // In bytes
  | { type: 'data'; bytes: number }
  | { type: 'personality'; personality: PersonalityType }

// Two columns fit the card's width
const MAX_LISTS = 2
const MAX_ROWS = 5
// Wide enough for the saved image, which is 1080 pixels across
const TMDB_SMALL = /\/t\/p\/w\d+\//
const TMDB_LARGE = '/t/p/w1280/'

// The viewer's top shows, movies and artists, whichever took more of their
// time first, leaving out a kind without any. The first one's top title is
// the card's picture.
export function getCardLists({
  shows,
  movies,
  audio,
}: Pick<UserRewind, 'shows' | 'movies' | 'audio'>): CardList[] {
  const lists = [
    { type: 'shows' as const, library: shows },
    { type: 'movies' as const, library: movies },
    { type: 'artists' as const, library: audio },
  ]

  return lists
    .filter(({ library }) => library.top.length > 0)
    .sort(
      (a, b) =>
        (b.library.duration_value ?? 0) - (a.library.duration_value ?? 0),
    )
    .slice(0, MAX_LISTS)
    .map(({ type, library }) => ({
      type,
      items: library.top.slice(0, MAX_ROWS),
    }))
}

// TMDB's backdrops come small, for art behind a story's text
export function getLargeTmdbImage(src: string): string {
  return src.startsWith('https://image.tmdb.org')
    ? src.replace(TMDB_SMALL, TMDB_LARGE)
    : src
}

// The title's backdrop, then its posters. Empty without any, when the card
// shows a pattern instead.
export function getCardHeroes(item: ItemRow | undefined): CardHero[] {
  if (!item) {
    return []
  }

  const heroes: CardHero[] = [
    ...(item.tmdb_backdrop
      ? [{ src: getLargeTmdbImage(item.tmdb_backdrop), isBackdrop: true }]
      : []),
    ...[item.thumb, item.fallback_poster]
      .filter((src): src is string => !!src)
      .map((src) => ({ src, isBackdrop: false })),
  ]

  return heroes.filter(
    (hero, index) => heroes.findIndex(({ src }) => src === hero.src) === index,
  )
}

// The card's big numbers, leaving out those the viewer doesn't have
export function getCardStats(
  rewind: Pick<
    UserRewind,
    'duration' | 'genres' | 'shows' | 'movies' | 'social' | 'personality'
  >,
): CardStat[] {
  const topGenre = getTopGenre(rewind)
  const { dataStreamed } = rewind.social
  const stats: (CardStat | null)[] = [
    { type: 'total', duration: rewind.duration.user },
    topGenre ? { type: 'genre', name: topGenre.name } : null,
    dataStreamed && dataStreamed.user > 0
      ? { type: 'data', bytes: dataStreamed.user }
      : null,
    rewind.personality
      ? { type: 'personality', personality: rewind.personality.type }
      : null,
  ]

  return stats.filter((stat): stat is CardStat => !!stat)
}
