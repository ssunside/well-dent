import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const { loadEnvConfig } = require('@next/env') as {
  loadEnvConfig: (directory: string) => unknown
}

loadEnvConfig(process.cwd())

async function main() {
  const required = [
    'WELLDENT_ADMIN_FIRST_NAME',
    'WELLDENT_ADMIN_LAST_NAME',
    'WELLDENT_ADMIN_EMAIL',
    'WELLDENT_ADMIN_CONTACT',
    'WELLDENT_ADMIN_PASSWORD',
  ] as const

  for (const key of required) {
    if (!process.env[key]?.trim()) {
      throw new Error(`Missing environment variable: ${key}`)
    }
  }

  const { default: config } = await import('../src/payload.config')
  const { getPayload } = await import('payload')

  const payload = await getPayload({ config })

  const email = process.env.WELLDENT_ADMIN_EMAIL!.trim().toLowerCase()

  const existing = await payload.find({
    collection: 'users',
    overrideAccess: true,
    where: { email: { equals: email } },
    limit: 1,
  })

  if (existing.docs.length > 0) {
    if (existing.docs[0].role === 'admin') {
      console.log('A WellDent admin account with this email already exists.')
      return
    }

    throw new Error(
      'This email already belongs to a non-admin account. No changes were made.',
    )
  }

  await payload.create({
    collection: 'users',
    overrideAccess: true,
    draft: false,
    data: {
      firstName: process.env.WELLDENT_ADMIN_FIRST_NAME!,
      lastName: process.env.WELLDENT_ADMIN_LAST_NAME!,
      email,
      contactNumber: process.env.WELLDENT_ADMIN_CONTACT!,
      password: process.env.WELLDENT_ADMIN_PASSWORD!,
      role: 'admin',
      status: 'active',
    },
  })

  console.log('WellDent admin account created successfully.')
}

main().catch((error) => {
  console.error('Admin setup failed:', error)
  process.exitCode = 1
})
