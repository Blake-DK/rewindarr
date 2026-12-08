import AppIcon from '@/components/AppIcon'
import Avatar from '@/components/Avatar'
import FadeInImage from '@/components/FadeInImage'
import { APP_NAME } from '@/utils/constants'
import clsx from 'clsx'
import { Ref, useState } from 'react'
import { RewindSummary } from './useRewindSummary'

type Props = {
  summary: RewindSummary
  ref?: Ref<HTMLDivElement>
}

// Plex gold, which the picture fades into
const FADE =
  'linear-gradient(to bottom, rgb(229 160 13 / 0%) 30%, rgb(229 160 13 / 80%) 72%, rgb(229 160 13) 96%)'
// Stands in for a picture: light from one corner, shade from the other and
// fine stripes
const PATTERN = [
  'radial-gradient(70% 60% at 85% 5%, rgb(255 255 255 / 40%), transparent 70%)',
  'radial-gradient(80% 70% at 0% 45%, rgb(120 53 15 / 50%), transparent 70%)',
  'repeating-linear-gradient(135deg, rgb(0 0 0 / 7%) 0 2px, transparent 2px 16px)',
].join(', ')

type HeroProps = {
  heroes: RewindSummary['card']['heroes']
}

// The top title's backdrop, or its poster blurred to fill the width. Tried in
// turn, and the pattern shows without any that load.
function Hero({ heroes }: HeroProps) {
  const [failedSrcs, setFailedSrcs] = useState<string[]>([])
  const hero = heroes.find(({ src }) => !failedSrcs.includes(src))

  return (
    <div
      className='absolute inset-x-0 top-0 h-76 overflow-hidden'
      style={hero ? undefined : { backgroundImage: PATTERN }}
    >
      {hero && (
        <FadeInImage
          isInstant
          preload
          src={hero.src}
          alt=''
          sizes='67.5rem'
          className={clsx(
            'object-cover',
            hero.isBackdrop ? 'object-center' : 'scale-125 object-top blur-lg',
          )}
          onError={() => setFailedSrcs((failed) => [...failed, hero.src])}
        />
      )}
      <div className='absolute inset-0' style={{ backgroundImage: FADE }} />
    </div>
  )
}

// The summary as a phone-shaped card for a story: 360 × 640 here, three times
// that once saved. Its pictures load right away, so one that's missing has
// fallen back before it's drawn. Edges are borders and there are no shadows,
// as Safari draws no rings and breaks shadows in the saved image. Each box
// keeps its width once drawn, so text that could wrap is cut off instead.
export default function SummaryImage({ summary, ref }: Props) {
  const { heroes, lists, stats } = summary.card
  const [total, ...extras] = stats

  return (
    <div
      ref={ref}
      className='bg-plex relative flex h-160 w-90 flex-col overflow-hidden px-6 pt-36 pb-5 text-left text-base leading-normal font-normal tracking-normal text-neutral-950'
    >
      <Hero heroes={heroes} />

      <div className='relative'>
        <div className='flex items-center gap-2'>
          <div className='relative size-7 shrink-0 overflow-hidden rounded-full border-2 border-neutral-950'>
            <Avatar
              src={summary.image}
              name={summary.name}
              sizes='6rem'
              preload
              isInstant
            />
          </div>
          {/* Wraps rather than cut off the period, which stays whole */}
          <p className='line-clamp-2 min-w-0 flex-1 text-xs leading-tight font-bold tracking-wide [overflow-wrap:anywhere] uppercase'>
            {summary.title}
          </p>
        </div>
        <p className='mt-1.5 line-clamp-2 text-4xl leading-none font-black tracking-tight [overflow-wrap:anywhere]'>
          {summary.name}
        </p>
      </div>

      {lists.length > 0 && (
        <div
          className={clsx(
            'relative mt-5 grid gap-4',
            lists.length > 1 && 'grid-cols-2',
          )}
        >
          {lists.map(({ type, label, items }) => (
            <div key={type} className='min-w-0'>
              <p className='truncate text-[0.6875rem] font-bold tracking-wide uppercase'>
                {label}
              </p>
              <ol className='mt-1'>
                {items.map((item, index) => (
                  <li
                    key={`${item.rating_key}-${index}`}
                    className='flex h-6 items-baseline gap-2'
                  >
                    <span className='w-4 shrink-0 text-xl leading-6 font-black tabular-nums'>
                      {index + 1}
                    </span>
                    <span className='min-w-0 truncate text-sm leading-6 font-semibold'>
                      {item.title}
                    </span>
                  </li>
                ))}
              </ol>
            </div>
          ))}
        </div>
      )}

      {/* Black on gold, so the numbers stand out in Plex gold */}
      <dl className='relative mt-auto grid grid-cols-2 gap-x-4 gap-y-3 rounded-2xl border border-neutral-950 bg-neutral-950 p-4 text-white'>
        {total && (
          <div className='col-span-2 min-w-0'>
            <dt className='truncate text-[0.6875rem] font-semibold tracking-wide text-white/60 uppercase'>
              {total.label}
            </dt>
            <dd className='text-plex truncate text-3xl leading-tight font-black'>
              {total.value}
            </dd>
          </div>
        )}
        {extras.map(({ key, label, value, Icon }, index) => (
          <div
            key={key}
            className={clsx(
              'min-w-0',
              // An odd one out takes the whole row
              index === extras.length - 1 &&
                extras.length % 2 === 1 &&
                'col-span-2',
            )}
          >
            <dt className='truncate text-[0.6875rem] font-semibold tracking-wide text-white/60 uppercase'>
              {label}
            </dt>
            <dd className='flex items-center gap-1.5 text-base leading-6 font-extrabold'>
              <Icon className='text-plex size-4 shrink-0' aria-hidden />
              <span className='truncate'>{value}</span>
            </dd>
          </div>
        ))}
      </dl>

      <p className='relative mt-3 flex items-center justify-center gap-1.5 text-xs font-bold'>
        <AppIcon className='size-4' preload />
        {APP_NAME}
      </p>
    </div>
  )
}
