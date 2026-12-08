import { RewindStoryId } from '@/utils/constants'
import { getCountdownStart } from './countdown'

// What a story plays from one of its steps on, in order of preference
export type StepMusic = {
  step: number
  music: string[]
}

// The step of the shows, movies and music stories that names the top title,
// so its music waits for it
export const TOP_TITLE_STEP = 3
// The binge story's step that names the show
export const BINGE_SHOW_STEP = 2
// The music discovery story's step that names the artists to try
export const DISCOVER_ARTISTS_STEP = 2

// The steps of the stories about a single title that name it, so its theme
// song waits for it
export const TITLE_STEPS = {
  comfortWatch: 1,
  timeTravel: 1,
  discovery: 1,
  onlyYou: 2,
  requestsReach: 2,
  serverMovie: 2,
  serverShow: 3,
  firstPlay: 2,
} as const

export type TitleSlot = keyof typeof TITLE_STEPS

// The titles each story names
export const STORY_TITLES: Partial<Record<RewindStoryId, TitleSlot[]>> = {
  comfort_watch: ['comfortWatch'],
  time_travel: ['timeTravel'],
  discoveries: ['discovery'],
  only_you: ['onlyYou'],
  requests_reach: ['requestsReach'],
  server_year: ['serverMovie', 'serverShow'],
  first_play: ['firstPlay'],
}

// The music of the latest step shown that has its own, or the story's
export function getStepMusic(
  music: string[],
  stepMusic: StepMusic[],
  step: number,
): string[] {
  let latest: StepMusic | null = null

  for (const other of stepMusic) {
    if (other.step <= step && (!latest || other.step > latest.step)) {
      latest = other
    }
  }

  return latest?.music ?? music
}

// A countdown plays each place's music from the step that shows it
export function getCountdownMusic(places: string[][]): StepMusic[] {
  return places.map((_, step) => ({
    step,
    music: places[getCountdownStart(places.length, step)],
  }))
}

// The list from one place on, wrapping round, so stories in turn start on
// different music
export function rotate<T>(list: readonly T[], start: number): T[] {
  if (!list.length) {
    return []
  }

  const from = start % list.length

  return [...list.slice(from), ...list.slice(0, from)]
}

// What a story without music of its own plays: the viewer's soundtracks, once
// they're known, then the admin's own track
export function getFillerMusic(
  soundtracks: readonly string[] | undefined,
  track: string | null,
): string[] {
  return [...(soundtracks ?? []), ...(track ? [track] : [])]
}

// What the current story's later steps and the next story will play, so it
// can be checked ahead of the press that plays it
export function getUpcomingMusic(
  current: { music?: string[]; stepMusic?: StepMusic[] } | undefined,
  next: { music?: string[]; stepMusic?: StepMusic[] } | undefined,
): string[][] {
  return [
    ...(current?.stepMusic ?? []).map(({ music }) => music),
    ...(next?.music ? [next.music] : []),
    ...(next?.stepMusic ?? []).slice(0, 1).map(({ music }) => music),
  ].filter((music) => music.length > 0)
}
