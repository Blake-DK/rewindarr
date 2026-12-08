import { Play } from '@/types/playHistory'
import fs from 'fs/promises'
import { isPlainObject } from 'lodash'
import path from 'path'
import fetchTmdb from './fetchTmdb'
import { getErrorCode, replaceFile } from './files'
import getSettings from './getSettings'
import { fetchPlex } from './plexAudio'

// A play keeps the title its item had when it was played, which before Plex
// matched the file is the file's name. The history's plays get their item's
// current title here, from the item's newest play or else from the media
// server, so every page that shows a play shows its current title.

// What the media server calls an item, as looked up
export type FoundTitle = {
  // Null when the lookup found no title
  title: string | null
  year: number | null
  checkedAt: number
}

// An item whose plays all have a file name for a title
export type TitleLookup = {
  // The history's key, the kind and the item, which `FoundTitle`s go by
  key: string
  kind: 'movie' | 'show'
  // Only a rating key of the media server in the settings
  ratingKey: string | null
  tmdbId: number | null
}

type TitleState = {
  found: Map<string, FoundTitle>
  loading: Promise<void> | null
  isLoaded: boolean
  queue: Map<string, TitleLookup>
  running: boolean
  // Goes up when a found title changes, so the corrected plays are redone
  version: number
  saveTimer: ReturnType<typeof setTimeout> | null
  saving: Promise<void>
  hasLoggedSaveError: boolean
}

const VERSION = 1
const DAY = 24 * 60 * 60 * 1000
// Lookups go one at a time, this far apart
const LOOKUP_DELAY = 1000
// The rest wait for a later read, so a library of unmatched files doesn't
// keep the media server busy
const MAX_QUEUED = 50
const SAVE_DELAY = 10 * 1000
const MAX_SAVED = 5000
const RATING_KEY = /^\d+$/
// A season and episode, like S01E02 or s1.e2
const EPISODE = /(^|[^a-z0-9])s\d{1,2}[ ._-]?e\d{1,3}([^a-z0-9]|$)/i
// Only release names have these
const RELEASE =
  /(^|[^a-z0-9])(\d{3,4}p|web-?dl|web-?rip|blu-?ray|bd-?rip|br-?rip|dvd-?rip|hd-?rip|hdtv|remux|x26[45]|h\.?26[45]|hevc|xvid)([^a-z0-9]|$)/i
// Release names have these too, but a title might
const TAG =
  /(^|[^a-z0-9])(hdr(10)?\+?|dv|dovi|uhd|4k|10bit|aac|e?ac3|ddp?|dts|atmos|truehd|proper|repack|remastered|imax)([^a-z0-9]|$)/i
const YEAR = /(^|[^a-z0-9])(19|20)\d{2}([^a-z0-9]|$)/
const GROUP_SUFFIX = /(\[[^\]]+\]|-[a-z0-9]+)$/i
const BRACKET_SUFFIX = /\[[^\]]+\]$/
// Next.js can bundle this file into more than one chunk, and each copy would
// otherwise look titles up on its own.
const globalForTitles = globalThis as unknown as {
  rewindarrPlayTitles?: TitleState
}
const state = (globalForTitles.rewindarrPlayTitles ??= {
  found: new Map(),
  loading: null,
  isLoaded: false,
  queue: new Map(),
  running: false,
  version: 0,
  saveTimer: null,
  saving: Promise.resolve(),
  hasLoggedSaveError: false,
})

// Words joined by dots or underscores, like Coyote.VS.Acme, rather than
// initials like S.W.A.T. or a title like 11.22.63
function isDotted(title: string): boolean {
  const words = title.split(/[._]/).filter(Boolean)

  return (
    !/\s/.test(title) &&
    words.length >= 3 &&
    words.filter((word) => /[a-z]{2}/i.test(word)).length >= 2
  )
}

// True for a release's file name, like Coyote.VS.Acme.2026.2160p.WEB-DL, and
// false for titles with dots or years, like Mr. & Mrs. Smith or 1917
export function looksLikeFileName(title: string | null | undefined): boolean {
  const text = title?.trim()

  if (!text) {
    return false
  }

  if (EPISODE.test(text) || RELEASE.test(text)) {
    return true
  }

  const hasYearOrTag = YEAR.test(text) || TAG.test(text)

  if (isDotted(text)) {
    return hasYearOrTag || GROUP_SUFFIX.test(text)
  }

  return hasYearOrTag && BRACKET_SUFFIX.test(text)
}

// A movie's own, or an episode's show's. Tautulli's plays have no media IDs,
// but their rating keys are the server's.
export function getItemKey(play: Play): string | null {
  const [mediaId, ratingKey] =
    play.mediaType === 'movie'
      ? [play.mediaId, play.ratingKey]
      : play.mediaType === 'episode'
        ? [play.showMediaId, play.grandparentRatingKey]
        : [null, null]

  if (mediaId) {
    return `media:${mediaId}`
  }

  return ratingKey ? `rating:${ratingKey}` : null
}

