import MediaItems from '@/components/MediaItem/MediaItems'
import { RewindStory } from '@/types/rewind'
import { getServerName } from '@/utils/mediaServerName'
import { MusicalNoteIcon } from '@heroicons/react/24/outline'
import { useTranslations } from 'next-intl'
import { ReactNode } from 'react'
import RewindCat from '../RewindCat'
import RewindStat from '../RewindStat'
import { DISCOVER_ARTISTS_STEP } from '../storyMusic'

const stat = (chunks: ReactNode) => (
  <span className='rewind-stat'>{chunks}</span>
)

// For a viewer who played no music: what the server has to listen to
export default function StoryAudioDiscover({
  userRewind,
  settings,
}: RewindStory) {
  const t = useTranslations('Rewind.AudioDiscover')
  const discover = userRewind.audioDiscover

  if (!discover) {
    return null
  }

  const { counts, artists, isAllTime } = discover

  return (
    <>
      <RewindStat>
        <p>
          {t.rich('noData', {
            audio: (chunks) => (
              <RewindCat icon={<MusicalNoteIcon />}>{chunks}</RewindCat>
            ),
            serverName: getServerName(settings),
          })}
        </p>
      </RewindStat>

      {counts.tracks > 0 && (
        <RewindStat step={1}>
          <p>
            {counts.artists !== null && counts.albums !== null
              ? t.rich('counts', {
                  artists: counts.artists,
                  albums: counts.albums,
                  tracks: counts.tracks,
                  stat,
                })
              : t.rich('tracks', { tracks: counts.tracks, stat })}
          </p>
        </RewindStat>
      )}

      {artists.length > 0 && (
        <RewindStat step={DISCOVER_ARTISTS_STEP} noScale>
          <p className='mb-2'>
            {t(isAllTime ? 'artistsAllTime' : 'artists', {
              count: artists.length,
            })}
          </p>

          <div className='text-base leading-normal font-normal tracking-normal'>
            <MediaItems
              type='artist'
              items={artists}
              mediaServer={userRewind.media_server}
              rows
              settings={settings}
            />
          </div>
        </RewindStat>
      )}
    </>
  )
}
