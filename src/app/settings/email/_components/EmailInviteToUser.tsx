'use client'

import Select from '@/components/Select'
import { toastQueue } from '@/components/Toasts'
import type { EmailRecipient } from '@/utils/emailRecipients'
import { useTranslations } from 'next-intl'
import { Suspense, use, useState, useTransition } from 'react'
import { sendRewindInviteToUser } from '../_actions/sendEmails'

type Props = {
  recipients: Promise<EmailRecipient[] | null>
}

// Sends one user their own invite, so they can check it before the day
function InviteToUser({ recipients: recipientsRequest }: Props) {
  const t = useTranslations('Settings.Email')
  const tSettings = useTranslations('Settings')
  const recipients = (use(recipientsRequest) ?? []).filter(
    (recipient) => recipient.address,
  )
  const [userId, setUserId] = useState(recipients[0]?.id ?? '')
  const [isSending, startSending] = useTransition()

  if (!recipients.length) {
    return null
  }

  function send() {
    startSending(async () => {
      const result = await sendRewindInviteToUser(userId).catch(() => ({
        status: 'error' as const,
        message: tSettings('genericError'),
      }))

      toastQueue.add(
        { message: result.message, status: result.status },
        result.status === 'success' ? { timeout: 5000 } : undefined,
      )
    })
  }

  return (
    <div className='flex flex-wrap items-end gap-2'>
      <Select
        label={t('inviteUserLabel')}
        options={recipients.map((recipient) => ({
          value: recipient.id,
          label: recipient.name,
        }))}
        value={userId}
        onChange={setUserId}
      />
      <button
        type='button'
        className='button button-sm button--glass'
        onClick={send}
        disabled={isSending || !userId}
      >
        {isSending ? t('sending') : t('inviteUserSend')}
      </button>
    </div>
  )
}

export default function EmailInviteToUser(props: Props) {
  return (
    <Suspense>
      <InviteToUser {...props} />
    </Suspense>
  )
}
