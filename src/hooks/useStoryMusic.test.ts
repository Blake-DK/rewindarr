import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  chooseMusic,
  createStoryMusicController,
  fadeTo,
  FADE_DURATION,
  getNextBacking,
  HANDOFF_TIMEOUT_MS,
  markPlayed,
  probeSources,
  pickPlayerSlot,
  shouldFadeOut,
} from './useStoryMusic'

type PlayBehavior = () => Promise<void>

class FakeAudio extends EventTarget {
  loop = false
  preload = ''
  paused = true
  ended = false
  readyState = 0
  currentTime = 0
  duration = 60
  seekableRanges: [number, number][] = [[0, 60]]
  playCalls = 0
  pauseCalls = 0
  loadCalls = 0
  removedAttributes: string[] = []
  nextPlay: PlayBehavior | null = null

  private _src = ''
  private _volume = 0
  private readonly readOnlyVolume: boolean

  constructor({ readOnlyVolume = false }: { readOnlyVolume?: boolean } = {}) {
    super()
    this.readOnlyVolume = readOnlyVolume
  }

  get src() {
    return this._src
  }

  set src(value: string) {
    this._src = value
    this.readyState = 0
    this.currentTime = 0
  }

  get volume() {
    return this.readOnlyVolume ? 1 : this._volume
  }

  set volume(value: number) {
    if (!this.readOnlyVolume) {
      this._volume = value
    }
  }

  get seekable(): TimeRanges {
    const ranges = this.seekableRanges

    return {
      length: ranges.length,
      start: (index: number) => ranges[index][0],
      end: (index: number) => ranges[index][1],
    } as TimeRanges
  }

  play() {
    this.playCalls++

    if (this.nextPlay) {
      const behavior = this.nextPlay

      this.nextPlay = null

      return behavior()
    }

    this.paused = false

    return Promise.resolve()
  }

  pause() {
    this.paused = true
    this.pauseCalls++
  }

  removeAttribute(name: string) {
    this.removedAttributes.push(name)

    if (name === 'src') {
      this.src = ''
    }
  }

  load() {
    this.loadCalls++
  }

  emit(type: string) {
    this.dispatchEvent(new Event(type))
  }
}

function makePlayer({
  url = null,
  volume = 0,
  paused = true,
  readOnlyVolume = false,
  fade = null,
  lastUsed = 0,
}: {
  url?: string | null
  volume?: number
  paused?: boolean
  readOnlyVolume?: boolean
  fade?: ReturnType<typeof setInterval> | null
  lastUsed?: number
} = {}) {
  const audio = {
    paused,
    pause: vi.fn(),
  } as unknown as HTMLAudioElement

  if (readOnlyVolume) {
    Object.defineProperty(audio, 'volume', {
      get: () => volume,
      set: () => {},
    })
  } else {
    audio.volume = volume
  }

  return {
    audio,
    url,
    fade,
    listeners: new AbortController(),
    lastUsed,
  }
}

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  vi.useRealTimers()
})

describe('shouldFadeOut', () => {
  it('skips already silent paused players without an active fade', () => {
    expect(shouldFadeOut(makePlayer({ volume: 0, paused: true }))).toBe(false)
    expect(shouldFadeOut(makePlayer({ volume: 0.7, paused: true }))).toBe(true)
    expect(shouldFadeOut(makePlayer({ volume: 0, paused: false }))).toBe(true)
  })

  it('skips paused players on iOS where volume stays read-only at 1', () => {
    expect(
      shouldFadeOut(
        makePlayer({ volume: 1, paused: true, readOnlyVolume: true }),
      ),
    ).toBe(false)
    expect(
      shouldFadeOut(
        makePlayer({ volume: 1, paused: false, readOnlyVolume: true }),
      ),
    ).toBe(true)
  })
})

