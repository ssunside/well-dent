import 'server-only'

import config from '@payload-config'
import { cookies } from 'next/headers'
import { getPayload, JWTAuthentication } from 'payload'

const SESSION_COOKIE = 'app-session'

export function createAppAuth(collection: 'users') {
  return {
    async currentUser() {
      const token = (await cookies()).get(SESSION_COOKIE)?.value
      if (!token) return null
      const payload = await getPayload({ config })
      const authHeaders = new Headers({ Authorization: `JWT ${token}` })
      const globalAuth = await payload.auth({ headers: authHeaders })
      const directAuth = globalAuth.user
        ? globalAuth
        : await JWTAuthentication({
            headers: authHeaders,
            payload,
          })
      const { user } = directAuth
      if (!user || user.collection !== collection) return null
      return user
    },
    async login(email: string, password: string, remember = false) {
      const payload = await getPayload({ config })
      const result = await payload.login({
        collection,
        data: { email, password },
      })
      if (!result.token) throw new Error('Unable to create a secure session.')
      const cookieStore = await cookies()
      cookieStore.set(SESSION_COOKIE, result.token, {
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
        path: '/',
        maxAge: remember ? 60 * 60 * 24 * 30 : 60 * 60 * 24,
      })
      return result.user
    },
    async logout() {
      ;(await cookies()).delete(SESSION_COOKIE)
    },
  }
}

export const appAuth = createAppAuth('users')
