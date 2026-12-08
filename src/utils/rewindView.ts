import { RewindPeriod } from '@/types/rewind'

// The story player, or the viewer's Rewind as one scrolling page
export type RewindView = 'stories' | 'page'

// Each Rewind plays once: an edition by its year, the other periods until
// their start moves
export function getRewindEdition(period: RewindPeriod): string {
  return period.year === null ? period.since : String(period.year)
}

// A viewer's own Rewind plays the first time they open it and shows as a page
// after that. Anyone else's, and a shared link, always plays.
export function getRewindView({
  view,
  isOwn,
  isSeen,
}: {
  view: string | undefined
  isOwn: boolean
  isSeen: boolean
}): RewindView {
  if (!isOwn) {
    return 'stories'
  }

  if (view === 'stories' || view === 'page') {
    return view
  }

  return isSeen ? 'page' : 'stories'
}

// Keeps the edition the viewer picked
export function getRewindViewHref(
  view: RewindView,
  year: string | null | undefined,
): string {
  const params = new URLSearchParams({ view })

  if (year) {
    params.set('year', year)
  }

  return `/rewind?${params}`
}

type Params = {
  get: (name: string) => string | null
}

// The viewer's own Rewind, as the page reads it from the address: one that
// names no one else and isn't a shared link
export function isOwnRewind(params: Params, isSignedIn: boolean): boolean {
  return isSignedIn && !params.get('userId') && !params.get('key')
}

// The viewer's own Rewind as one page, which the address always names, as the
// page sends a Rewind already seen there. Everything else is the player.
export function isRewindPage(params: Params, isSignedIn: boolean): boolean {
  return isOwnRewind(params, isSignedIn) && params.get('view') === 'page'
}
