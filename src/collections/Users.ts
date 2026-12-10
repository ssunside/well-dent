
import type { CollectionConfig } from 'payload'
import { appAdminOnly, ownUserOrAdmin } from '@/access/appAccess'

export const Users: CollectionConfig = {
  slug: 'users',
  auth: true,
  admin: {
    group: 'WellDent',
    useAsTitle: 'email',
  },
  access: {
    create: () => true,
    read: ownUserOrAdmin,
    update: ownUserOrAdmin,
    delete: appAdminOnly,
    admin: () => false,
  },
  hooks: {
    afterChange: [
      async ({ doc, operation, req }) => {
        if (operation !== 'create' || doc.role !== 'patient') return

        const admins = await req.payload.find({
          collection: 'users',
          overrideAccess: true,
          where: { role: { equals: 'admin' } },
          limit: 100,
        })

        for (const admin of admins.docs) {
          try {
            await req.payload.create({
              collection: 'notifications',
              overrideAccess: true,
              req,
              data: {
                recipient: admin.id,
                title: 'New Patient Registered',
                message: `${doc.firstName} ${doc.lastName} created a patient account.`,
                type: 'registration',
                target: 'manage-patients',
                read: false,
                eventKey: `patient:${doc.id}:registered:admin:${admin.id}`,
              },
            })
          } catch {
            // Unique event keys keep registration notifications idempotent.
          }
        }

        await req.payload.create({
          collection: 'activities',
          overrideAccess: true,
          req,
          data: {
            title: 'Patient registered',
            description: `${doc.firstName} ${doc.lastName} joined WellDent.`,
            actor: `${doc.firstName} ${doc.lastName}`,
            target: 'manage-patients',
          },
        })
      },
    ],
  },
  fields: [
    {
      name: 'role',
      type: 'select',
      options: ['patient', 'admin'],
      defaultValue: 'patient',
      required: true,
      saveToJWT: true,
      access: {
        create: ({ req }) =>
          req.user?.collection === 'users' && (req.user as { role?: string }).role === 'admin',
        update: ({ req }) =>
          req.user?.collection === 'users' && (req.user as { role?: string }).role === 'admin',
      },
    },
    { name: 'firstName', type: 'text', required: true },
    { name: 'lastName', type: 'text', required: true },
    { name: 'contactNumber', type: 'text', required: true },
    {
      name: 'profileImage',
      type: 'upload',
      relationTo: 'media',
    },
    {
      name: 'status',
      type: 'select',
      options: ['active', 'inactive'],
      defaultValue: 'active',
      required: true,
      saveToJWT: true,
      access: {
        update: ({ req }) =>
          req.user?.collection === 'users' && (req.user as { role?: string }).role === 'admin',
      },
    },
  ],
}
