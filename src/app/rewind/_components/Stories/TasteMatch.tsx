import Avatar from '@/components/Avatar'
import { RewindStory } from '@/types/rewind'
import { secondsToTime } from '@/utils/formatting'
import { getServerName } from '@/utils/mediaServerName'
import { UserIcon } from '@heroicons/react/24/outline'
import { useFormatter, useTranslations } from 'next-intl'
import RewindCat from '../RewindCat'
import RewindStat from '../RewindStat'

// The rest are counted
const SHOWN_SHOWS = 3

export default function StoryTasteMatch({ userRewind, settings }: RewindStory) {
  const t = useTranslations('Rewind.TasteMatch')
  const tRoot = useTranslations()
  const format = useFormatter()
  const match = userRewind.genres.match

  if (!match) {
    return null
  }

  const hasGenres = match.genres.length > 0
  const shows = match.sharedShows ?? []
  const shownShows = shows.slice(0, SHOWN_SHOWS)
  const moreShows = shows.length - shownShows.length
  const showsStep = hasGenres ? 3 : 2

  return (
    <>
      <RewindStat>
        <div className='relative mb-4 size-16 overflow-hidden rounded-full shadow-lg ring-1 shadow-black/40 ring-white/10 sm:size-20'>
          <Avatar src={match.image} name={match.name} sizes='5rem' preload />
        </div>
        <p>
          {t.rich('closest', {
            serverName: getServerName(settings),
            userValue: match.name,
            user: (chunks) => (
              <RewindCat icon={<UserIcon />}>{chunks}</RewindCat>
            ),
          })}
        </p>
      </RewindStat>

      <RewindStat step={1}>
        <p>
          {t.rich('score', {
            scoreValue: format.number(match.score, { style: 'percent' }),
            score: (chunks) => <span className='rewind-stat'>{chunks}</span>,
          })}
        </p>
      </RewindStat>

      {hasGenres && (
        <RewindStat step={2} noScale>
          <p>
            {t.rich('genres', {
              genresValue: format.list(match.genres, { type: 'conjunction' }),
              // An icon would end up apart from a list that wraps
              genres: (chunks) => <span className='rewind-cat'>{chunks}</span>,
            })}
          </p>
        </RewindStat>
      )}

      {shownShows.length > 0 && (
        <RewindStat step={showsStep} noScale>
          <p>
            {t.rich('shows', {
              showsValue: format.list(
                moreShows > 0
                  ? [...shownShows, t('moreShows', { count: moreShows })]
                  : shownShows,
                { type: 'conjunction' },
              ),
              shows: (chunks) => <span className='rewind-cat'>{chunks}</span>,
            })}
          </p>
        </RewindStat>
      )}

      {match.sharedDuration > 0 && (
        <RewindStat step={showsStep + 1}>
          <p>
            {t.rich('sharedTime', {
              durationValue: secondsToTime(match.sharedDuration, tRoot),
              duration: (chunks) => (
                <span className='rewind-stat'>{chunks}</span>
              ),
            })}
          </p>
        </RewindStat>
      )}
    </>
  )
}
