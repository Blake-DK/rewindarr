import { MEDIA_ICONS } from '@/components/icons'
import MediaItems from '@/components/MediaItem/MediaItems'
import { RewindStory } from '@/types/rewind'
import { useTranslations } from 'next-intl'
import { isFavorite } from '../favorite'
import PreviousFavorite from '../PreviousFavorite'
import RewindCat from '../RewindCat'
import RewindStat from '../RewindStat'
import useCountdown from '../useCountdown'

export default function StoryShowsTop({ userRewind, settings }: RewindStory) {
  const t = useTranslations('Rewind.Common')
  const { top } = userRewind.shows
  const shownFrom = useCountdown(top.length)

  return (
    <>
      <RewindStat noScale>
        <p className='mb-2'>
          {t.rich('topShows', {
            top: (chunks) => (
              <RewindCat icon={<MEDIA_ICONS.show />}>{chunks}</RewindCat>
            ),
            count: top.length,
          })}
        </p>

        <div className='text-base leading-normal font-normal tracking-normal'>
          <MediaItems
            type='show'
            items={top}
            mediaServer={userRewind.media_server}
            rows
            settings={settings}
            shownFrom={shownFrom}
          />
        </div>
      </RewindStat>
      {/* After the first place, as the show story leaves it to this one */}
      {isFavorite(top[0]) && (
        <PreviousFavorite
          yearOverYear={userRewind.yearOverYear}
          type='shows'
          step={top.length}
        />
      )}
    </>
  )
}
