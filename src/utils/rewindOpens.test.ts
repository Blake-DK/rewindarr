import fs from 'fs'
import os from 'os'
import path from 'path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getLatestOpen, readRewindOpens, recordRewindOpen } from './rewindOpens'

let directory: string

beforeEach(() => {
  directory = fs.mkdtempSync(path.join(os.tmpdir(), 'rewindarr-opens-'))
  fs.mkdirSync(path.join(directory, 'config'))
  vi.spyOn(process, 'cwd').mockReturnValue(directory)
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

afterEach(() => {
  vi.restoreAllMocks()
  fs.rmSync(directory, { recursive: true, force: true })
})

describe('rewindOpens', () => {
  it('has nothing before the file is written', () => {
    expect(readRewindOpens()).toEqual({})
    expect(console.error).not.toHaveBeenCalled()
  })

  it('counts opens and keeps the first finish, per user and edition', async () => {
    await Promise.all([
      recordRewindOpen('1', '2026', 'opened', 100),
      recordRewindOpen('1', '2026', 'opened', 200),
      recordRewindOpen('1', '2026', 'finished', 250),
      recordRewindOpen('1', '2026', 'finished', 300),
      recordRewindOpen('2', '2025', 'opened', 50),
    ])

    expect(readRewindOpens()).toEqual({
      '1': { '2026': { firstAt: 100, lastAt: 200, opens: 2, finishedAt: 250 } },
      '2': { '2025': { firstAt: 50, lastAt: 50, opens: 1, finishedAt: null } },
    })
  })

  it('picks the edition opened last', async () => {
    await recordRewindOpen('1', '2025', 'opened', 100)
    await recordRewindOpen('1', '2026', 'opened', 300)
    await recordRewindOpen('1', '2025', 'opened', 200)

    expect(getLatestOpen(readRewindOpens(), '1')?.lastAt).toBe(300)
    expect(getLatestOpen(readRewindOpens(), '2')).toBeNull()
  })
})
