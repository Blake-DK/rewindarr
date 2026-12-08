import { afterEach, describe, expect, it, vi } from 'vitest'
import getVersion from './getVersion'

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('getVersion', () => {
  it('names a release build stable', () => {
    vi.stubEnv('NEXT_PUBLIC_VERSION_TAG', '5.19.0')

    expect(getVersion()).toEqual({
      currentVersion: 'v5.19.0',
      channel: 'stable',
    })
  })

  it('names develop and commit builds develop', () => {
    vi.stubEnv('NEXT_PUBLIC_VERSION_TAG', '5.3.0-develop.18')

    expect(getVersion().channel).toBe('develop')

    const sha = 'a'.repeat(40)

    vi.stubEnv('NEXT_PUBLIC_VERSION_TAG', sha)

    expect(getVersion()).toEqual({ currentVersion: sha, channel: 'develop' })
  })

  it('names a build without a tag local', () => {
    vi.stubEnv('NEXT_PUBLIC_VERSION_TAG', '')

    expect(getVersion()).toEqual({ currentVersion: 'local', channel: 'local' })
  })
})