describe('pickPlayerSlot', () => {
  it('reuses a slot already loaded with the same track', () => {
    const first = makePlayer({ url: 'track-a', lastUsed: 10 })
    const second = makePlayer({ url: null, lastUsed: 0 })

    expect(pickPlayerSlot([first, second], 'track-a')).toBe(first)
  })

  it('prefers an unused slot before evicting a loaded track', () => {
    const first = makePlayer({ url: 'track-a', lastUsed: 1 })
    const second = makePlayer({ url: null, lastUsed: 2 })

    expect(pickPlayerSlot([first, second], 'track-b')).toBe(second)
  })

  it('prefers the least recently used paused slot so the recent track stays warm', () => {
    const background = makePlayer({
      url: 'bg-track',
      paused: true,
      lastUsed: 5,
    })
    const olderTheme = makePlayer({
      url: 'old-theme',
      paused: true,
      lastUsed: 2,
    })

    expect(pickPlayerSlot([background, olderTheme], 'new-theme')).toBe(
      olderTheme,
    )
  })

  it('avoids active or fading slots when another idle slot exists', () => {
    const active = makePlayer({
      url: 'current',
      paused: false,
      lastUsed: 1,
    })
    const idle = makePlayer({
      url: 'previous',
      paused: true,
      lastUsed: 5,
    })

    expect(pickPlayerSlot([active, idle], 'next')).toBe(idle)
  })

  it('falls back to the least recently used slot during rapid crossfades', () => {
    const fadeA = setInterval(() => {}, 1000)
    const fadeB = setInterval(() => {}, 1000)
    const older = makePlayer({
      url: 'a',
      paused: false,
      fade: fadeA,
      lastUsed: 3,
      volume: 0.7,
    })
    const newer = makePlayer({
      url: 'b',
      paused: false,
      fade: fadeB,
      lastUsed: 4,
      volume: 0.2,
    })

    expect(pickPlayerSlot([older, newer], 'c')).toBe(older)

    clearInterval(fadeA)
    clearInterval(fadeB)
  })

  it('breaks equal lastUsed ties by lowest volume', () => {
    const louder = makePlayer({
      url: 'a',
      paused: false,
      lastUsed: 3,
      volume: 0.7,
    })
    const quieter = makePlayer({
      url: 'b',
      paused: false,
      lastUsed: 3,
      volume: 0.1,
    })

    expect(pickPlayerSlot([louder, quieter], 'c')).toBe(quieter)
  })
})

describe('fadeTo', () => {
  it('skips spawning a timer when already at the target volume', () => {
    const player = makePlayer({ volume: 0, paused: false })
    const onDone = vi.fn()

    fadeTo(player, 0, onDone)

    expect(player.fade).toBeNull()
    expect(vi.getTimerCount()).toBe(0)
    expect(onDone).toHaveBeenCalledTimes(1)
  })

  it('pauses immediately without a timer when volume is read-only (iOS Safari)', () => {
    const player = makePlayer({
      volume: 1,
      paused: false,
      readOnlyVolume: true,
    })
    const onDone = vi.fn(() => player.audio.pause())

    fadeTo(player, 0, onDone)

    expect(player.fade).toBeNull()
    expect(vi.getTimerCount()).toBe(0)
    expect(player.audio.pause).toHaveBeenCalledTimes(1)
  })

  it('fades smoothly over FADE_DURATION when volume is controllable', () => {
    const player = makePlayer({ volume: 0, paused: false })
    const onDone = vi.fn()

    fadeTo(player, 0.7, onDone)

    expect(player.fade).not.toBeNull()
    expect(vi.getTimerCount()).toBe(1)

    vi.advanceTimersByTime(FADE_DURATION / 2)
    expect(player.audio.volume).toBeGreaterThan(0)
    expect(player.audio.volume).toBeLessThan(0.7)
    expect(onDone).not.toHaveBeenCalled()

    vi.advanceTimersByTime(FADE_DURATION / 2)
    expect(player.audio.volume).toBe(0.7)
    expect(player.fade).toBeNull()
    expect(onDone).toHaveBeenCalledTimes(1)
  })
})

