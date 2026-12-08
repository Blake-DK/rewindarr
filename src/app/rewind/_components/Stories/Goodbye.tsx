import { RewindStory } from '@/types/rewind'
import { getViewer, hasRewindPlays, startsOnRewind } from '@/utils/helpers'
import { getServerName } from '@/utils/mediaServerName'
import {
  ArrowPathIcon,
  ArrowRightEndOnRectangleIcon,
  FilmIcon,
  HomeIcon,
  MusicalNoteIcon,
  NewspaperIcon,
  PlayCircleIcon,
} from '@heroicons/react/24/outline'
import { useSession } from 'next-auth/react'
import { useTranslations } from 'next-intl'
import Link from 'next/link'
import { useContext, useEffect } from 'react'
import RewindCat from '../RewindCat'
import RewindStat from '../RewindStat'
import {
  RewindFinishedContext,
  RewindPageContext,
  StoryRestartContext,
} from '../Stories'

function getJourneyKey(
  hasMovies: boolean,
  hasShows: boolean,
  hasAudio: boolean,
) {
  if (hasMovies && hasShows && hasAudio) {
    return 'moviesShowsAudio'
  }

  if (hasMovies && hasShows) {
    return 'moviesShows'
  }

  if (hasMovies && hasAudio) {
    return 'moviesAudio'
  }

  if (hasShows && hasAudio) {
    return 'showsAudio'
  }

  if (hasMovies) {
    return 'movies'
  }

  if (hasShows) {
    return 'shows'
  }

  if (hasAudio) {
    return 'audio'
  }

  return 'none'
}

export default function StoryGoodbye({ userRewind, settings }: RewindStory) {
  const t = useTranslations('Rewind.Goodbye')
  const restart = useContext(StoryRestartContext)
  const pageHref = useContext(RewindPageContext)
  const markFinished = useContext(RewindFinishedContext)
  const hasPlays = hasRewindPlays(userRewind)
  const { data: session, status } = useSession()
  // Opened from a shared link without signing in
  const isSignedOut = status === 'unauthenticated'
  // Home would only lead back here
  const isHome = startsOnRewind(settings, getViewer(session ?? null))

  useEffect(() => {
    markFinished()
  }, [markFinished])

  return (
    <>
      <RewindStat>
        <p>
          {t.rich('thanks', {
            // Named after the server only when the admin gave it a name, as
            // in the welcome
            serverName: settings.general.serverName,
            hasServerName: String(!!settings.general.serverName),
            user: (chunks) => <span className='rewind-cat'>{chunks}</span>,
            userValue: userRewind.user.name,
          })}
        </p>
      </RewindStat>
      <RewindStat step={1}>
        {hasPlays ? (
          <p>
            {t.rich(
              `journey.${getJourneyKey(
                !!userRewind.movies.duration,
                !!userRewind.shows.duration,
                !!userRewind.audio.duration,
              )}`,
              {
                movies: (chunks) => (
                  <RewindCat icon={<FilmIcon />}>{chunks}</RewindCat>
                ),
                shows: (chunks) => (
                  <RewindCat icon={<PlayCircleIcon />}>{chunks}</RewindCat>
                ),
                tracks: (chunks) => (
                  <RewindCat icon={<MusicalNoteIcon />}>{chunks}</RewindCat>
                ),
              },
            )}
          </p>
        ) : (
          <p>{t('sorry')}</p>
        )}
      </RewindStat>
      <RewindStat step={2}>
        <p>
          {hasPlays ? t('weWillBeBack') : t('weWillBeHere')}{' '}
          {t.rich('insightsAndStats', {
            insightsAndStats: (chunks) => (
              <span className='rewind-cat'>{chunks}</span>
            ),
          })}
        </p>
      </RewindStat>
      <RewindStat step={3} noScale>
        <p>{t('untilThen', { serverName: getServerName(settings) })}</p>
        {isSignedOut && (
          <p className='mt-4 text-base leading-normal font-normal tracking-normal text-neutral-300'>
            {t('signInForMore')}
          </p>
        )}
        {/* Next is disabled on the last story, so these lead on from it */}
        <div className='mt-8 flex flex-wrap gap-3 text-base leading-normal font-normal tracking-normal'>
          <button type='button' className='button' onClick={restart}>
            <ArrowPathIcon className='size-5' />
            {t('watchAgain')}
          </button>
          {/* The viewer's own Rewind goes on to it as one page */}
          {isSignedOut ? (
            <Link href='/' className='button button--glass'>
              <ArrowRightEndOnRectangleIcon className='size-5' />
              {t('signIn')}
            </Link>
          ) : pageHref ? (
            <Link href={pageHref} className='button button--glass'>
              <NewspaperIcon className='size-5' />
              {t('seePage')}
            </Link>
          ) : (
            !isHome && (
              <Link href='/' className='button button--glass'>
                <HomeIcon className='size-5' />
                {t('backToHome')}
              </Link>
            )
          )}
        </div>
      </RewindStat>
    </>
  )
}
