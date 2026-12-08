'use client'

import { AppInfoContext } from '@/app/_components/HeaderControls'
import { useContext } from 'react'

// Below everything else on the settings pages
export default function SettingsVersion() {
  const { version } = useContext(AppInfoContext)

  return (
    <p className='glass-pill mx-auto mt-4 w-fit px-3 py-1 font-mono text-xs text-neutral-300'>
      {version.currentVersion}
    </p>
  )
}
