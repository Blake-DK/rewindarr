import { Session } from 'next-auth'
import { describe, expect, it, vi } from 'vitest'
import { getWriteUserId, isViewingAs, toAppSession, ViewAsUser } from './viewAs'

function session(id: string, isAdmin: boolean): Session {
  return {
    user: { id, isAdmin, name: `User ${id}`, email: `${id}@example.com` },
    expires: '2099-01-01T00:00:00.000Z',
  }
}

const USERS: ViewAsUser[] = [
  {
    user_id: '1',
    friendly_name: 'Admin',
    username: 'admin',
    thumb: '',
    user_thumb: '',
  },
  {
    user_id: '7',
    friendly_name: 'Jane',
    username: 'jane',
    thumb: 'https://plex.tv/users/7/avatar',
    user_thumb: '',
  },
]

describe('toAppSession', () => {
  it('keeps the session without a cookie', async () => {
    const admin = session('1', true)
    const getUsers = vi.fn(async () => USERS)

    expect(await toAppSession(admin, undefined, getUsers)).toBe(admin)
    expect(getUsers).not.toHaveBeenCalled()
  })

  it('ignores the cookie of a user who is not an admin', async () => {
    const user = session('2', false)
    const getUsers = vi.fn(async () => USERS)

    expect(await toAppSession(user, '7', getUsers)).toBe(user)
    expect(getUsers).not.toHaveBeenCalled()
  })

  it('ignores the cookie without a session', async () => {
    expect(await toAppSession(null, '7', async () => USERS)).toBeNull()
  })

  it('ignores a user the source does not list', async () => {
    const admin = session('1', true)

    expect(await toAppSession(admin, '99', async () => USERS)).toBe(admin)
  })

  it('ignores the admin themselves', async () => {
    const admin = session('1', true)

    expect(await toAppSession(admin, '1', async () => USERS)).toBe(admin)
  })

  it('keeps the session when the users cannot be read', async () => {
    const admin = session('1', true)

    expect(
      await toAppSession(admin, '7', async () => {
        throw new Error('down')
      }),
    ).toBe(admin)
  })

  it('makes an admin the user they view as, who is not an admin', async () => {
    const admin = session('1', true)
    const viewed = await toAppSession(admin, '7', async () => USERS)

    expect(viewed).toEqual({
      expires: admin.expires,
      user: {
        id: '7',
        name: 'Jane',
        image: 'https://plex.tv/users/7/avatar',
        isAdmin: false,
      },
      realUser: admin.user,
    })
    expect(isViewingAs(viewed)).toBe(true)
  })
})

describe('getWriteUserId', () => {
  it('is the signed-in user', () => {
    expect(getWriteUserId(session('2', false))).toBe('2')
    expect(isViewingAs(session('2', false))).toBe(false)
  })

  it('is nobody without a session', () => {
    expect(getWriteUserId(null)).toBeNull()
    expect(getWriteUserId(undefined)).toBeNull()
  })

  it('is nobody while an admin views the app as someone', async () => {
    const viewed = await toAppSession(
      session('1', true),
      '7',
      async () => USERS,
    )

    expect(getWriteUserId(viewed)).toBeNull()
  })
})
