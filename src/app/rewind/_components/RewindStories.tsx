'use client'

import usePromiseValue from '@/hooks/usePromiseValue'
import {
  RewindPeriod,
  RewindTotals,
  RewindUser,
  UserRewind,
} from '@/types/rewind'
import { PublicSettings } from '@/types/settings'
import { RewindStoryId } from '@/utils/constants'
import { hasRewindPlays } from '@/utils/helpers'
import { RewindView } from '@/utils/rewindView'
import { FC, useEffect } from 'react'
import markRewindSeen from '../_actions/markRewindSeen'
import { isTopLeftForCountdown } from './countdown'
import Snow from './Snow'
import Stories, { RewindPageContext, Story } from './Stories'
import StoryAudio from './Stories/Audio'
import StoryAudioDiscover from './Stories/AudioDiscover'
import StoryAudioTop from './Stories/AudioTop'
import StoryBiggestDay from './Stories/BiggestDay'
import StoryBinge from './Stories/Binge'
import StoryCollections from './Stories/Collections'
import StoryComfortWatch from './Stories/ComfortWatch'
import StoryDataStreamed from './Stories/DataStreamed'
import StoryDiscoveries from './Stories/Discoveries'
import StoryFirstPlay from './Stories/FirstPlay'
import StoryGoodbye from './Stories/Goodbye'
import StoryHabitsDay from './Stories/HabitsDay'
import StoryHabitsHour from './Stories/HabitsHour'
import StoryLibraries from './Stories/Libraries'
import StoryMonths from './Stories/Months'
import StoryMovies from './Stories/Movies'
import StoryMoviesActors from './Stories/MoviesActors'
import StoryMoviesDirectors from './Stories/MoviesDirectors'
import StoryMoviesGenres from './Stories/MoviesGenres'
import StoryMoviesTop from './Stories/MoviesTop'
import StoryOnlyYou from './Stories/OnlyYou'
import StoryPersonality from './Stories/Personality'
import StoryRecommendations from './Stories/Recommendations'
import StoryRequests from './Stories/Requests'
import StoryRequestsReach from './Stories/RequestsReach'
import StoryServerYear from './Stories/ServerYear'
import StoryShows from './Stories/Shows'
import StoryShowsActors from './Stories/ShowsActors'
import StoryShowsGenres from './Stories/ShowsGenres'
import StoryShowsTop from './Stories/ShowsTop'
import StorySummary from './Stories/Summary'
import StoryTasteMatch from './Stories/TasteMatch'
import StoryTimeTravel from './Stories/TimeTravel'
import StoryTotal from './Stories/Total'
import StoryUsersTop from './Stories/UsersTop'
import StoryWelcome from './Stories/Welcome'
import StoryYearOverYear from './Stories/YearOverYear'
import StoriesPage from './StoriesPage'
import { getStoryArt } from './storyArt'
import {
  BINGE_SHOW_STEP,
  DISCOVER_ARTISTS_STEP,
  getCountdownMusic,
  getFillerMusic,
  rotate,
  StepMusic,
  STORY_TITLES,
  TITLE_STEPS,
  TitleSlot,
  TOP_TITLE_STEP,
} from './storyMusic'
import { joinStorySections, removeHiddenStories } from './storySections'

// The soundtracks a story tries in turn
const STORY_SOUNDTRACKS = 4

type StoryComponent = {
  userRewind: UserRewind
  settings: PublicSettings
}

export type RewindThemes = {
  // The top shows' and top movies' theme songs, in their order, each best
  // first
  showThemes: string[][]
  movieThemes: string[][]
  // The theme songs of each top person's most watched title, in their order
  showActorThemes: string[][]
  movieActorThemes: string[][]
  directorThemes: string[][]
  // The binged show's theme songs, best first
  bingeThemes: string[]
  // Soundtracks from the viewer's top titles, for stories without their own
  soundtracks: string[]
  // The theme songs of the titles the other stories name, or an artist's
  // most played track
  titleThemes: Record<TitleSlot, string[]>
  // The viewer's most played track, from the media server or a preview of it
  topTrack: string[]
  // The top artists' most played tracks, in their order
  artistTracks: string[][]
  // The most played track of the first artist the music discovery suggests
  discoverTrack: string[]
}

