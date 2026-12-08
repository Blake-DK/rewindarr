'use server'

import { getAppSession } from '@/lib/viewAs'
import { markRewindSeen as saveRewindSeen } from '@/utils/rewindSeen'
import { getWriteUserId } from '@/utils/viewAs'

// A year, or the date the other periods start on, as `getRewindEdition`
// names them, so nothing else fills the file
const EDITION_PATTERN = /^\d{4}(-\d{2}-\d{2})?$/

// Only ever the signed-in viewer's own. An admin viewing the app as someone
// leaves their Rewind unseen, for them to play first.
export default async function markRewindSeen(edition: string): Promise<void> {
  const userId = getWriteUserId(await getAppSession())

  if (
    !userId ||
    typeof edition !== 'string' ||
    !EDITION_PATTERN.test(edition)
  ) {
    return
  }

  await saveRewindSeen(userId, edition)
}
