import fs from 'fs'
import path from 'path'
import { getErrorCode, replaceFile } from './files'

// The Rewinds each user has played, by user, as `getRewindEdition` names
// them, so each plays once wherever they open it
type SeenRewinds = Record<string, string[]>

function getFilePath(): string {
  return path.join(process.cwd(), 'config/rewind-seen.json')
}

function readSeen(): SeenRewinds {
  try {
    const data: unknown = JSON.parse(fs.readFileSync(getFilePath(), 'utf8'))

    if (typeof data !== 'object' || data === null || Array.isArray(data)) {
      return {}
    }

    // Anything else in it is left out rather than trusted
    return Object.fromEntries(
      Object.entries(data).filter(
        (entry): entry is [string, string[]] =>
          Array.isArray(entry[1]) &&
          entry[1].every((edition) => typeof edition === 'string'),
      ),
    )
  } catch (error) {
    if (getErrorCode(error) !== 'ENOENT') {
      console.error("[REWIND] - Couldn't read the played Rewinds!", error)
    }

    return {}
  }
}

export function hasSeenRewind(userId: string, edition: string): boolean {
  return readSeen()[userId]?.includes(edition) ?? false
}

// False when the file couldn't be written, so the Rewind plays again next
// time
export async function markRewindSeen(
  userId: string,
  edition: string,
): Promise<boolean> {
  const seen = readSeen()

  if (seen[userId]?.includes(edition)) {
    return true
  }

  seen[userId] = [...(seen[userId] ?? []), edition]

  try {
    await replaceFile(getFilePath(), JSON.stringify(seen, undefined, 2))

    return true
  } catch (error) {
    console.error("[REWIND] - Couldn't save the played Rewind!", error)

    return false
  }
}