// The title shown for a movie's plays, or an episode's show
function getShownTitle(play: Play): string | null {
  return play.mediaType === 'movie' ? play.title : play.showTitle
}

function getLookupKey(historyKey: string, play: Play): string | null {
  const itemKey = getItemKey(play)

  return itemKey && `${historyKey}|${play.mediaType}|${itemKey}`
}

// An item's plays all take the newest play's title: a movie's title and year,
// an episode's show title
export function withCurrentTitles(plays: Play[]): Play[] {
  const newest = new Map<string, Play>()

  for (const play of plays) {
    const itemKey = getItemKey(play)
    const seen = itemKey ? newest.get(itemKey) : undefined

    if (itemKey && (!seen || play.startedAt > seen.startedAt)) {
      newest.set(itemKey, play)
    }
  }

  return plays.map((play) => {
    const itemKey = getItemKey(play)
    const current = itemKey ? newest.get(itemKey) : undefined

    if (!current || current === play) {
      return play
    }

    if (play.mediaType === 'movie') {
      return current.title === play.title && current.year === play.year
        ? play
        : { ...play, title: current.title, year: current.year }
    }

    return current.showTitle === play.showTitle
      ? play
      : { ...play, showTitle: current.showTitle }
  })
}

// The items whose plays, already given their newest title, still have a file
// name, and weren't looked up in the last day. Only the history's own rating
// keys are the media server's in the settings; TMDB only knows a movie by its
// ID, as an episode's may be the episode's own.
export function getTitleLookups(
  historyKey: string,
  plays: Play[],
  found: ReadonlyMap<string, FoundTitle>,
  now: number,
  hasOwnRatingKeys: boolean,
): TitleLookup[] {
  const lookups = new Map<string, TitleLookup>()

  for (const play of plays) {
    const key = getLookupKey(historyKey, play)

    if (
      !key ||
      lookups.has(key) ||
      play.mediaType === 'track' ||
      !looksLikeFileName(getShownTitle(play))
    ) {
      continue
    }

    const checkedAt = found.get(key)?.checkedAt

    if (checkedAt !== undefined && now - checkedAt < DAY) {
      continue
    }

    const isMovie = play.mediaType === 'movie'
    const ratingKey = isMovie ? play.ratingKey : play.grandparentRatingKey
    const lookup: TitleLookup = {
      key,
      kind: isMovie ? 'movie' : 'show',
      ratingKey:
        hasOwnRatingKeys && ratingKey && RATING_KEY.test(ratingKey)
          ? ratingKey
          : null,
      tmdbId: isMovie ? play.tmdbId : null,
    }

    if (lookup.ratingKey || lookup.tmdbId) {
      lookups.set(key, lookup)
    }
  }

  return [...lookups.values()]
}

// Gives the plays whose title is still a file name the title looked up
export function withFoundTitles(
  historyKey: string,
  plays: Play[],
  found: ReadonlyMap<string, FoundTitle>,
): Play[] {
  if (!found.size) {
    return plays
  }

  return plays.map((play) => {
    const key = getLookupKey(historyKey, play)
    const entry = key ? found.get(key) : undefined

    if (!entry?.title || !looksLikeFileName(getShownTitle(play))) {
      return play
    }

    if (play.mediaType === 'movie') {
      return { ...play, title: entry.title, year: entry.year ?? play.year }
    }

    return { ...play, showTitle: entry.title }
  })
}

export function getTitlesFilePath(): string {
  return path.join(process.cwd(), 'config/play-titles.json')
}

function isFoundTitle(value: unknown): value is FoundTitle {
  if (!isPlainObject(value)) {
    return false
  }

  const { title, year, checkedAt } = value as Partial<FoundTitle>

  return (
    (title === null || typeof title === 'string') &&
    (year === null || Number.isFinite(year)) &&
    Number.isFinite(checkedAt)
  )
}

async function readTitlesFile(): Promise<void> {
  const filePath = getTitlesFilePath()

  let file: unknown

  try {
    file = JSON.parse(await fs.readFile(filePath, 'utf8'))
  } catch (error) {
    if (getErrorCode(error) !== 'ENOENT') {
      console.warn(
        `[TITLES] - Unable to read the saved titles from ${filePath}!`,
        error,
      )
    }

    return
  }

  const titles = isPlainObject(file)
    ? (file as { version?: unknown; titles?: unknown })
    : null

  if (titles?.version !== VERSION || !isPlainObject(titles.titles)) {
    return
  }

  for (const [key, title] of Object.entries(titles.titles as object)) {
    if (isFoundTitle(title) && !state.found.has(key)) {
      state.found.set(key, title)
    }
  }
}

