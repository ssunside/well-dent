import type { CollectionConfig } from 'payload'
import { appAdminOnly } from '@/access/appAccess'

const relationId = (value: unknown) =>
  typeof value === 'object' && value !== null && 'id' in value
    ? String((value as { id: string | number }).id)
    : String(value ?? '')
const minutes = (value: unknown) => {
  const [hour, minute] = String(value).split(':').map(Number)
  return hour * 60 + minute
}

export const DentistSchedules: CollectionConfig = {
  slug: 'dentist-schedules',
  admin: { group: 'WellDent', useAsTitle: 'label' },
  access: {
    create: appAdminOnly,
    read: () => true,
    update: appAdminOnly,
    delete: appAdminOnly,
  },
  hooks: {
    beforeValidate: [
      async ({ data, originalDoc, req }) => {
        const next = { ...originalDoc, ...data }
        const dentistId = relationId(next.dentist)
        if (!dentistId) throw new Error('Choose a dentist.')
        const dentist = await req.payload.findByID({
          collection: 'dentists',
          id: dentistId,
          overrideAccess: true,
        })
        if (dentist.archived) throw new Error('Archived dentists cannot have schedules.')
        const days = Array.isArray(next.workingDays) ? next.workingDays.map(String) : []
        const slotMinutes = Number(next.slotMinutes)
        if (!days.length || days.some((day: string) => !['1', '2', '3', '4', '5'].includes(day))) {
          throw new Error('Choose at least one weekday.')
        }
        if (
          !Number.isInteger(slotMinutes) ||
          slotMinutes < 15 ||
          minutes(next.endTime) - minutes(next.startTime) < slotMinutes
        ) {
          throw new Error('Choose valid working hours and a slot duration that fits.')
        }
        return data
      },
    ],
  },
  fields: [
    { name: 'label', type: 'text', required: true },
    {
      name: 'dentist',
      type: 'relationship',
      relationTo: 'dentists',
      required: true,
    },
    {
      name: 'workingDays',
      type: 'select',
      hasMany: true,
      required: true,
      options: [
        { label: 'Monday', value: '1' },
        { label: 'Tuesday', value: '2' },
        { label: 'Wednesday', value: '3' },
        { label: 'Thursday', value: '4' },
        { label: 'Friday', value: '5' },
        { label: 'Saturday', value: '6' },
      ],
    },
    { name: 'startTime', type: 'text', defaultValue: '09:00', required: true },
    { name: 'endTime', type: 'text', defaultValue: '17:00', required: true },
    { name: 'slotMinutes', type: 'number', defaultValue: 30, min: 15, required: true },
    {
      name: 'unavailableDates',
      type: 'array',
      fields: [
        { name: 'date', type: 'date', required: true },
        { name: 'reason', type: 'text', required: true },
      ],
    },
    { name: 'active', type: 'checkbox', defaultValue: true, required: true },
  ],
}
