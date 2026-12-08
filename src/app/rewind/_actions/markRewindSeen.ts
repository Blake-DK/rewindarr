'use server'

import { authOptions } from '@/lib/auth'
import { markRewindSeen as saveRewindSeen } from '@/utils/rewindSeen'
import { getServerSession } from 'next-auth'

// A year, or the date the other periods start on, as `getRewindEdition`
// names them, so nothing else fills the file
const EDITION_PATTERN = /^\d{4}(-\d{2}-\d{2})?$/

// Only ever the signed-in viewer's own
export default async function markRewindSeen(edition: string): Promise<void> {
  const session = await getServerSession(authOptions)

  if (
    !session ||
    typeof edition !== 'string' ||
    !EDITION_PATTERN.test(edition)
  ) {
    return
  }

  await saveRewindSeen(String(session.user.id), edition)
}
