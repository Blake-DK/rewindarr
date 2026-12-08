import {
  clearNowPlaying,
  NowPlaying,
  showAppInNowPlaying,
} from '@/utils/mediaSession'
import { useCallback, useEffect, useRef, useState } from 'react'

type Player = {
  audio: HTMLAudioElement
  url: string | null
  fade: ReturnType<typeof setInterval> | null
  fadeTarget: number | null
  listeners: AbortController
  loadListeners: AbortController | null
  handoffListeners: AbortController | null
  handoffTimer: ReturnType<typeof setTimeout> | null
  isUnlocked: boolean
  lastUsed: number
  playAttempt: number
}

type Options = {
  // What the current story plays, in order of preference
  sources: string[]
  // One playlist for the whole Rewind, played through in turn when the story
  // has nothing of its own, and kept playing from story to story
  backing?: string[]
  // What plays when nothing else can, such as the admin's own track
  fallback?: string[]
  // What the next steps and story will play, checked ahead so a press
  // doesn't wait on sources that turn out to be missing
  upcoming?: string[][]
  isPlaying: boolean
  // When the browser won't play before the visitor interacts with the page
  onBlocked: () => void
  // What the phone's Now Playing shows for a track, when it's known
  getNowPlaying?: (url: string) => NowPlaying | null
}

export type StoryMusicControllerOptions = {
  createAudio?: () => HTMLAudioElement
  onBlocked: () => void
  onFailed: (url: string) => void
  // A track that doesn't loop came to its end
  onEnded?: (url: string) => void
  onPlay?: (url: string) => void
  onDispose?: () => void
}

export type StoryMusicController = {
  // A track that loops plays on until it changes, one that doesn't ends
  sync: (current: string | null, isPlaying: boolean, loop?: boolean) => void
  unlock: (current: string | null, loop?: boolean) => void
  dispose: () => void
  getSlots: () => Player[]
}

const VOLUME = 0.7

// Short, so a countdown's songs change with each press
export const FADE_DURATION = 400

// Timers keep running in a hidden tab, where animation frames would stop
// before the music fades out
const FADE_STEP = 50
// Two slots are enough to crossfade between tracks without keeping dozens of
// audio pipelines alive on iOS
const SLOT_COUNT = 2

// How long the outgoing track keeps playing while waiting for a cold switch to
// buffer before handing over
export const HANDOFF_TIMEOUT_MS = 600

const MAX_SEEK_ATTEMPTS = 8
// A 46-byte silent WAV lets Safari unlock the idle slot inside the user tap
// without fetching another track up front
const SILENT_AUDIO =
  'data:audio/wav;base64,UklGRiYAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQIAAAAAAA=='

function canSeekTo(audio: HTMLAudioElement, target: number): boolean {
  const { seekable } = audio

  if (!seekable) {
    return audio.readyState >= 1
  }

  for (let i = 0; i < seekable.length; i++) {
    if (seekable.start(i) <= target && target <= seekable.end(i)) {
      return true
    }
  }

  return false
}

