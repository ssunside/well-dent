
import type { CollectionConfig } from 'payload'
import { appAdminOnly, ownUserOrAdmin } from '@/access/appAccess'

export const Users: CollectionConfig = {
  slug: 'users',
  auth: {
    forgotPassword: {
      expiration: 60 * 60 * 1000,
      generateEmailSubject: () => 'Reset your WellDent password',
      generateEmailHTML: ({ token, user }) => {
        const siteURL = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'
        const resetURL = `${siteURL}/reset-password?token=${encodeURIComponent(token)}`
        const safeEmail = String(user.email || '').replace(/[&<>"']/g, (character) => {
          const entities: Record<string, string> = {
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#39;',
          }
          return entities[character]
        })

        return `
          <!doctype html>
          <html lang="en">
            <body style="margin:0;padding:32px;background:#f5f7fd;font-family:Arial,sans-serif;color:#172b52;">
              <div style="max-width:560px;margin:0 auto;padding:32px;background:#ffffff;border-radius:16px;">
                <h1 style="margin-top:0;color:#20365f;">WellDent Dental Care</h1>
                <h2>Password reset request</h2>
                <p>Hello ${safeEmail},</p>
                <p>We received a request to reset the password for your WellDent patient account.</p>
                <p style="margin:28px 0;">
                  <a href="${resetURL}" style="display:inline-block;padding:14px 22px;background:#20365f;color:#ffffff;text-decoration:none;border-radius:8px;font-weight:bold;">Reset Password</a>
                </p>
                <p>This link expires in 1 hour and can only be used once.</p>
                <p>If you did not request a password reset, you can ignore this email. Your password will remain unchanged.</p>
                <p style="font-size:12px;color:#657594;word-break:break-all;">If the button does not work, copy this link into your browser:<br>${resetURL}</p>
              </div>
            </body>
          </html>
        `
      },
    },
  },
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
