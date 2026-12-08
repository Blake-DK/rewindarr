'use client'

import usePrefersReducedMotion from '@/hooks/usePrefersReducedMotion'
import { animateRewindStat, instantTransition } from '@/utils/motion'
import clsx from 'clsx'
import { motion } from 'motion/react'
import { ReactNode, useContext, useEffect } from 'react'
import { StoryStepContext } from './Stories'

type Props = {
  children: ReactNode
  className?: string
  // Its place in the story, from 0. Statements with the same step show
  // together, and a gap is skipped.
  step?: number
  // Keeps its size when a later statement shows
  noScale?: boolean
  isAnimated?: boolean
}

export default function RewindStat({
  children,
  className,
  step = 0,
  noScale = false,
  isAnimated = true,
}: Props) {
  const {
    step: storyStep,
    registerStep,
    isPageView,
  } = useContext(StoryStepContext)
  const shouldReduceMotion = usePrefersReducedMotion()
  const isShown = storyStep >= step
  // Makes room for the statements after it, which the page has
  const isScaledDown = !noScale && !isPageView && storyStep > step

  // So the story controls can step to this statement
  useEffect(() => registerStep(step), [registerStep, step])

  return isShown ? (
    <motion.div
      // On phones the story scrolls, and WebKit there has left the old lines
      // of a statement that shrinks on screen. Asking for its own layer is
      // meant to keep them out.
      // The page reads as text, the key numbers standing out from it
      className={clsx(
        'mb-4 font-medium [overflow-wrap:anywhere] text-neutral-100 last-of-type:mb-0',
        isPageView
          ? 'text-lg leading-snug sm:text-xl [&_.rewind-stat]:text-[1.25em]'
          : 'text-3xl leading-tight tracking-tight max-sm:will-change-[opacity] sm:text-4xl',
        className,
      )}
      // So autoplay can measure what the step shows
      data-story-step={step}
      variants={isAnimated ? animateRewindStat : undefined}
      initial={shouldReduceMotion || isPageView ? false : 'hidden'}
      animate={isScaledDown ? ['show', 'scaleDown'] : ['show']}
      transition={shouldReduceMotion ? instantTransition : undefined}
      style={{ originX: 0, originY: '100%' }}
    >
      <div>{children}</div>
    </motion.div>
  ) : null
}
