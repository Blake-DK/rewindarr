import { getDataComparison } from '@/utils/dataComparisons'
import { useTranslations } from 'next-intl'

type Props = {
  bytes: number
}

// What a size would fill, so it feels real. Nothing for a size too small.
export default function DataComparisonText({ bytes }: Props) {
  const t = useTranslations('Rewind.DataComparison')
  const comparison = getDataComparison(bytes)

  if (!comparison) {
    return null
  }

  return (
    <p className='mt-2'>{t(comparison.key, { count: comparison.count })}</p>
  )
}