export function createStoryMusicController({
  createAudio = () => new Audio(),
  onBlocked,
  onFailed,
  onEnded = () => {},
  onPlay = () => showAppInNowPlaying(),
  onDispose = clearNowPlaying,
}: StoryMusicControllerOptions): StoryMusicController {
  const slots: Player[] = []
  const positions = new Map<string, number>()

  let useOrder = 0
  let desiredUrl: string | null = null
  let desiredPlaying = false
  let desiredLoop = true

  // A track that ended starts again from the beginning
  function savePosition(player: Player) {
    if (
      player.url &&
      !player.audio.ended &&
      Number.isFinite(player.audio.currentTime) &&
      player.audio.currentTime > 0
    ) {
      positions.set(player.url, player.audio.currentTime)
    }
  }

  function cancelHandoff(player: Player) {
    player.handoffListeners?.abort()
    player.handoffListeners = null

    if (player.handoffTimer) {
      clearTimeout(player.handoffTimer)
      player.handoffTimer = null
    }
  }

  function ensureSlots(): Player[] {
    if (slots.length > 0) {
      return slots
    }

    for (let i = 0; i < SLOT_COUNT; i++) {
      const audio = createAudio()
      const listeners = new AbortController()
      const player: Player = {
        audio,
        url: null,
        fade: null,
        fadeTarget: null,
        listeners,
        loadListeners: null,
        handoffListeners: null,
        handoffTimer: null,
        isUnlocked: false,
        lastUsed: 0,
        playAttempt: 0,
      }

      audio.loop = true
      audio.preload = 'auto'
      audio.volume = 0
      // A missing theme song falls back to the next source
      audio.addEventListener(
        'error',
        () => {
          const failedUrl = player.url

          if (!failedUrl) {
            return
          }

          if (player.fade) {
            clearInterval(player.fade)
            player.fade = null
            player.fadeTarget = null
          }

          cancelHandoff(player)
          player.playAttempt++
          player.url = null
          player.loadListeners?.abort()
          player.loadListeners = null
          onFailed(failedUrl)
        },
        { signal: listeners.signal },
      )
      audio.addEventListener(
        'ended',
        () => {
          const endedUrl = player.url

          if (!endedUrl) {
            return
          }

          positions.delete(endedUrl)
          onEnded(endedUrl)
        },
        { signal: listeners.signal },
      )
      slots.push(player)
    }

    return slots
  }

  function loadTrack(player: Player, url: string) {
    savePosition(player)
    cancelHandoff(player)
    player.playAttempt++

    if (player.fade) {
      clearInterval(player.fade)
      player.fade = null
      player.fadeTarget = null
    }

    player.loadListeners?.abort()
    player.loadListeners = null

    if (!player.audio.paused) {
      player.audio.pause()
    }

    player.audio.volume = 0
    player.url = url
    player.audio.src = url

    const resumeAt = positions.get(url) ?? 0

    if (resumeAt > 0) {
      const loadListeners = new AbortController()

      let attempts = 0

      const clearSeekListeners = () => {
        loadListeners.abort()

        if (player.loadListeners === loadListeners) {
          player.loadListeners = null
        }
      }
      const trySeek = () => {
        if (player.url !== url) {
          clearSeekListeners()

          return
        }

        const duration = player.audio.duration

        if (Number.isFinite(duration) && resumeAt >= duration - 0.5) {
          clearSeekListeners()

          return
        }

        if (!player.audio.paused && player.audio.currentTime > 2) {
          clearSeekListeners()

          return
        }

        if (!canSeekTo(player.audio, resumeAt)) {
          attempts++

          if (attempts >= MAX_SEEK_ATTEMPTS) {
            clearSeekListeners()
          }

          return
        }

        try {
          player.audio.currentTime = resumeAt
        } catch {}

        if (Math.abs(player.audio.currentTime - resumeAt) <= 1) {
          clearSeekListeners()

          return
        }

        attempts++

        if (attempts >= MAX_SEEK_ATTEMPTS) {
          clearSeekListeners()
        }
      }

      player.loadListeners = loadListeners

      for (const event of [
        'loadedmetadata',
        'durationchange',
        'canplay',
        'progress',
      ]) {
        player.audio.addEventListener(event, trySeek, {
          signal: loadListeners.signal,
        })
      }

      if (player.audio.readyState >= 1) {
        trySeek()
      }
    }
  }

  function stopOtherSlots(keep: Player | null) {
    for (const slot of slots) {
      if (slot === keep) {
        continue
      }

      cancelHandoff(slot)

      if (shouldFadeOut(slot)) {
        slot.playAttempt++
        fadeTo(slot, 0, () => {
          savePosition(slot)
          slot.audio.pause()
        })
      }
    }
  }

  function startSlotPlay(
    player: Player,
    url: string,
    { forcePlay = false }: { forcePlay?: boolean } = {},
  ) {
    cancelHandoff(player)
    player.lastUsed = ++useOrder

    if (player.url !== url) {
      loadTrack(player, url)
    }

    player.audio.loop = desiredLoop
    onPlay(url)

    if (forcePlay || player.audio.paused) {
      const attempt = ++player.playAttempt

      Promise.resolve(player.audio.play()).catch((error: unknown) => {
        if (
          desiredPlaying &&
          desiredUrl === url &&
          player.url === url &&
          player.playAttempt === attempt &&
          error instanceof DOMException &&
          error.name === 'NotAllowedError'
        ) {
          onBlocked()
        }
      })
    }

    if (
      !(
        !player.audio.paused &&
        player.fade !== null &&
        player.fadeTarget === VOLUME
      )
    ) {
      fadeTo(player, VOLUME)
    }
  }

  function sync(current: string | null, isPlaying: boolean, loop = true) {
    desiredUrl = current
    desiredPlaying = isPlaying
    desiredLoop = loop

    if (!isPlaying || !current) {
      stopOtherSlots(null)

      return
    }

    const allSlots = ensureSlots()
    const existing = allSlots.find((slot) => slot.url === current)
    const hasOutgoing = allSlots.some(
      (slot) => slot.url !== current && !slot.audio.paused,
    )

    if (
      !hasOutgoing ||
      (existing && (!existing.audio.paused || existing.audio.readyState >= 2))
    ) {
      const player = pickPlayerSlot(allSlots, current)

      stopOtherSlots(player)
      startSlotPlay(player, current)

      return
    }

    const player = pickPlayerSlot(allSlots, current)

    for (const slot of allSlots) {
      if (slot !== player) {
        cancelHandoff(slot)
      }
    }

    if (player.url !== current) {
      cancelHandoff(player)
      loadTrack(player, current)
    }

    if (!player.handoffListeners) {
      const handoffListeners = new AbortController()
      const commit = () => {
        if (handoffListeners.signal.aborted) {
          return
        }

        cancelHandoff(player)

        if (
          desiredPlaying &&
          desiredUrl === current &&
          player.url === current
        ) {
          stopOtherSlots(player)
          startSlotPlay(player, current)
        }
      }

      player.handoffListeners = handoffListeners
      player.audio.addEventListener('canplay', commit, {
        once: true,
        signal: handoffListeners.signal,
      })
      player.handoffTimer = setTimeout(commit, HANDOFF_TIMEOUT_MS)

      if (player.audio.readyState >= 2) {
        commit()
      }
    }
  }

  function unlock(current: string | null, loop = desiredLoop) {
    const allSlots = ensureSlots()
    const active = current ? pickPlayerSlot(allSlots, current) : null
    const hasOtherPlaying = allSlots.some(
      (slot) => slot !== active && !slot.audio.paused,
    )

    for (const slot of allSlots) {
      if (slot === active && current) {
        slot.isUnlocked = true

        if (hasOtherPlaying && slot.handoffListeners) {
          Promise.resolve(slot.audio.play()).catch(() => {})
          slot.audio.pause()
        } else {
          desiredUrl = current
          desiredPlaying = true
          desiredLoop = loop
          startSlotPlay(slot, current, { forcePlay: true })
        }
      } else if (!slot.isUnlocked) {
        slot.isUnlocked = true

        if (!slot.url) {
          slot.audio.src = SILENT_AUDIO
        }

        Promise.resolve(slot.audio.play()).catch(() => {})
        slot.audio.pause()
      }
    }
  }

  function dispose() {
    desiredUrl = null
    desiredPlaying = false

    for (const player of slots) {
      const { audio, fade, listeners, loadListeners } = player

      cancelHandoff(player)
      player.playAttempt++

      if (fade) {
        clearInterval(fade)
      }

      loadListeners?.abort()
      // Emptying the source isn't the track failing
      listeners.abort()
      audio.pause()
      // Stops the download too
      audio.removeAttribute('src')
      audio.load()
    }

    slots.length = 0
    positions.clear()
    onDispose()
  }

  return {
    sync,
    unlock,
    dispose,
    getSlots: () => slots,
  }
}

