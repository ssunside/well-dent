import type { CollectionConfig } from 'payload'
import { appAdminOnly, patientOwnedOrAdmin } from '@/access/appAccess'

export const Notifications: CollectionConfig = {
  slug: 'notifications',
  admin: { group: 'WellDent', useAsTitle: 'title' },
  access: {
    create: appAdminOnly,
    read: patientOwnedOrAdmin('recipient'),
    update: patientOwnedOrAdmin('recipient'),
    delete: patientOwnedOrAdmin('recipient'),
  },
  fields: [
    { name: 'recipient', type: 'relationship', relationTo: 'users', required: true, index: true },
    { name: 'title', type: 'text', required: true },
    { name: 'message', type: 'textarea', required: true },
    {
      name: 'type',
      type: 'select',
      options: [
        'booking',
        'cancellation',
        'reschedule',
        'assignment',
        'schedule',
        'reminder',
        'completed',
        'registration',
        'review',
      ],
      required: true,
    },
    { name: 'appointment', type: 'relationship', relationTo: 'appointments' },
    { name: 'target', type: 'text', defaultValue: 'notifications', required: true },
    { name: 'read', type: 'checkbox', defaultValue: false, required: true },
    { name: 'eventKey', type: 'text', required: true, unique: true, index: true },
  ],
}
