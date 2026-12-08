'use server'

import { getAppSession } from '@/lib/viewAs'
import getSettings from '@/utils/getSettings'
import { recordRewindOpen as saveRewindOpen } from '@/utils/rewindOpens'
import { isRewindShareKey } from '@/utils/rewindShare'

// As `getRewindEdition` names them, so nothing else fills the file
const EDITION_PATTERN = /^\d{4}(-\d{2}-\d{2})?$/

// A shared link played, or reached its end. Only counted for the user it's
// for, or anyone not signed in, so an admin checking a link isn't counted.
export default async function recordRewindOpen(
  userId: string,
  key: string,
  edition: string,
  kind: 'opened' | 'finished',
): Promise<void> {
  const session = await getAppSession()

  if (
    (kind !== 'opened' && kind !== 'finished') ||
    typeof edition !== 'string' ||
    !EDITION_PATTERN.test(edition) ||
    !isRewindShareKey(getSettings(), userId, key) ||
    (session && String(session.user.id) !== userId)
  ) {
    return
  }

  await saveRewindOpen(userId, edition, kind)
}
