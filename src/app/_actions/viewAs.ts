'use server'

import { authOptions } from '@/lib/auth'
import { getRewindUserName } from '@/utils/rewindUser'
import { getActiveUsers } from '@/utils/statsSource'
import { VIEW_AS_COOKIE } from '@/utils/viewAs'
import { getServerSession } from 'next-auth'
import { cookies } from 'next/headers'

type ViewAsOption = {
  value: string
  label: string
  avatar?: string
}

// The users an admin can view the app as, the ones the Rewind user picker
// lists, other than themselves. Null for anyone else.
export async function getViewAsUsers(): Promise<ViewAsOption[] | null> {
  const session = await getServerSession(authOptions)

  if (!session?.user.isAdmin) {
    return null
  }

  const users = await getActiveUsers()

  return users
    .filter((user) => String(user.user_id) !== String(session.user.id))
    .map((user) => ({
      value: String(user.user_id),
      label: getRewindUserName(user),
      avatar: user.user_thumb || user.thumb,
    }))
}

// Only the admin who is really signed in can start it, and only as a user
// they could pick
export async function startViewAs(userId: string): Promise<boolean> {
  const users = await getViewAsUsers()

  if (
    !users ||
    typeof userId !== 'string' ||
    !users.some((user) => user.value === userId)
  ) {
    return false
  }

  const cookieStore = await cookies()

  // Until the browser closes, or the admin stops
  cookieStore.set(VIEW_AS_COOKIE, userId, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
  })

  return true
}

export async function stopViewAs(): Promise<void> {
  const cookieStore = await cookies()

  cookieStore.delete(VIEW_AS_COOKIE)
}
