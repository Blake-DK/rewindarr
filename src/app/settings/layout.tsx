import { canManageSettings } from '@/lib/access'
import getSettings from '@/utils/getSettings'
import { checkRequiredSettings } from '@/utils/helpers'
import { toPublicSettings } from '@/utils/publicSettings'
import { getTranslations } from 'next-intl/server'
import { redirect } from 'next/navigation'
import { ReactNode } from 'react'
import PageTitle from '../_components/PageTitle'
import SettingsDiscard from './_components/SettingsDiscard'
import SettingsNav from './_components/SettingsNav'
import SettingsVersion from './_components/SettingsVersion'

type Props = {
  children: ReactNode
}

export default async function SettingsLayout({ children }: Props) {
  const settings = getSettings()

  // Require admin for settings except during initial setup
  if (!(await canManageSettings(settings))) {
    return redirect('/')
  }

  const missingSetting = checkRequiredSettings(settings)
  const t = await getTranslations('Settings')

  return (
    <div className='page-width mb-auto'>
      <PageTitle
        title={missingSetting ? t('getStarted') : t('title')}
        isTitleHidden={!!missingSetting}
        noBack
        titleMenu={
          <SettingsNav
            settings={toPublicSettings(settings)}
            missingSetting={missingSetting}
            isMenu
          />
        }
      >
        <SettingsNav
          settings={toPublicSettings(settings)}
          missingSetting={missingSetting}
        />
      </PageTitle>
      <SettingsDiscard>{children}</SettingsDiscard>

      <SettingsVersion />
    </div>
  )
}
