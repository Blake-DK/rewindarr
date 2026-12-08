'use client'

import Avatar from '@/components/Avatar'
import { UserList, UserOption } from '@/components/filters/UserPicker'
import Loader from '@/components/Loader'
import { useTranslations } from 'next-intl'
import { useEffect, useState } from 'react'
import {
  Button,
  Dialog,
  Heading,
  Modal,
  ModalOverlay,
  Text,
} from 'react-aria-components'
import { getViewAsUsers, startViewAs, stopViewAs } from '../_actions/viewAs'

// Where the admin was, which stopping goes back to
const VIEW_AS_RETURN_KEY = 'viewAsReturnTo'

function saveReturn() {
  try {
    sessionStorage.setItem(
      VIEW_AS_RETURN_KEY,
      window.location.pathname + window.location.search,
    )
  } catch {}
}

function takeReturn(): string {
  try {
    const path = sessionStorage.getItem(VIEW_AS_RETURN_KEY)

    sessionStorage.removeItem(VIEW_AS_RETURN_KEY)

    // Only a path on this site
    return path?.startsWith('/') && !path.startsWith('//') ? path : '/'
  } catch {
    return '/'
  }
}

// Read once the dialog opens, as only admins get them
function ViewAsUsers() {
  const t = useTranslations('ViewAs')
  const [users, setUsers] = useState<UserOption[] | null>(null)
  const [isFailed, setIsFailed] = useState(false)
  const [isStarting, setIsStarting] = useState(false)

  useEffect(() => {
    let isCurrent = true

    getViewAsUsers()
      .then((options) => {
        if (isCurrent) {
          setUsers(options)
          setIsFailed(!options)
        }
      })
      .catch(() => {
        if (isCurrent) {
          setIsFailed(true)
        }
      })

    return () => {
      isCurrent = false
    }
  }, [])

  async function start([userId]: string[]) {
    if (!userId || isStarting) {
      return
    }

    setIsStarting(true)
    saveReturn()

    if (await startViewAs(userId).catch(() => false)) {
      // A full load, so the proxy, the layouts and the session all start
      // over as theirs
      window.location.assign('/')

      return
    }

    setIsStarting(false)
    setIsFailed(true)
  }

  if (isFailed) {
    return <p className='text-sm text-red-300'>{t('error')}</p>
  }

  if (!users || isStarting) {
    return (
      <div className='flex justify-center py-6'>
        <Loader size={6} />
      </div>
    )
  }

  return (
    <UserList
      label={t('title')}
      options={users}
      selectionMode='single'
      value={[]}
      onChange={start}
      className='max-h-80'
    />
  )
}

type DialogProps = {
  isOpen: boolean
  onOpenChange: (isOpen: boolean) => void
}

// An admin picks a user to see the app as they do
export function ViewAsDialog({ isOpen, onOpenChange }: DialogProps) {
  const t = useTranslations('ViewAs')

  return (
    <ModalOverlay
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      isDismissable
      className='sheet-overlay sm:items-center sm:justify-center sm:p-4'
    >
      <Modal className='glass-sheet sheet sheet--dialog'>
        <Dialog className='flex flex-col gap-4 outline-none'>
          <div className='grid gap-2'>
            <Heading slot='title' className='text-lg font-semibold'>
              {t('title')}
            </Heading>
            <Text
              slot='description'
              elementType='p'
              className='text-sm text-neutral-300'
            >
              {t('description')}
            </Text>
          </div>
          <ViewAsUsers />
        </Dialog>
      </Modal>
    </ModalOverlay>
  )
}

type BannerProps = {
  name: string
  image?: string | null
}

// Always in sight while an admin views the app as someone, over the Rewind
// player too, with the way back to their own
export function ViewAsBanner({ name, image }: BannerProps) {
  const t = useTranslations('ViewAs')
  const [isStopping, setIsStopping] = useState(false)

  async function stop() {
    setIsStopping(true)

    try {
      await stopViewAs()
    } catch {
      setIsStopping(false)

      return
    }

    window.location.assign(takeReturn())
  }

  return (
    <div className='view-as-banner pointer-events-none fixed inset-x-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-45 flex justify-center'>
      <div
        role='status'
        className='glass-pill pointer-events-auto flex max-w-full min-w-0 items-center gap-2 p-1 pl-1.5 text-sm'
      >
        <span className='relative size-7 shrink-0 overflow-hidden rounded-full'>
          <Avatar src={image} name={name} sizes='1.75rem' />
        </span>
        <span className='min-w-0 truncate'>{t('banner', { name })}</span>
        <Button
          onPress={stop}
          isDisabled={isStopping}
          className='button button-sm shrink-0'
        >
          {t('stop')}
        </Button>
      </div>
    </div>
  )
}
