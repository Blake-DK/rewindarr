import { Version } from '@/types'

// The build's version. This fork builds its own images, so it doesn't check
// the original project's releases for updates.
export default function getVersion(): Version {
  // Read statically so Next.js inlines the build's tag. A container can carry
  // an older image's value in its env, which must not change the version.
  const tag = process.env.NEXT_PUBLIC_VERSION_TAG || ''
  const isSHA = /^[0-9a-f]{40}$/i.test(tag)
  const currentVersion = tag ? (isSHA ? tag : `v${tag}`) : 'local'
  const isDevelop = currentVersion.includes('develop')

  return {
    currentVersion,
    channel: tag ? (isDevelop || isSHA ? 'develop' : 'stable') : 'local',
  }
}
