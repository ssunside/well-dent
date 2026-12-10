import type { CollectionConfig } from 'payload'
import { appAdminOnly } from '@/access/appAccess'

export const Activities: CollectionConfig = {
  slug: 'activities',
  admin: { group: 'WellDent', useAsTitle: 'title' },
  access: {
    create: appAdminOnly,
    read: appAdminOnly,
    update: () => false,
    delete: appAdminOnly,
  },
  fields: [
    { name: 'title', type: 'text', required: true },
    { name: 'description', type: 'text', required: true },
    { name: 'actor', type: 'text', required: true },
    { name: 'target', type: 'text', required: true },
    { name: 'appointment', type: 'relationship', relationTo: 'appointments' },
  ],
}
