import HistoryReading from '@/components/HistoryReading'
import { authOptions } from '@/lib/auth'
import { DashboardSearchParams } from '@/types/dashboard'
import { PublicSettings, Settings } from '@/types/settings'
import {
  getAgregarrCollections,
  getCollectionStats,
  toCollectionRow,
} from '@/utils/agregarrCollections'
import { getItemsLimit, getNextItemsLimit } from '@/utils/getDashboard'
import getPeriod from '@/utils/getPeriod'
import getSettings from '@/utils/getSettings'
import { canViewFeature, getViewer } from '@/utils/helpers'
import { toPublicSettings } from '@/utils/publicSettings'
import {
  getHistoryProgress,
  getLibraries,
  getMediaServer,
  getStatsSource,
} from '@/utils/statsSource'
import { Metadata } from 'next'
import { getServerSession, Session } from 'next-auth'
import { getTranslations } from 'next-intl/server'
import { notFound } from 'next/navigation'
import { Suspense } from 'react'
import Dashboard from '../_components/Dashboard'
import DashboardLoader from '../_components/DashboardLoader'
import DashboardToolbar from '../_components/DashboardToolbar'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Dashboard')

  return {
    title: t('collectionsTitle'),
  }
}

// A collection has no year, ratings or pages on other sites, so its rows show
// only what was watched from it, and the link to it in Plex
function toCollectionSettings(settings: Settings): PublicSettings {
  const publicSettings = toPublicSettings(settings)
  const { general } = publicSettings

  return {
    ...publicSettings,
    general: {
      ...general,
      activeItemStatistics: ['duration', 'plays', 'users'],
      activeExternalLinks: general.activeExternalLinks.filter(
        (link) => link === 'mediaServer',
      ),
    },
    // Collections overlap, so their watch time can't be added up
    dashboard: { ...publicSettings.dashboard, activeTotalStatistics: [] },
  }
}

async function DashboardCollectionsContent({
  periodSp,
  limit,
}: {
  periodSp: DashboardSearchParams['period']
  limit: number
}) {
  const settings = getSettings()
  const session = await getServerSession(authOptions)
  const collectionSettings = toCollectionSettings(settings)

  if (!isCollectionsViewer(settings, session)) {
    return notFound()
  }

  const period = getPeriod(periodSp, settings)
  const libraries = await getLibraries()
  const progress = await getHistoryProgress(period.string, libraries)

  if (progress) {
    return (
      <Dashboard
        type='movie'
        settings={collectionSettings}
        status={<HistoryReading progress={progress} isInCard />}
      />
    )
  }

  const [collections, plays, mediaServer] = await Promise.all([
    getAgregarrCollections(settings),
    getStatsSource(settings).getHistoryPlays({
      since: period.string,
      libraries,
    }),
    getMediaServer(),
  ])
  const stats = getCollectionStats(
    collections,
    plays,
    settings.general.minPlayPercent,
  )

  return (
    <Dashboard
      items={stats.slice(0, limit).map(toCollectionRow)}
      // One type for the list, which only changes the icons
      type={stats.every(({ type }) => type === 'show') ? 'show' : 'movie'}
      mediaServer={mediaServer}
      settings={collectionSettings}
      nextLimit={getNextItemsLimit(limit, stats.length > limit)}
    />
  )
}

function isCollectionsViewer(
  settings: Settings,
  session: Session | null,
): boolean {
  const viewer = getViewer(session)

  return viewer.isAdmin && canViewFeature(settings, 'dashboard', viewer)
}

type Props = {
  searchParams: Promise<DashboardSearchParams>
}

export default async function DashboardCollectionsPage({
  searchParams,
}: Props) {
  const { period, limit } = await searchParams
  const fullSettings = getSettings()
  const session = await getServerSession(authOptions)

  // Before the toolbar and loader, so a viewer it's hidden from gets nothing
  if (
    !isCollectionsViewer(fullSettings, session) ||
    !(await getAgregarrCollections(fullSettings)).length
  ) {
    return notFound()
  }

  const itemsLimit = getItemsLimit(limit)
  const settings = toCollectionSettings(fullSettings)
  const t = await getTranslations('Dashboard')

  return (
    <>
      {/* Only the period, like the users dashboard */}
      <DashboardToolbar settings={settings} isUsers />
      <p className='mb-4 text-sm text-neutral-300'>{t('collectionsHelp')}</p>
      <Suspense
        fallback={
          <DashboardLoader type='movie' settings={settings} rows={itemsLimit} />
        }
        key={period}
      >
        <DashboardCollectionsContent periodSp={period} limit={itemsLimit} />
      </Suspense>
    </>
  )
}
