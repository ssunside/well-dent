
import type { CollectionBeforeChangeHook, CollectionConfig } from 'payload'
import {
  appAdminOnly,
  appUserOnly,
  patientOwnedOrAdmin,
} from '@/access/appAccess'

const getRelationId = (value: unknown): string | number | undefined => {
  const raw =
    typeof value === 'object' && value !== null && 'id' in value
      ? (value as { id: unknown }).id
      : value

  if (typeof raw === 'string' || typeof raw === 'number') {
    return raw
  }

  return undefined
}

const validateReview: CollectionBeforeChangeHook = async ({
  data,
  operation,
  req,
}) => {
  if (operation !== 'create') return data

  const user = req.user as
    | { id: string | number; collection?: string; role?: string }
    | null

  if (
    !user ||
    user.collection !== 'users' ||
    (user.role !== 'patient' && user.role !== 'admin')
  ) {
    throw new Error('Unauthorized review submission.')
  }

  const appointmentId = getRelationId(data.appointment)

  if (
    appointmentId === undefined ||
    (typeof appointmentId === 'string' && !appointmentId.trim()) ||
    (typeof appointmentId === 'number' && !Number.isSafeInteger(appointmentId))
  ) {
    throw new Error('Invalid appointment.')
  }

  const appointment = await req.payload.findByID({
    collection: 'appointments',
    id: appointmentId,
    overrideAccess: true,
    depth: 0,
  })

  if (
    user.role === 'patient' &&
    String(getRelationId(appointment.patient)) !== String(user.id)
  ) {
    throw new Error('You can only review your own appointments.')
  }

  if (appointment.status !== 'completed') {
    throw new Error('Reviews are only available after completed appointments.')
  }

  const existing = await req.payload.count({
    collection: 'reviews',
    overrideAccess: true,
    where: { appointment: { equals: appointmentId } },
  })

  if (existing.totalDocs) {
    throw new Error('This appointment has already been reviewed.')
  }

  return {
    ...data,
    patient: appointment.patient,
    dentist: appointment.dentist,
    service: appointment.service,
    moderationStatus: 'visible',
  }
}

export const Reviews: CollectionConfig = {
  slug: 'reviews',
  admin: { group: 'WellDent', useAsTitle: 'feedback' },
  access: {
    create: appUserOnly,
    read: patientOwnedOrAdmin('patient'),
    update: appAdminOnly,
    delete: appAdminOnly,
  },
  hooks: { beforeChange: [validateReview] },
  fields: [
    {
      name: 'appointment',
      type: 'relationship',
      relationTo: 'appointments',
      required: true,
      unique: true,
    },
    { name: 'patient', type: 'relationship', relationTo: 'users', required: true },
    { name: 'dentist', type: 'relationship', relationTo: 'dentists', required: true },
    { name: 'service', type: 'relationship', relationTo: 'dental-services', required: true },
    { name: 'rating', type: 'number', required: true, min: 1, max: 5 },
    { name: 'feedback', type: 'textarea', required: true },
    {
      name: 'moderationStatus',
      type: 'select',
      options: ['visible', 'hidden'],
      defaultValue: 'visible',
      required: true,
      access: {
        create: ({ req }) =>
         req.user?.collection === 'users' &&
         (req.user as { role?: string }).role === 'admin',
        update: ({ req }) =>
         req.user?.collection === 'users' &&
         (req.user as { role?: string }).role === 'admin',
      },
    },
  ],
}
