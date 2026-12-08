import fs from 'fs'
import os from 'os'
import path from 'path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { hasSeenRewind, markRewindSeen } from './rewindSeen'

let directory: string

function filePath() {
  return path.join(directory, 'config/rewind-seen.json')
}

beforeEach(() => {
  directory = fs.mkdtempSync(path.join(os.tmpdir(), 'rewindarr-seen-'))
  fs.mkdirSync(path.join(directory, 'config'))
  vi.spyOn(process, 'cwd').mockReturnValue(directory)
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

afterEach(() => {
  vi.restoreAllMocks()
  fs.rmSync(directory, { recursive: true, force: true })
})

describe('rewindSeen', () => {
  it('has nothing seen before the file is written', () => {
    expect(hasSeenRewind('1', '2024')).toBe(false)
    expect(console.error).not.toHaveBeenCalled()
  })

  it('remembers each user and edition on its own', async () => {
    expect(await markRewindSeen('1', '2024')).toBe(true)
    await markRewindSeen('1', '2024')
    await markRewindSeen('2', '2023-06-01')

    expect(hasSeenRewind('1', '2024')).toBe(true)
    expect(hasSeenRewind('1', '2025')).toBe(false)
    expect(hasSeenRewind('2', '2023-06-01')).toBe(true)
    expect(hasSeenRewind('2', '2024')).toBe(false)
    expect(JSON.parse(fs.readFileSync(filePath(), 'utf8'))).toEqual({
      '1': ['2024'],
      '2': ['2023-06-01'],
    })
  })

  it('starts over from a file it cannot read', async () => {
    fs.writeFileSync(filePath(), 'not json')

    expect(hasSeenRewind('1', '2024')).toBe(false)
    expect(console.error).toHaveBeenCalled()

    fs.writeFileSync(filePath(), JSON.stringify({ '1': '2024', '2': [3] }))

    expect(hasSeenRewind('1', '2024')).toBe(false)

    await markRewindSeen('1', '2024')

    expect(hasSeenRewind('1', '2024')).toBe(true)
  })

  it('says so when the file cannot be written', async () => {
    fs.rmSync(path.join(directory, 'config'), { recursive: true })

    expect(await markRewindSeen('1', '2024')).toBe(false)
    expect(hasSeenRewind('1', '2024')).toBe(false)
  })
})