// What plays: the first of the story's own sources that hasn't failed, else
// the backing playlist's next track, else the fallback. Backing tracks that
// ended are left for the next, and the playlist starts again once each has
// ended or failed.
export function chooseMusic(
  sources: readonly string[],
  backing: readonly string[],
  fallback: readonly string[],
  failed: readonly string[],
  played: readonly string[],
): { url: string | null; isBacking: boolean } {
  const own = sources.find((url) => !failed.includes(url))

  if (own) {
    return { url: own, isBacking: false }
  }

  const left = backing.filter((url) => !failed.includes(url))
  const next = left.find((url) => !played.includes(url)) ?? left[0]

  if (next) {
    return { url: next, isBacking: true }
  }

  return {
    url: fallback.find((url) => !failed.includes(url)) ?? null,
    isBacking: false,
  }
}

// The backing tracks that ended once this one has, cleared when none is left
// so the playlist wraps round
export function markPlayed(
  played: readonly string[],
  url: string,
  backing: readonly string[],
  failed: readonly string[],
): string[] {
  const next = played.includes(url) ? [...played] : [...played, url]

  return backing.every(
    (other) => next.includes(other) || failed.includes(other),
  )
    ? []
    : next
}

// The backing tracks still to come after the one playing, checked ahead so a
// missing preview is skipped before it's needed
export function getNextBacking(
  backing: readonly string[],
  played: readonly string[],
  failed: readonly string[],
  current: string | null,
): string[] {
  return backing.filter(
    (url) => url !== current && !played.includes(url) && !failed.includes(url),
  )
}