describe('createStoryMusicController', () => {
  function setup({ readOnlyVolume = true }: { readOnlyVolume?: boolean } = {}) {
    const created: FakeAudio[] = []
    const onBlocked = vi.fn()
    const onFailed = vi.fn()
    const onPlay = vi.fn()
    const onDispose = vi.fn()
    const onEnded = vi.fn()
    const controller = createStoryMusicController({
      createAudio: () => {
        const audio = new FakeAudio({ readOnlyVolume })

        created.push(audio)

        return audio as unknown as HTMLAudioElement
      },
      onBlocked,
      onFailed,
      onEnded,
      onPlay,
      onDispose,
    })

    return {
      controller,
      created,
      onBlocked,
      onFailed,
      onEnded,
      onPlay,
      onDispose,
    }
  }

  it('plays backing tracks once and the others on a loop', () => {
    const { controller, created } = setup()

    controller.sync('backing', true, false)

    const [slot0, slot1] = created

    expect(slot0.loop).toBe(false)

    controller.sync('theme', true)
    expect(slot1.loop).toBe(true)
    controller.dispose()
  })

  it('reports a backing track that ended and starts it again from the top', () => {
    const { controller, created, onEnded } = setup()

    controller.sync('a', true, false)

    const [slot0, slot1] = created

    slot0.readyState = 4
    slot0.currentTime = 30
    slot0.ended = true
    slot0.paused = true
    slot0.emit('ended')
    expect(onEnded).toHaveBeenCalledWith('a')

    // A playlist of one plays it again
    const playCalls = slot0.playCalls

    controller.sync('a', true, false)
    expect(slot0.playCalls).toBe(playCalls + 1)

    // Once it's been swapped out, it doesn't resume from its end
    slot0.currentTime = 30
    slot0.paused = true
    controller.sync('b', true, false)
    slot1.readyState = 4
    slot1.emit('canplay')
    controller.sync('c', true, false)
    expect(slot0.src).toBe('c')
    slot1.paused = true
    controller.sync('a', true, false)

    const again = created.find((slot) => slot.src === 'a') as FakeAudio

    again.readyState = 4
    again.emit('canplay')
    expect(again.currentTime).toBe(0)
    controller.dispose()
  })

  it('explicitly calls play() on a buffering active slot during unlock and ignores stale rejections', async () => {
    const { controller, created, onBlocked } = setup()

    let rejectFirstPlay!: (error: unknown) => void

    controller.sync('track-a', true)

    const [slot0, slot1] = created

    // Replace slot0's first play with a buffering pending promise where paused is already false
    slot0.paused = false
    slot0.playCalls = 0
    slot0.nextPlay = () =>
      new Promise((_, reject) => {
        rejectFirstPlay = reject
      })
    slot0.play().catch(() => {})
    expect(slot0.paused).toBe(false)

    // Gesture unlock must still call play() on active slot0 even while paused === false
    slot0.playCalls = 0
    controller.unlock('track-a')

    expect(slot0.playCalls).toBe(1)
    expect(slot1.src).toContain('data:audio/wav;base64,')
    expect(slot1.playCalls).toBe(1)
    expect(slot1.pauseCalls).toBe(1)

    // Wait-time stale NotAllowedError from before the gesture must not block playback
    controller.sync('track-b', true)
    slot1.readyState = 4
    slot1.emit('canplay')
    rejectFirstPlay(new DOMException('Blocked', 'NotAllowedError'))
    await Promise.resolve()

    expect(onBlocked).not.toHaveBeenCalled()
    controller.dispose()
  })

  it('keeps the outgoing track playing across a cold fallback chain and hands off on canplay', () => {
    const { controller, created, onFailed } = setup({ readOnlyVolume: true })

    controller.sync('bg', true)

    const [slot0, slot1] = created

    slot0.readyState = 4
    expect(slot0.paused).toBe(false)

    // Cold switch to theme-1 keeps bg playing
    controller.sync('theme-1', true)
    expect(slot0.paused).toBe(false)
    expect(slot1.src).toBe('theme-1')
    expect(slot1.paused).toBe(true)

    // theme-1 fails (404) -> bg stays playing uninterrupted
    slot1.emit('error')
    expect(onFailed).toHaveBeenCalledWith('theme-1')
    expect(slot0.paused).toBe(false)

    // Falling all the way back to bg keeps bg playing with zero pauses
    controller.sync('bg', true)
    expect(slot0.paused).toBe(false)
    expect(slot0.pauseCalls).toBe(0)

    // Switch to theme-2: bg keeps playing until theme-2 fires canplay
    controller.sync('theme-2', true)
    expect(slot0.paused).toBe(false)
    expect(slot1.src).toBe('theme-2')

    slot0.currentTime = 17
    slot1.readyState = 4
    slot1.emit('canplay')

    expect(slot0.paused).toBe(true)
    expect(slot1.paused).toBe(false)
    controller.dispose()
  })

  it('completes a cold handoff after timeout and cancels pending handoffs on mute or rapid return', () => {
    const { controller, created } = setup({ readOnlyVolume: true })

    controller.sync('track-a', true)

    const [slot0, slot1] = created

    slot0.readyState = 4

    // Rapid A -> B -> A cancels B's handoff
    controller.sync('track-b', true)
    expect(slot1.src).toBe('track-b')
    controller.sync('track-a', true)
    slot1.readyState = 4
    slot1.emit('canplay')
    vi.advanceTimersByTime(HANDOFF_TIMEOUT_MS)

    expect(slot0.paused).toBe(false)
    expect(slot1.paused).toBe(true)

    // Timeout hands off if canplay never arrives
    controller.sync('track-c', true)
    expect(slot0.paused).toBe(false)
    vi.advanceTimersByTime(HANDOFF_TIMEOUT_MS)
    expect(slot0.paused).toBe(true)
    expect(slot1.paused).toBe(false)

    // Warm track-a in slot0 hands off immediately
    controller.sync('track-a', true)
    expect(slot0.paused).toBe(false)
    expect(slot1.paused).toBe(true)

    // Muting during a pending cold handoff cancels it and pauses immediately on iOS
    controller.sync('track-d', true)
    expect(slot0.paused).toBe(false)
    expect(slot1.src).toBe('track-d')
    controller.sync('track-d', false)
    vi.advanceTimersByTime(HANDOFF_TIMEOUT_MS)
    expect(slot1.paused).toBe(true)
    expect(slot0.paused).toBe(true)
    controller.dispose()
  })

  it('retries restoring saved position after eviction until seekable covers the target', () => {
    const { controller, created } = setup({ readOnlyVolume: true })

    // Play A up to 24s
    controller.sync('a', true)

    const [slot0, slot1] = created

    slot0.readyState = 4
    slot0.currentTime = 24

    // Switch A -> B
    controller.sync('b', true)
    slot1.readyState = 4
    slot1.emit('canplay')
    expect(slot0.paused).toBe(true)

    // Switch B -> C (evicts older slot0 / 'a')
    controller.sync('c', true)
    slot0.readyState = 4
    slot0.emit('canplay')
    expect(slot0.src).toBe('c')

    // Return C -> A (evicts slot1 / 'b' and loads 'a' cold with empty seekable)
    slot1.seekableRanges = []
    slot1.readyState = 0
    slot1.currentTime = 0
    controller.sync('a', true)
    expect(slot1.src).toBe('a')

    // Metadata arrives before seekable range is available
    slot1.readyState = 1
    slot1.emit('loadedmetadata')
    expect(slot1.currentTime).toBe(0)

    // Partial buffer still short of 24s
    slot1.seekableRanges = [[0, 10]]
    slot1.emit('progress')
    expect(slot1.currentTime).toBe(0)

    // Range covers 24s on canplay -> restores saved position and hands off
    slot1.seekableRanges = [[0, 60]]
    slot1.readyState = 4
    slot1.emit('canplay')
    expect(slot1.currentTime).toBe(24)

    controller.dispose()
  })

  it('cancels pending seek listeners if the slot is reused for another track', () => {
    const { controller, created } = setup({ readOnlyVolume: true })

    controller.sync('a', true)

    const [slot0, slot1] = created

    slot0.readyState = 4
    slot0.currentTime = 18

    controller.sync('b', true)
    slot1.readyState = 4
    slot1.emit('canplay')

    controller.sync('c', true)
    slot0.readyState = 4
    slot0.emit('canplay')

    // Load 'a' cold on slot1, then immediately reuse slot1 for 'd' before 'a' becomes seekable
    slot1.seekableRanges = []
    slot1.readyState = 0
    controller.sync('a', true)
    expect(slot1.src).toBe('a')

    controller.sync('d', true)
    expect(slot1.src).toBe('d')
    slot1.seekableRanges = [[0, 60]]
    slot1.currentTime = 2
    slot1.readyState = 4
    slot1.emit('canplay')

    expect(slot1.currentTime).toBe(2)
    controller.dispose()
  })

  it('cleans up timers, sources, and slots on dispose so remounting starts fresh', () => {
    const { controller, created, onDispose } = setup({ readOnlyVolume: false })

    controller.sync('a', true)

    const [slot0, slot1] = created

    slot0.readyState = 4
    controller.sync('b', true)
    expect(vi.getTimerCount()).toBeGreaterThan(0)

    controller.dispose()

    expect(onDispose).toHaveBeenCalledTimes(1)
    expect(vi.getTimerCount()).toBe(0)
    expect(controller.getSlots()).toEqual([])
    expect(slot0.removedAttributes).toContain('src')
    expect(slot1.removedAttributes).toContain('src')
    expect(slot0.loadCalls).toBe(1)
    expect(slot1.loadCalls).toBe(1)

    // Remount / re-sync creates fresh slots
    controller.sync('a', true)
    expect(controller.getSlots()).toHaveLength(2)
    controller.dispose()
  })
})

