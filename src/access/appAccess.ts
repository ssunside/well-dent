
import type { Access } from 'payload'

type AppIdentity = {
  id: string | number
  collection?: string
  role?: 'patient' | 'admin'
}

export const isAppUser = (user: unknown): user is AppIdentity => {
  if (!user || typeof user !== 'object') return false

  const candidate = user as AppIdentity

  return (
    candidate.collection === 'users' &&
    (candidate.role === 'patient' || candidate.role === 'admin') &&
    (typeof candidate.id === 'string' || typeof candidate.id === 'number')
  )
}

export const isAppAdmin = (user: unknown) =>
  isAppUser(user) && user.role === 'admin'

export const appAdminOnly: Access = ({ req }) => isAppAdmin(req.user)

export const appUserOnly: Access = ({ req }) => isAppUser(req.user)

export const ownUserOrAdmin: Access = ({ req }) => {
  if (!isAppUser(req.user)) return false

  if (req.user.role === 'admin') return true

  return { id: { equals: req.user.id } }
}

export const patientOwnedOrAdmin =
  (field: string): Access =>
  ({ req }) => {
    if (!isAppUser(req.user)) return false

    if (req.user.role === 'admin') return true

    return { [field]: { equals: req.user.id } }
  }
