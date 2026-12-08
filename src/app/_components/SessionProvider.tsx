'use client'

import { AppSession, isViewingAs } from '@/utils/viewAs'
import { SessionProvider } from 'next-auth/react'
import { ReactNode } from 'react'

type Props = {
  children: ReactNode
  // From the server, so the first render already knows who is signed in
  session: AppSession | null
}

export default function SessionProviderWrapper({ children, session }: Props) {
  // Asked again, the session would be the admin's own while viewing as
  // someone, so it's kept to what the server rendered
  return (
    <SessionProvider
      session={session}
      refetchOnWindowFocus={!isViewingAs(session)}
    >
      {children}
    </SessionProvider>
  )
}
