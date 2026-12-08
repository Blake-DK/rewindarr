import SkeletonLine from '@/components/SkeletonLine'

const CARDS = [true, false, false, true]

// Laid out like the page, with the header and the first cards where they
// will be
export default function StoriesPageSkeleton() {
  return (
    <div className='flex flex-col gap-6'>
      <div className='flex flex-wrap items-center gap-4'>
        <div className='skeleton size-14 shrink-0 sm:size-16' />
        <div className='min-w-0 flex-1 text-2xl sm:text-3xl'>
          <SkeletonLine width='w-7/12' />
        </div>
        <div className='skeleton h-10 w-40 shrink-0' />
      </div>
      <div className='grid gap-4 xl:grid-cols-2'>
        {CARDS.map((isWide, index) => (
          <div
            key={index}
            className={
              isWide ? 'glass-sheet sm:p-6 xl:col-span-2' : 'glass-sheet sm:p-6'
            }
          >
            <div className='text-lg leading-snug sm:text-xl'>
              <SkeletonLine width='w-10/12' />
              <SkeletonLine width='w-8/12' />
              <SkeletonLine width='w-5/12' />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
