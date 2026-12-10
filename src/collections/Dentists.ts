import type { CollectionConfig } from 'payload'
import { appAdminOnly } from '@/access/appAccess'
import { DENTAL_SPECIALIZATIONS } from '@/lib/clinic/specializations'

const relationId = (value: unknown) =>
  typeof value === 'object' && value !== null && 'id' in value
    ? String((value as { id: string | number }).id)
    : String(value)

export const Dentists: CollectionConfig = {
  slug: 'dentists',
  admin: { group: 'WellDent', useAsTitle: 'fullName' },
  access: {
    create: appAdminOnly,
    read: () => true,
    update: appAdminOnly,
    delete: appAdminOnly,
  },
  hooks: {
    beforeValidate: [
      async ({ data, originalDoc, operation, req }) => {
        if (data?.archived === true || (operation !== 'create' && data?.services === undefined))
          return data
        const requested = Array.isArray(data?.services) ? data.services.map(relationId) : []
        if (!requested.length) throw new Error('Select at least one active dental service.')
        const active = await req.payload.find({
          collection: 'dental-services',
          overrideAccess: true,
          depth: 0,
          limit: 100,
          where: {
            and: [
              { id: { in: requested } },
              { active: { equals: true } },
              { archived: { not_equals: true } },
            ],
          },
        })
        const activeIds = active.docs.map((service) => String(service.id))
        const previousIds = (originalDoc?.services ?? []).map(relationId)
        const invalid = requested.filter(
          (id) => !activeIds.includes(id) && !previousIds.includes(id),
        )
        if (!activeIds.length || invalid.length) {
          throw new Error('Dentist services must be active and available.')
        }
        return data
      },
    ],
    afterChange: [
      async ({ doc, previousDoc, req }) => {
        if (doc.archived && !previousDoc?.archived) {
          await req.payload.delete({
            collection: 'dentist-schedules',
            where: { dentist: { equals: doc.id } },
            overrideAccess: true,
            req,
          })
        }
      },
    ],
    beforeDelete: [
      async ({ id, req }) => {
        await req.payload.delete({
          collection: 'dentist-schedules',
          where: { dentist: { equals: id } },
          overrideAccess: true,
          req,
        })
      },
    ],
  },
  fields: [
    { name: 'fullName', type: 'text', required: true },
    { name: 'email', type: 'email', unique: true },
    { name: 'contactNumber', type: 'text' },
    {
      name: 'specialization',
      type: 'select',
      options: [...DENTAL_SPECIALIZATIONS],
      required: true,
      index: true,
    },
    {
      name: 'services',
      type: 'relationship',
      relationTo: 'dental-services',
      hasMany: true,
      admin: { description: 'Active services this dentist is qualified to perform.' },
    },
    { name: 'profileImage', type: 'upload', relationTo: 'media' },
    { name: 'active', type: 'checkbox', defaultValue: true, required: true },
    { name: 'archived', type: 'checkbox', defaultValue: false, index: true },
    { name: 'archivedAt', type: 'date' },
  ],
}
