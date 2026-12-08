'use client'

import Loader from '@/components/Loader'
import { ArrowPathIcon } from '@heroicons/react/24/outline'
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

type Props = {
  stories: Story[]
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
// order and in full. On phones it scrolls inside the card, which fills the
// screen as the player does.
export default function StoriesPage({ stories, replayHref }: Props) {
  const t = useTranslations('Rewind')
  const router = useRouter()
  const replay = useCallback(
    () => router.push(replayHref),
    [router, replayHref],
  )

  return (
    <MotionConfig reducedMotion='user'>
      <div className='flex flex-col gap-4 max-sm:-mx-2 max-sm:min-h-0 max-sm:flex-1 max-sm:overflow-y-auto max-sm:overscroll-contain max-sm:px-2 max-sm:pb-2'>
        <Link href={replayHref} className='button self-start'>
          <ArrowPathIcon className='size-5' />
          {t('replay')}
        </Link>
        <StoryRestartContext value={replay}>
          <StoryStepContext value={PAGE_STEP}>
            {stories.map((story) => (
              // Its art behind it, as in the player
              <section
                key={story.id}
                className='relative isolate overflow-hidden rounded-3xl bg-white/5 p-5 sm:p-8'
              >
                <StoryBackdrop srcs={story.art ?? NO_ART} nextSrcs={NO_ART} />
                {story.type === 'component' ? (
                  story.component()
                ) : (
                  <div className='flex justify-center py-8'>
                    <Loader />
                  </div>
                )}
              </section>
            ))}
          </StoryStepContext>
        </StoryRestartContext>
      </div>
    </MotionConfig>
  )
}