// What the stories after the total show, which takes the longest to read
export type RewindData = {
  userRewind: UserRewind
  themes: RewindThemes
}

type Props = {
  user: RewindUser
  period: RewindPeriod
  settings: PublicSettings
  // The admin's own track, which every story falls back to
  track: string | null
  // Read while the welcome shows, the total first
  totals: Promise<RewindTotals>
  rewind: Promise<RewindData>
  view: RewindView
  // The viewer's own Rewind's views, null for anyone else's
  ownHrefs: Record<RewindView, string> | null
  // Remembered once the player starts, so the viewer's own Rewind opens as
  // a page next time. Null once it has been.
  unseenEdition: string | null
}

export default function RewindStories({
  user,
  period,
  settings,
  track,
  totals: totalsRequest,
  rewind: rewindRequest,
  view,
  ownHrefs,
  unseenEdition,
}: Props) {
  const totals = usePromiseValue(totalsRequest)
  const rewind = usePromiseValue(rewindRequest)
  // The opening stories have no music of their own, so they play the
  // viewer's soundtracks as soon as they're known, and the track until then
  const music = getFillerMusic(rewind?.themes.soundtracks, track)
  const welcome: Story = {
    id: 'welcome',
    type: 'component',
    component: () => (
      <StoryWelcome userRewind={{ user, period }} settings={settings} />
    ),
    music,
  }
  // Its place is known before its numbers are
  const total: Story = totals
    ? {
        id: 'total',
        type: 'component',
        component: () => <StoryTotal userRewind={totals} settings={settings} />,
        music,
      }
    : { id: 'total', type: 'loading', music }
  const stories = removeHiddenStories(
    joinStorySections<Story>(
      [[welcome], [total], rewind ? getStories(rewind, settings, track) : null],
      { id: 'more', type: 'loading', music },
    ),
    settings.rewind.hiddenStories,
  )

  // A failed save only plays it again next time
  useEffect(() => {
    if (unseenEdition && view === 'stories') {
      markRewindSeen(unseenEdition).catch(() => {})
    }
  }, [unseenEdition, view])

  if (view === 'page' && ownHrefs) {
    return (
      <StoriesPage
        stories={stories}
        user={user}
        year={period.year}
        replayHref={ownHrefs.stories}
      />
    )
  }

  return (
    <RewindPageContext value={ownHrefs?.page ?? null}>
      {settings.rewind.isSnowActive && <Snow />}
      <Stories
        stories={stories}
        isAutoplayDefault={settings.rewind.isAutoplayActive}
        autoplaySpeed={settings.rewind.autoplaySpeed}
      />
    </RewindPageContext>
  )
}

