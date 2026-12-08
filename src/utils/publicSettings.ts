import { PublicSettings, Settings } from '@/types/settings'

export function toPublicSettings(settings: Settings): PublicSettings {
  const {
    statisticsSource,
    mediaServerType,
    seerrUrl,
    seerrPublicUrl,
    seerrApiKey,
    complete,
  } = settings.connection
  const { excludedUsers: _excludedUsers, ...general } = settings.general
  // Left out, not just hidden, so no address or password reaches the browser
  const { email: _email, ...rest } = settings

  return {
    ...rest,
    connection: {
      statisticsSource,
      mediaServerType,
      // Browsers open the public address, the server reads from the other
      seerrUrl: seerrPublicUrl || seerrUrl || '',
      complete,
      isSeerrActive: !!(seerrUrl && seerrApiKey),
    },
    general,
  }
}
