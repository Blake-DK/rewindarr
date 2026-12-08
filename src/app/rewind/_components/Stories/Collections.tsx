import { RewindStory } from '@/types/rewind'
import { RectangleStackIcon } from '@heroicons/react/24/outline'
import { useFormatter, useTranslations } from 'next-intl'
import RewindCat from '../RewindCat'
import RewindStat from '../RewindStat'

export default function StoryCollections({ userRewind }: RewindStory) {
  const t = useTranslations('Rewind.Collections')
  const format = useFormatter()
  const [top, ...others] = userRewind.collections ?? []

  if (!top) {
    return null
  }

  return (
    <>
      <RewindStat>
        <p>
          {t.rich('top', {
            titleValue: top.title,
            title: (chunks) => (
              <RewindCat icon={<RectangleStackIcon />}>{chunks}</RewindCat>
            ),
          })}
        </p>
      </RewindStat>

      <RewindStat step={1}>
        <p>
          {t.rich('watched', {
            countValue: top.titles,
            durationValue: top.duration,
            count: (chunks) => <span className='rewind-stat'>{chunks}</span>,
            duration: (chunks) => <span className='rewind-stat'>{chunks}</span>,
          })}
        </p>
      </RewindStat>

      {others.length > 0 && (
        <RewindStat step={2}>
          <p>
            {t.rich('others', {
              othersValue: format.list(
                others.map(({ title }) => title),
                { type: 'conjunction' },
              ),
              others: (chunks) => <span className='rewind-cat'>{chunks}</span>,
            })}
          </p>
        </RewindStat>
      )}
    </>
  )
}
