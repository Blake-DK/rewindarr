import { SourceUser } from '@/types/statsSource'
import { Session } from 'next-auth'
import { getRewindUserName } from './rewindUser'

// The user an admin views the app as. Set and cleared by server actions only.
export const VIEW_AS_COOKIE = 'viewAsUserId'

export type ViewAsUser = Pick<
  SourceUser,
  'user_id' | 'friendly_name' | 'username' | 'thumb' | 'user_thumb'
>

// While an admin views the app as someone, the session is that user's, with
// the admin who is really signed in kept beside it
export type AppSession = Session & {
  realUser?: Session['user']
}

// Whose the app is: the signed-in user's, or the user an admin views it as.
// The cookie only counts for an admin, and only for another user the stats
// source lists, the same ones the Rewind user picker shows.
export async function toAppSession(
  session: Session | null,
  viewAsUserId: string | undefined,
  getUsers: () => Promise<ViewAsUser[]>,
): Promise<AppSession | null> {
  if (
    !session?.user.isAdmin ||
    !viewAsUserId ||
    viewAsUserId === String(session.user.id)
  ) {
    return session
  }

  const users = await getUsers().catch(() => [])
  const user = users.find((u) => String(u.user_id) === viewAsUserId)

  if (!user) {
    return session
  }

  return {
    expires: session.expires,
    user: {
      id: viewAsUserId,
      name: getRewindUserName(user),
      image: user.user_thumb || user.thumb,
      isAdmin: false,
    },
    realUser: session.user,
  }
}

export function isViewingAs(session: AppSession | null | undefined): boolean {
  return !!session?.realUser
}

// The user a write is made for. An admin viewing the app as someone only
// looks, so nothing is saved for them, or for the admin in their place.
export function getWriteUserId(
  session: AppSession | null | undefined,
): string | null {
  if (!session || isViewingAs(session)) {
    return null
  }

  return String(session.user.id)
}
