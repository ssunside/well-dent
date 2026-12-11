import type { CollectionConfig } from 'payload'
import { appAdminOnly } from '@/access/appAccess'

export const DentalServices: CollectionConfig = {
  slug: 'dental-services',
  admin: { group: 'WellDent', useAsTitle: 'name' },
  access: {
    create: appAdminOnly,
    read: () => true,
    update: appAdminOnly,
    delete: appAdminOnly,
  },
  fields: [
    { name: 'name', type: 'text', required: true, unique: true },
    { name: 'description', type: 'textarea', required: true, maxLength: 150 },
    { name: 'price', type: 'number', required: true, min: 0 },
    { name: 'durationMinutes', type: 'number', required: true, min: 15 },
    {
      name: 'icon',
      type: 'select',
      options: ['tooth', 'spark', 'shield', 'smile', 'medical'],
      defaultValue: 'tooth',
      required: true,
    },
    { name: 'image', type: 'upload', relationTo: 'media' },
    { name: 'active', type: 'checkbox', defaultValue: true, required: true },
    { name: 'archived', type: 'checkbox', defaultValue: false, index: true },
  ],
}
