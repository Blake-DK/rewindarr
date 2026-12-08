import { RewindStory } from '@/types/rewind'
import { bytesToSize } from '@/utils/formatting'
import { getServerName } from '@/utils/mediaServerName'
import { ArrowDownTrayIcon } from '@heroicons/react/24/outline'
import { useTranslations } from 'next-intl'
import { ReactNode } from 'react'
import DataComparisonText from '../DataComparisonText'
import RewindCat from '../RewindCat'
import RewindStat from '../RewindStat'

export default function StoryDataStreamed({
  userRewind,
  settings,
}: RewindStory) {
  const translations = useTranslations()
  const t = useTranslations('Rewind.DataStreamed')
  const { dataStreamed } = userRewind.social

  if (!dataStreamed) {
    return null
  }

  const size = (chunks: ReactNode) => (
    <span className='whitespace-nowrap'>
      <span className='rewind-stat'>{chunks}</span>
    </span>
  )

  return (
    <>
      <RewindStat>
        <p>
          {t.rich('user', {
            serverName: getServerName(settings),
            data: (chunks) => (
              <RewindCat icon={<ArrowDownTrayIcon />}>{chunks}</RewindCat>
            ),
            size,
            sizeValue:
              bytesToSize(dataStreamed.user, undefined, translations) || '',
          })}
        </p>
        <DataComparisonText bytes={dataStreamed.user} />
      </RewindStat>

      {dataStreamed.server !== null && (
        <RewindStat step={1}>
          <p>
            {t.rich('server', {
              size,
              sizeValue:
                bytesToSize(dataStreamed.server, undefined, translations) || '',
            })}
          </p>
          <DataComparisonText bytes={dataStreamed.server} />
        </RewindStat>
      )}
    </>
  )
}
