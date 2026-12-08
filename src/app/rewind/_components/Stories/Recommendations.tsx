import { MEDIA_ICONS } from '@/components/icons'
import MediaItems from '@/components/MediaItem/MediaItems'
import { RewindStory } from '@/types/rewind'
import { getServerName } from '@/utils/mediaServerName'
import { FilmIcon, HandThumbUpIcon } from '@heroicons/react/24/outline'
import { useTranslations } from 'next-intl'
import RewindCat from '../RewindCat'
import RewindStat from '../RewindStat'

// Only the year, as there are no plays to count
const STATS = ['year']

// Titles like the viewer's favourites, waiting for them on the server
export default function StoryRecommendations({
  userRewind,
  settings,
}: RewindStory) {
  const t = useTranslations('Rewind.Recommendations')
  const recommendations = userRewind.recommendations

  if (!recommendations) {
    return null
  }

  const { shows, movies } = recommendations

  return (
    <>
      <RewindStat>
        <p>
          {t.rich('intro', {
            enjoy: (chunks) => (
              <RewindCat icon={<HandThumbUpIcon />}>{chunks}</RewindCat>
            ),
            serverName: getServerName(settings),
          })}
        </p>
      </RewindStat>

      {shows.length > 0 && (
        <RewindStat step={1} noScale>
          <p className='mb-2'>
            {t.rich('shows', {
              shows: (chunks) => (
                <RewindCat icon={<MEDIA_ICONS.show />}>{chunks}</RewindCat>
              ),
            })}
          </p>
          <div className='text-base leading-normal font-normal tracking-normal'>
            <MediaItems
              type='show'
              items={shows}
              mediaServer={userRewind.media_server}
              rows
              settings={settings}
              isRanked={false}
              activeStats={STATS}
            />
          </div>
        </RewindStat>
      )}

      {movies.length > 0 && (
        <RewindStat step={shows.length > 0 ? 2 : 1} noScale>
          <p className='mb-2'>
            {t.rich('movies', {
              movies: (chunks) => (
                <RewindCat icon={<FilmIcon />}>{chunks}</RewindCat>
              ),
            })}
          </p>
          <div className='text-base leading-normal font-normal tracking-normal'>
            <MediaItems
              type='movie'
              items={movies}
              mediaServer={userRewind.media_server}
              rows
              settings={settings}
              isRanked={false}
              activeStats={STATS}
            />
          </div>
        </RewindStat>
      )}
    </>
  )
}
