'use client'

import HeaderControls from '@/app/_components/HeaderControls'
import { getRewindViewHref } from '@/utils/rewindView'
import { XMarkIcon } from '@heroicons/react/24/outline'
import { useTranslations } from 'next-intl'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'

type Props = {
  // Rewind is then the home page, so there's no home to go back to
  isHome: boolean
  // A Rewind without anyone named in the address is then the viewer's own
  isSignedIn: boolean
}

// The way out on phones. The viewer's own stories close to their Rewind as
// one page, which the address names, and the rest close to the home page.
export default function RewindClose({ isHome, isSignedIn }: Props) {
  const t = useTranslations('Rewind')
  const searchParams = useSearchParams()
  const isOwnStories =
    isSignedIn &&
    !searchParams.has('userId') &&
    !searchParams.has('key') &&
    searchParams.get('view') !== 'page'

  if (isHome && !isOwnStories) {
    return <HeaderControls className='ml-auto shrink-0' />
  }

  return (
    <Link
      href={
        isOwnStories ? getRewindViewHref('page', searchParams.get('year')) : '/'
      }
      className='icon-button icon-button--glass ml-auto shrink-0'
      aria-label={t('close')}
    >
      <XMarkIcon />
    </Link>
  )
}
