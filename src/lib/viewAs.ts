import { AppSession, toAppSession, VIEW_AS_COOKIE } from '@/utils/viewAs'
import { getServerSession } from 'next-auth'
import { cookies } from 'next/headers'
import { cache } from 'react'
import { authOptions } from './auth'

// Outside a request, such as a scheduled email, nobody views as anyone
async function getViewAsCookie(): Promise<string | undefined> {
  try {
    return (await cookies()).get(VIEW_AS_COOKIE)?.value
  } catch {
    return undefined
  }
}

// The session pages and reads go by: the signed-in user's, or while an admin
// views the app as someone, that user's, who is never an admin. Settings,
// admin checks and writes go by getServerSession, the real one.
export const getAppSession = cache(async (): Promise<AppSession | null> => {
  const session = await getServerSession(authOptions)

  if (!session?.user.isAdmin) {
    return session
  }

  // Imported here, as the stats source reads the session itself
  return toAppSession(session, await getViewAsCookie(), async () => {
    const { getActiveUsers } = await import('@/utils/statsSource')

    return getActiveUsers()
  })
})