// The stories after the total, the ones without anything to show left out
function getStories(
  { userRewind, themes: music }: RewindData,
  settings: PublicSettings,
  track: string | null,
): Story[] {
  let storyCount = 0

  function createStory(
    id: RewindStoryId | 'goodbye',
    Component: FC<StoryComponent>,
  ): Story {
    // Each story starts on another of the soundtracks, with a few after it
    // in case that one has no preview
    soundtracks = rotate(music.soundtracks, storyCount++).slice(
      0,
      STORY_SOUNDTRACKS,
    )

    return {
      id,
      type: 'component',
      component: () => (
        <Component userRewind={userRewind} settings={settings} />
      ),
      music: withTrack(),
      stepMusic: getTitleMusic(id),
      art: getStoryArt(id, userRewind),
    }
  }

  let soundtracks: string[] = []

  // The viewer's soundtracks, then the track, stand in for a title without a
  // theme song
  function withTrack(themes: string[] = []): string[] {
    return [...themes, ...getFillerMusic(soundtracks, track)]
  }

  // A title's theme song, or an artist's track, only plays once the story
  // shows it, and the top lists play each one's as its place shows
  function getTitleMusic(id: RewindStoryId | 'goodbye'): StepMusic[] {
    switch (id) {
      case 'shows':
        return isTopLeft(userRewind.shows.top.length, 'shows_top')
          ? []
          : [{ step: TOP_TITLE_STEP, music: withTrack(music.showThemes[0]) }]
      case 'movies':
        return isTopLeft(userRewind.movies.top.length, 'movies_top')
          ? []
          : [{ step: TOP_TITLE_STEP, music: withTrack(music.movieThemes[0]) }]
      case 'shows_top':
        return getCountdownMusic(
          userRewind.shows.top.map((_, i) => withTrack(music.showThemes[i])),
        )
      case 'movies_top':
        return getCountdownMusic(
          userRewind.movies.top.map((_, i) => withTrack(music.movieThemes[i])),
        )
      case 'shows_actors':
        return getPeopleMusic(
          userRewind.people.showActors,
          music.showActorThemes,
        )
      case 'movies_actors':
        return getPeopleMusic(
          userRewind.people.movieActors,
          music.movieActorThemes,
        )
      case 'movies_directors':
        return getPeopleMusic(userRewind.people.directors, music.directorThemes)
      case 'binge':
        return [{ step: BINGE_SHOW_STEP, music: withTrack(music.bingeThemes) }]
      case 'audio':
        // The top artists' countdown plays the top artist's track instead
        if (
          !userRewind.audio.topTrack &&
          isTopLeft(userRewind.audio.top.length, 'audio_top')
        ) {
          return []
        }

        return [
          {
            step: TOP_TITLE_STEP,
            // Without a top track, the story names the top artist
            music: withTrack(
              userRewind.audio.topTrack
                ? music.topTrack
                : music.artistTracks[0],
            ),
          },
        ]
      case 'audio_discover':
        return [
          {
            step: DISCOVER_ARTISTS_STEP,
            music: withTrack(music.discoverTrack),
          },
        ]
      case 'audio_top':
        return getCountdownMusic(
          userRewind.audio.top.map((_, i) => withTrack(music.artistTracks[i])),
        )
      default:
        return (STORY_TITLES[id as RewindStoryId] ?? []).map((slot) => ({
          step: TITLE_STEPS[slot],
          music: withTrack(music.titleThemes[slot]),
        }))
    }
  }

  // The shows, movies and music stories leave their top title to the top
  // list's countdown, when it plays
  function isTopLeft(count: number, topListStory: RewindStoryId): boolean {
    return isTopLeftForCountdown(
      count,
      settings.rewind.hiddenStories,
      topListStory,
    )
  }

  // Each person plays their most watched title's theme song as they show
  function getPeopleMusic(people: unknown[], themes: string[][]): StepMusic[] {
    return getCountdownMusic(people.map((_, i) => withTrack(themes[i])))
  }

  const isSeerrActive = settings.connection.isSeerrActive
  const hasMovieLibraries = userRewind.libraries.some(
    (library) => library.section_type === 'movie',
  )
  const hasShowLibraries = userRewind.libraries.some(
    (library) => library.section_type === 'show',
  )
  const hasAudioLibraries = userRewind.libraries.some(
    (library) => library.section_type === 'artist',
  )

  return [
    ...(userRewind.moments.monthly ? [createStory('months', StoryMonths)] : []),
    ...(userRewind.yearOverYear
      ? [createStory('year_over_year', StoryYearOverYear)]
      : []),
    ...(userRewind.duration.user && hasShowLibraries && userRewind.shows.top[0]
      ? [createStory('shows', StoryShows)]
      : []),
    ...(userRewind.shows.top.length > 1 && hasShowLibraries
      ? [createStory('shows_top', StoryShowsTop)]
      : []),
    ...(userRewind.people.showActors.length && hasShowLibraries
      ? [createStory('shows_actors', StoryShowsActors)]
      : []),
    ...(userRewind.genres.shows.length && hasShowLibraries
      ? [createStory('shows_genres', StoryShowsGenres)]
      : []),
    ...(userRewind.duration.user &&
    hasMovieLibraries &&
    userRewind.movies.top[0]
      ? [createStory('movies', StoryMovies)]
      : []),
    ...(userRewind.movies.top.length > 1 && hasMovieLibraries
      ? [createStory('movies_top', StoryMoviesTop)]
      : []),
    ...(userRewind.people.directors.length && hasMovieLibraries
      ? [createStory('movies_directors', StoryMoviesDirectors)]
      : []),
    ...(userRewind.people.movieActors.length && hasMovieLibraries
      ? [createStory('movies_actors', StoryMoviesActors)]
      : []),
    ...(userRewind.genres.movies.length && hasMovieLibraries
      ? [createStory('movies_genres', StoryMoviesGenres)]
      : []),
    ...(userRewind.duration.user && hasAudioLibraries && userRewind.audio.top[0]
      ? [createStory('audio', StoryAudio)]
      : []),
    ...(userRewind.audioDiscover
      ? [createStory('audio_discover', StoryAudioDiscover)]
      : []),
    // The music story names the top track, so the top artists show even when
    // there's only one
    ...(userRewind.audio.top.length && hasAudioLibraries
      ? [createStory('audio_top', StoryAudioTop)]
      : []),
    ...(userRewind.titleMoments.comfortWatch
      ? [createStory('comfort_watch', StoryComfortWatch)]
      : []),
    ...(userRewind.titleMoments.timeTravel
      ? [createStory('time_travel', StoryTimeTravel)]
      : []),
    ...(userRewind.titleMoments.discoveries || userRewind.titleMoments.gaveUp
      ? [createStory('discoveries', StoryDiscoveries)]
      : []),
    ...(userRewind.moments.binge ? [createStory('binge', StoryBinge)] : []),
    ...(userRewind.moments.biggestDay
      ? [createStory('biggest_day', StoryBiggestDay)]
      : []),
    ...(userRewind.habits.peakDayIndex !== null
      ? [createStory('habits_day', StoryHabitsDay)]
      : []),
    ...(userRewind.habits.peakHour !== null
      ? [createStory('habits_hour', StoryHabitsHour)]
      : []),
    ...(userRewind.genres.match
      ? [createStory('taste_match', StoryTasteMatch)]
      : []),
    ...(userRewind.social.onlyYou
      ? [createStory('only_you', StoryOnlyYou)]
      : []),
    ...(userRewind.collections?.length
      ? [createStory('collections', StoryCollections)]
      : []),
    // The other users and the server come after the viewer's own stories
    ...(userRewind.usersTop && userRewind.usersTop.length > 1
      ? [createStory('users_top', StoryUsersTop)]
      : []),
    ...(isSeerrActive && userRewind.requests
      ? [createStory('requests', StoryRequests)]
      : []),
    ...(isSeerrActive && userRewind.social.requestsReach
      ? [createStory('requests_reach', StoryRequestsReach)]
      : []),
    ...(userRewind.social.serverYear
      ? [createStory('server_year', StoryServerYear)]
      : []),
    ...(userRewind.social.dataStreamed
      ? [createStory('data_streamed', StoryDataStreamed)]
      : []),
    ...(userRewind.libraries_total_size
      ? [createStory('libraries', StoryLibraries)]
      : []),
    ...(userRewind.firstPlay
      ? [createStory('first_play', StoryFirstPlay)]
      : []),
    ...(userRewind.personality
      ? [createStory('personality', StoryPersonality)]
      : []),
    ...(isSeerrActive && userRewind.recommendations
      ? [createStory('recommendations', StoryRecommendations)]
      : []),
    // Sums up the stories before it, so it comes last
    ...(hasRewindPlays(userRewind)
      ? [createStory('summary', StorySummary)]
      : []),
    createStory('goodbye', StoryGoodbye),
  ]
}
