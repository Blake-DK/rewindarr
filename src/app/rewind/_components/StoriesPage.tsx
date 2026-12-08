'use client'

import Avatar from '@/components/Avatar'
import Loader from '@/components/Loader'
import { RewindUser } from '@/types/rewind'
import { ArrowPathIcon } from '@heroicons/react/24/outline'
import clsx from 'clsx'
import { MotionConfig } from 'motion/react'
import { useTranslations } from 'next-intl'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useCallback } from 'react'
import {
  Story,
  StoryRestartContext,
  StoryStep,
  StoryStepContext,
} from './Stories'
import StoryBackdrop from './StoryBackdrop'
import { getPageStories, isWidePageStory } from './storySections'

type Props = {
  stories: Story[]
  user: RewindUser
  // The edition's, null for the other periods
  year: number | null
  // The story player, which always plays
  replayHref: string
}

const NO_ART: string[] = []
// Every statement shows at once, so none needs a step to move to
const PAGE_STEP: StoryStep = {
  step: Infinity,
  registerStep: () => () => {},
  isPageView: true,
}

// The viewer's Rewind as one page: every story the player shows, in its
// order and in full, each in a card of its own. The stories that open and
// close the player are left out, as the header stands in for them.
export default function StoriesPage({
  stories,
  user,
  year,
  replayHref,
}: Props) {
  const t = useTranslations('Rewind')
  const tCommon = useTranslations('Common')
  const router = useRouter()
  const replay = useCallback(
    () => router.push(replayHref),
    [router, replayHref],
  )

  return (
    <MotionConfig reducedMotion='user'>
      <div className='flex flex-col gap-6'>
        <div className='flex flex-wrap items-center gap-4'>
          <div className='relative size-14 shrink-0 overflow-hidden rounded-full sm:size-16'>
            <Avatar
              src={user.image}
              name={user.name}
              alt={tCommon('profilePictureAlt', { name: user.name })}
              sizes='4rem'
              preload
            />
          </div>
          <h2 className='min-w-0 flex-1 text-2xl font-semibold tracking-tight [overflow-wrap:anywhere] sm:text-3xl'>
            {year === null
              ? t('pageTitle', { name: user.name })
              : t('pageTitleEdition', { name: user.name, year: String(year) })}
          </h2>
          <Link href={replayHref} className='button shrink-0'>
            <ArrowPathIcon className='size-5' />
            {t('replay')}
          </Link>
        </div>
        <StoryRestartContext value={replay}>
          <StoryStepContext value={PAGE_STEP}>
            <div className='grid gap-4 xl:grid-cols-2'>
              {getPageStories(stories).map((story) => (
                <section
                  key={story.id}
                  className={clsx(
                    'glass-sheet isolate overflow-hidden sm:p-6',
                    isWidePageStory(story.id) && 'xl:col-span-2',
                  )}
                >
                  {/* Its art behind it, as in the player, but fainter */}
                  <StoryBackdrop srcs={story.art ?? NO_ART} nextSrcs={NO_ART} />
                  <div
                    aria-hidden='true'
                    className='pointer-events-none absolute inset-0 -z-10 bg-black/40'
                  />
                  {story.type === 'component' ? (
                    story.component()
                  ) : (
                    <div className='flex justify-center py-8'>
                      <Loader />
                    </div>
                  )}
                </section>
              ))}
            </div>
          </StoryStepContext>
        </StoryRestartContext>
      </div>
    </MotionConfig>
  )
}
