import MediaItems from '@/components/MediaItem/MediaItems'
import { RewindStory } from '@/types/rewind'
import { FilmIcon } from '@heroicons/react/24/outline'
import { useTranslations } from 'next-intl'
import { isFavorite } from '../favorite'
import PreviousFavorite from '../PreviousFavorite'
import RewindCat from '../RewindCat'
import RewindStat from '../RewindStat'
import useCountdown from '../useCountdown'

export default function StoryMoviesTop({ userRewind, settings }: RewindStory) {
  const t = useTranslations('Rewind.Common')
  const { top } = userRewind.movies
  const shownFrom = useCountdown(top.length)

  return (
    <>
      <RewindStat noScale>
        <p className='mb-2'>
          {t.rich('topMovies', {
            top: (chunks) => (
              <RewindCat icon={<FilmIcon />}>{chunks}</RewindCat>
            ),
            count: top.length,
          })}
        </p>

        <div className='text-base leading-normal font-normal tracking-normal'>
          <MediaItems
            type='movie'
            items={top}
            mediaServer={userRewind.media_server}
            rows
            settings={settings}
            shownFrom={shownFrom}
          />
        </div>
      </RewindStat>
      {/* After the first place, as the movie story leaves it to this one */}
      {isFavorite(top[0]) && (
        <PreviousFavorite
          yearOverYear={userRewind.yearOverYear}
          type='movies'
          step={top.length}
        />
      )}
    </>
  )
}
