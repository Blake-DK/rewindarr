'use server'

import { getAppSession } from '@/lib/viewAs'
import getSettings from '@/utils/getSettings'
import { checkRequiredSettings } from '@/utils/helpers'
import {
  getSourceOutage as fetchSourceOutage,
  SourceOutage,
} from '@/utils/statsSource'

// Null for anyone who can't browse the stats
export default async function getSourceOutage(): Promise<SourceOutage | null> {
  const settings = getSettings()

  if (checkRequiredSettings(settings)) {
    return null
  }

  const session = await getAppSession()

  if (!session && !settings.general.isOutsideAccess) {
    return null
  }

  return fetchSourceOutage(settings)
}