// Plays the first of the story's sources that loads, fading between tracks
// across a small pool of elements. Each track picks up where it left off.
const NO_UPCOMING: string[][] = []
const NO_MUSIC: string[] = []

export default function useStoryMusic({
  sources,
  backing = NO_MUSIC,
  fallback = NO_MUSIC,
  upcoming = NO_UPCOMING,
  isPlaying,
  onBlocked,
  getNowPlaying,
}: Options) {
  const controllerRef = useRef<StoryMusicController | null>(null)
  const onBlockedRef = useRef(onBlocked)
  const getNowPlayingRef = useRef(getNowPlaying)
  const [failed, setFailed] = useState<string[]>([])
  const [played, setPlayed] = useState<string[]>([])
  const listsRef = useRef({ backing, failed })
  const { url: current, isBacking } = chooseMusic(
    sources,
    backing,
    fallback,
    failed,
    played,
  )
  const loop = !isBacking

  useEffect(() => {
    onBlockedRef.current = onBlocked
    getNowPlayingRef.current = getNowPlaying
  }, [onBlocked, getNowPlaying])

  useEffect(() => {
    listsRef.current = { backing, failed }
  }, [backing, failed])

  const getController = useCallback(() => {
    controllerRef.current ??= createStoryMusicController({
      onBlocked: () => onBlockedRef.current(),
      onPlay: (url) => showAppInNowPlaying(getNowPlayingRef.current?.(url)),
      onFailed: (failedUrl) =>
        setFailed((prev) =>
          prev.includes(failedUrl) ? prev : [...prev, failedUrl],
        ),
      onEnded: (endedUrl) =>
        setPlayed((prev) =>
          markPlayed(
            prev,
            endedUrl,
            listsRef.current.backing,
            listsRef.current.failed,
          ),
        ),
    })

    return controllerRef.current
  }, [])
  // Called from the click that turns the sound on. Browsers only let audio
  // start on a click, and Safari remembers it per element, so every pool slot
  // is started here without fetching every track up front.
  const unlock = useCallback(() => {
    getController().unlock(current, loop)
  }, [current, loop, getController])

  // A playlist of one track starts it again once it ends
  useEffect(() => {
    getController().sync(current, isPlaying, loop)
  }, [current, isPlaying, loop, played, getController])

  const probedRef = useRef(new Map<string, boolean>())
  // The lists change identity on every render, so they're compared as text
  const upcomingKey = JSON.stringify([
    ...upcoming,
    getNextBacking(backing, played, failed, current),
  ])

  useEffect(() => {
    const lists = JSON.parse(upcomingKey) as string[][]
    const controller = new AbortController()
    const markFailed = (url: string) =>
      setFailed((prev) => (prev.includes(url) ? prev : [...prev, url]))

    for (const list of lists) {
      void probeSources(list, probedRef.current, controller.signal, markFailed)
    }

    return () => controller.abort()
  }, [upcomingKey])

  useEffect(() => {
    return () => {
      controllerRef.current?.dispose()
      controllerRef.current = null
    }
  }, [])

  return { unlock, current }
}

