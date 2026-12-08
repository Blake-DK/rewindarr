'use client'

import CardWrapper from '@/app/_components/CardWrapper'
import { isRewindPage } from '@/utils/rewindView'
import { useSearchParams } from 'next/navigation'
import { ReactNode } from 'react'

type Props = {
  isSignedIn: boolean
  // Over the page
  header: ReactNode
  // Over the stories: the pickers and the way out
  controls: ReactNode
  children: ReactNode
}

// The viewer's own Rewind as a page sits in the app like any other page. The
// player fills the browser window instead, with nothing of the app around
// it. The address tells them apart before the Rewind is read, so its loading
// state already shows in the right one.
export default function RewindFrame({
  isSignedIn,
  header,
  controls,
  children,
}: Props) {
  const searchParams = useSearchParams()

  if (isRewindPage(searchParams, isSignedIn)) {
    return (
      <div className='page-width-wide flex flex-1 flex-col'>
        {header}
        {children}
      </div>
    )
  }

  return (
    <CardWrapper className='rewind-player'>
      {/* Clear of the progress bar's tap areas, which reach above it. It
          stays above the touch intro, so the way out does too. */}
      <div
        data-own-controls
        className='relative z-40 mb-6 flex min-h-10 items-center gap-3'
      >
        {controls}
      </div>
      {children}
    </CardWrapper>
  )
}