describe('probeSources', () => {
  function answer(status: number) {
    return Promise.resolve(new Response(null, { status }))
  }

  it('marks missing sources and stops at the first that answers', async () => {
    const request = vi.fn((url: string) => answer(url === 'b' ? 206 : 404))
    const known = new Map<string, boolean>()
    const onMissing = vi.fn()

    await probeSources(
      ['a', 'b', 'c'],
      known,
      new AbortController().signal,
      onMissing,
      request as unknown as typeof fetch,
    )

    expect(request.mock.calls.map(([url]) => url)).toEqual(['a', 'b'])
    expect(onMissing).toHaveBeenCalledWith('a')
    expect(known).toEqual(
      new Map([
        ['a', false],
        ['b', true],
      ]),
    )
  })

  it('asks nothing again that it already knows', async () => {
    const request = vi.fn(() => answer(200))
    const known = new Map([
      ['a', false],
      ['b', true],
    ])

    await probeSources(
      ['a', 'b', 'c'],
      known,
      new AbortController().signal,
      vi.fn(),
      request as unknown as typeof fetch,
    )

    expect(request).not.toHaveBeenCalled()
  })

  it('stops without marking on an answer that says nothing', async () => {
    const request = vi.fn(() => answer(500))
    const onMissing = vi.fn()

    await probeSources(
      ['a', 'b'],
      new Map(),
      new AbortController().signal,
      onMissing,
      request as unknown as typeof fetch,
    )

    expect(request).toHaveBeenCalledTimes(1)
    expect(onMissing).not.toHaveBeenCalled()
  })
})