async function writeTitlesFile(): Promise<void> {
  const filePath = getTitlesFilePath()

  try {
    await replaceFile(
      filePath,
      JSON.stringify({
        version: VERSION,
        titles: Object.fromEntries(state.found),
      }),
    )
    state.hasLoggedSaveError = false
  } catch (error) {
    if (!state.hasLoggedSaveError) {
      state.hasLoggedSaveError = true
      console.error(
        `[TITLES] - Unable to save the titles to ${filePath}! After a restart, they're looked up again.`,
        error,
      )
    }
  }
}

function saveSoon(): void {
  if (state.saveTimer) {
    return
  }

  state.saveTimer = setTimeout(() => {
    state.saveTimer = null
    state.saving = state.saving.then(writeTitlesFile)
  }, SAVE_DELAY)
}

// Only a title that isn't a file name itself, which Plex keeps for an item it
// hasn't matched
function toFoundTitle(
  title: unknown,
  year: unknown,
): { title: string; year: number | null } | null {
  return typeof title === 'string' && title.trim() && !looksLikeFileName(title)
    ? { title: title.trim(), year: Number(year) || null }
    : null
}

async function lookUpInPlex(
  ratingKey: string,
): Promise<{ title: string; year: number | null } | null> {
  const settings = getSettings()

  if (settings.connection.mediaServerType !== 'plex') {
    return null
  }

  const response = await fetchPlex(settings, `/library/metadata/${ratingKey}`, {
    Accept: 'application/json',
  })

  if (!response?.ok) {
    await response?.body?.cancel()

    return null
  }

  const data = await response.json().catch(() => null)
  const item = data?.MediaContainer?.Metadata?.[0]

  // An episode's rating key gives its show's title as the grandparent's
  return item?.type === 'episode'
    ? toFoundTitle(item.grandparentTitle, null)
    : toFoundTitle(item?.title, item?.year)
}

async function lookUpInTmdb(
  tmdbId: number,
): Promise<{ title: string; year: number | null } | null> {
  const movie = await fetchTmdb<{ title?: string; release_date?: string }>(
    `movie/${tmdbId}`,
  )

  return toFoundTitle(movie?.title, movie?.release_date?.slice(0, 4))
}

async function lookUp({
  ratingKey,
  tmdbId,
}: TitleLookup): Promise<{ title: string; year: number | null } | null> {
  return (
    (ratingKey ? await lookUpInPlex(ratingKey) : null) ??
    (tmdbId ? await lookUpInTmdb(tmdbId) : null)
  )
}

async function runLookups(): Promise<void> {
  let hasChanged = false

  state.running = true

  try {
    for (const [key, lookup] of state.queue) {
      state.queue.delete(key)

      const result = await lookUp(lookup).catch(() => null)
      const previous = state.found.get(key)

      // A failed lookup keeps the title found before
      if (result && result.title !== previous?.title) {
        hasChanged = true
      }

      state.found.delete(key)
      state.found.set(key, {
        title: result?.title ?? previous?.title ?? null,
        year: result ? result.year : (previous?.year ?? null),
        checkedAt: Date.now(),
      })

      await new Promise((resolve) => setTimeout(resolve, LOOKUP_DELAY))
    }
  } finally {
    state.running = false

    for (const oldest of state.found.keys()) {
      if (state.found.size <= MAX_SAVED) {
        break
      }

      state.found.delete(oldest)
    }

    if (hasChanged) {
      state.version++
    }

    saveSoon()
  }
}

// Looks the items up in the background, so the next read has their titles.
// Each is marked as checked now, so it isn't asked for again within a day.
function queueLookups(lookups: TitleLookup[]): void {
  const now = Date.now()

  for (const lookup of lookups.slice(0, MAX_QUEUED - state.queue.size)) {
    const previous = state.found.get(lookup.key)

    state.found.set(lookup.key, {
      title: previous?.title ?? null,
      year: previous?.year ?? null,
      checkedAt: now,
    })
    state.queue.set(lookup.key, lookup)
  }

  if (state.queue.size && !state.running) {
    runLookups().catch((error) => {
      console.error('[TITLES] - Unable to look up titles!', error)
    })
  }
}

// Changes when the titles `correctTitles` gives change, so they can be cached
export function getTitlesVersion(): number {
  return state.version
}

// The history's plays with their items' current titles. What isn't known yet
// is looked up in the background, without waiting for it. The saved titles
// are read first, which changes the version once they're in.
export function correctTitles(
  historyKey: string,
  plays: Play[],
  hasOwnRatingKeys: boolean,
): Play[] {
  if (!state.isLoaded) {
    // Once they're in, the plays are corrected again and looked up
    state.loading ??= readTitlesFile()
      .catch(() => undefined)
      .finally(() => {
        state.isLoaded = true
        state.version++
      })

    return withCurrentTitles(plays)
  }

  const current = withCurrentTitles(plays)

  queueLookups(
    getTitleLookups(
      historyKey,
      current,
      state.found,
      Date.now(),
      hasOwnRatingKeys,
    ),
  )

  return withFoundTitles(historyKey, current, state.found)
}