export function pickPlayerSlot<
  T extends Pick<Player, 'url' | 'audio' | 'fade' | 'lastUsed'>,
>(slots: T[], url: string): T {
  const existing = slots.find((slot) => slot.url === url)

  if (existing) {
    return existing
  }

  const unused = slots.find((slot) => slot.url === null)

  if (unused) {
    return unused
  }

  const idle = slots.filter((slot) => slot.audio.paused && !slot.fade)
  const candidates = idle.length ? idle : slots

  return candidates.reduce((best, slot) => {
    if (slot.lastUsed !== best.lastUsed) {
      return slot.lastUsed < best.lastUsed ? slot : best
    }

    return slot.audio.volume < best.audio.volume ? slot : best
  })
}

export function shouldFadeOut(player: Pick<Player, 'audio' | 'fade'>): boolean {
  return (
    !player.audio.paused ||
    !!player.fade ||
    (player.audio.volume > 0 && canControlVolume(player.audio))
  )
}

// iOS ignores writes to `audio.volume`, leaving it at 1
function canControlVolume(audio: HTMLAudioElement): boolean {
  const before = audio.volume
  const probe = before > 0.5 ? before - 0.01 : before + 0.01

  audio.volume = probe

  const changed = Math.abs(audio.volume - before) > 0.001

  audio.volume = before

  return changed
}

export function fadeTo(
  player: Pick<Player, 'audio' | 'fade'> & { fadeTarget?: number | null },
  target: number,
  onDone?: () => void,
) {
  if (player.fade) {
    clearInterval(player.fade)
    player.fade = null
    player.fadeTarget = null
  }

  const from = player.audio.volume

  if (Math.abs(from - target) < 0.001 || !canControlVolume(player.audio)) {
    player.audio.volume = target
    player.fadeTarget = null
    onDone?.()

    return
  }

  const start = performance.now()
  const fade = setInterval(() => {
    const progress = Math.min((performance.now() - start) / FADE_DURATION, 1)

    player.audio.volume = from + (target - from) * progress

    if (progress === 1) {
      clearInterval(fade)
      player.fade = null
      player.fadeTarget = null
      onDone?.()
    }
  }, FADE_STEP)

  player.fade = fade
  player.fadeTarget = target
}

// Asks for each source in turn until one answers, warming the server's
// lookups and marking the missing ones so playback skips them. What was
// learnt is kept in `known` for the next lists.
export async function probeSources(
  sources: string[],
  known: Map<string, boolean>,
  signal: AbortSignal,
  onMissing: (url: string) => void,
  request: typeof fetch = fetch,
): Promise<void> {
  for (const url of sources) {
    if (url.startsWith('data:')) {
      return
    }

    const isKnownOk = known.get(url)

    if (isKnownOk !== undefined) {
      if (isKnownOk) {
        return
      }

      continue
    }

    try {
      const res = await request(url, {
        headers: { Range: 'bytes=0-1' },
        signal,
      })

      await res.body?.cancel()

      if (res.ok) {
        known.set(url, true)

        return
      }

      if (res.status === 404) {
        known.set(url, false)
        onMissing(url)

        continue
      }

      // Anything else says nothing about the source
      return
    } catch {
      return
    }
  }
}