describe('chooseMusic', () => {
  it("plays the story's own music before the backing playlist", () => {
    expect(chooseMusic(['theme'], ['a', 'b'], ['track'], [], [])).toEqual({
      url: 'theme',
      isBacking: false,
    })
  })

  it('plays the backing playlist when the own music failed or there is none', () => {
    expect(chooseMusic(['theme'], ['a', 'b'], [], ['theme'], [])).toEqual({
      url: 'a',
      isBacking: true,
    })
    expect(chooseMusic([], ['a', 'b'], [], [], [])).toEqual({
      url: 'a',
      isBacking: true,
    })
  })

  it('moves on past backing tracks that ended or failed', () => {
    expect(chooseMusic([], ['a', 'b', 'c'], [], ['b'], ['a'])).toEqual({
      url: 'c',
      isBacking: true,
    })
  })

  it('starts the playlist again once every track has ended', () => {
    expect(chooseMusic([], ['a', 'b'], [], [], ['a', 'b'])).toEqual({
      url: 'a',
      isBacking: true,
    })
  })

  it('plays the fallback when nothing else can', () => {
    expect(
      chooseMusic(['theme'], ['a'], ['track'], ['theme', 'a'], []),
    ).toEqual({ url: 'track', isBacking: false })
    expect(chooseMusic([], [], [], [], [])).toEqual({
      url: null,
      isBacking: false,
    })
  })
})

describe('markPlayed', () => {
  it('adds the track that ended', () => {
    expect(markPlayed([], 'a', ['a', 'b', 'c'], [])).toEqual(['a'])
    expect(markPlayed(['a'], 'a', ['a', 'b', 'c'], [])).toEqual(['a'])
  })

  it('wraps round once every track has ended or failed', () => {
    expect(markPlayed(['a'], 'b', ['a', 'b', 'c'], ['c'])).toEqual([])
    expect(markPlayed([], 'a', ['a'], [])).toEqual([])
  })

  it('advances through the playlist and back to its start', () => {
    const backing = ['a', 'b', 'c']
    const order: (string | null)[] = []

    let played: string[] = []

    for (let i = 0; i < 4; i++) {
      const { url } = chooseMusic([], backing, [], [], played)

      order.push(url)
      played = markPlayed(played, url as string, backing, [])
    }

    expect(order).toEqual(['a', 'b', 'c', 'a'])
  })
})

describe('getNextBacking', () => {
  it('lists the tracks still to come after the one playing', () => {
    expect(getNextBacking(['a', 'b', 'c', 'd'], ['a'], ['c'], 'b')).toEqual([
      'd',
    ])
  })
})
