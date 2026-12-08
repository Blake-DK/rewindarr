import fs from 'fs'
import path from 'path'
import { getErrorCode, replaceFile } from './files'

// How a user's shared link was used for one edition, as times in ms
export type RewindOpen = {
  firstAt: number
  lastAt: number
  opens: number
  // When it first reached the last story
  finishedAt: number | null
}

export type RewindOpenKind = 'opened' | 'finished'

// By user, then by edition as `getRewindEdition` names them
type RewindOpens = Record<string, Record<string, RewindOpen>>

function getFilePath(): string {
  return path.join(process.cwd(), 'config/rewind-opens.json')
}

function isOpen(value: unknown): value is RewindOpen {
  if (typeof value !== 'object' || value === null) {
    return false
  }

  const open = value as Record<string, unknown>

  return (
    typeof open.firstAt === 'number' &&
    typeof open.lastAt === 'number' &&
    typeof open.opens === 'number' &&
    (open.finishedAt === null || typeof open.finishedAt === 'number')
  )
}

export function readRewindOpens(): RewindOpens {
  try {
    const data: unknown = JSON.parse(fs.readFileSync(getFilePath(), 'utf8'))

    if (typeof data !== 'object' || data === null || Array.isArray(data)) {
      return {}
    }

    // Anything else in it is left out rather than trusted
    return Object.fromEntries(
      Object.entries(data).flatMap(
        ([userId, editions]): [string, Record<string, RewindOpen>][] =>
          typeof editions === 'object' && editions !== null
            ? [
                [
                  userId,
                  Object.fromEntries(
                    Object.entries(editions).filter(
                      (entry): entry is [string, RewindOpen] =>
                        isOpen(entry[1]),
                    ),
                  ),
                ],
              ]
            : [],
      ),
    )
  } catch (error) {
    if (getErrorCode(error) !== 'ENOENT') {
      console.error("[REWIND] - Couldn't read the opened links!", error)
    }

    return {}
  }
}

// The user's latest edition that was opened, if any
export function getLatestOpen(
  opens: RewindOpens,
  userId: string,
): RewindOpen | null {
  const editions = Object.values(opens[userId] ?? {})

  return editions.reduce<RewindOpen | null>(
    (latest, open) => (!latest || open.lastAt > latest.lastAt ? open : latest),
    null,
  )
}

export function addRewindOpen(
  opens: RewindOpens,
  userId: string,
  edition: string,
  kind: RewindOpenKind,
  now: number,
): RewindOpens {
  const previous = opens[userId]?.[edition]
  const open: RewindOpen = previous
    ? { ...previous }
    : { firstAt: now, lastAt: now, opens: 0, finishedAt: null }

  if (kind === 'opened') {
    open.opens += 1
    open.lastAt = now
  } else {
    open.finishedAt ??= now
  }

  return { ...opens, [userId]: { ...opens[userId], [edition]: open } }
}

// One write at a time, so two opens at once don't lose one
let queue: Promise<void> = Promise.resolve()

export function recordRewindOpen(
  userId: string,
  edition: string,
  kind: RewindOpenKind,
  now = Date.now(),
): Promise<void> {
  queue = queue.then(async () => {
    try {
      const opens = addRewindOpen(readRewindOpens(), userId, edition, kind, now)

      await replaceFile(getFilePath(), JSON.stringify(opens, undefined, 2))
    } catch (error) {
      console.error("[REWIND] - Couldn't save the opened link!", error)
    }
  })

  return queue
}
