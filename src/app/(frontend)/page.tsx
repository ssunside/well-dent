
import config from '@payload-config'
import { getPayload } from 'payload'
import { appAuth } from '@/lib/app-auth'
import WellDentApp from '@/components/WellDentApp'

export const dynamic = 'force-dynamic'

export default async function HomePage() {
  const user = await appAuth.currentUser()
  if (!user) return <WellDentApp initialUser={null} initialData={null} />

  const payload = await getPayload({ config })

  // Load the authenticated user's profile image as a populated Media relation.
  const userWithProfileImage = await payload.findByID({
    collection: 'users',
    id: user.id,
    depth: 1,
    overrideAccess: false,
    user,
  })

  const role = (user as { role?: string }).role
  const isAdmin = role === 'admin'

  if (!isAdmin) {
    const tomorrow = new Date()
    tomorrow.setDate(tomorrow.getDate() + 1)
    const tomorrowKey = tomorrow.toISOString().slice(0, 10)

    const reminders = await payload.find({
      collection: 'appointments',
      overrideAccess: false,
      user,
      depth: 1,
      where: {
        and: [
          { patient: { equals: user.id } },
          { date: { equals: tomorrowKey } },
          { status: { equals: 'confirmed' } },
        ],
      },
      limit: 100,
    })

    for (const appointment of reminders.docs) {
      const dentist =
        typeof appointment.dentist === 'object'
          ? appointment.dentist.fullName
          : 'your dentist'

      try {
        await payload.create({
          collection: 'notifications',
          overrideAccess: true,
          data: {
            recipient: user.id,
            title: 'Upcoming Appointment Reminder',
            message: `You have an upcoming dental appointment on ${appointment.date} at ${appointment.time} with ${dentist}. We look forward to seeing you!`,
            type: 'reminder',
            appointment: appointment.id,
            target: 'appointments',
            read: false,
            eventKey: `appointment:${appointment.id}:reminder:${appointment.date}`,
          },
        })
      } catch {
        // The unique event key prevents a duplicate reminder on later visits.
      }
    }
  }

  const [
    services,
    dentists,
    schedules,
    appointments,
    reviews,
    notifications,
    patients,
    activities,
  ] = await Promise.all([
    payload.find({
      collection: 'dental-services',
      overrideAccess: false,
      user,
      limit: 100,
      sort: 'name',
    }),

    // Populate each dentist's profileImage Media relation.
    payload.find({
      collection: 'dentists',
      overrideAccess: false,
      user,
      limit: 100,
      sort: 'fullName',
      depth: 1,
    }),

    payload.find({
      collection: 'dentist-schedules',
      overrideAccess: false,
      user,
      limit: 100,
      depth: 1,
    }),

    payload.find({
      collection: 'appointments',
      overrideAccess: false,
      user,
      limit: 500,
      depth: 2,
      sort: '-date',
    }),

    payload.find({
      collection: 'reviews',
      overrideAccess: false,
      user,
      limit: 500,
      depth: 2,
      sort: '-createdAt',
    }),

    payload.find({
      collection: 'notifications',
      overrideAccess: false,
      user,
      limit: 200,
      depth: 1,
      sort: '-createdAt',
    }),

    isAdmin
      ? payload.find({
          collection: 'users',
          overrideAccess: false,
          user,
          limit: 500,
          where: { role: { equals: 'patient' } },
          sort: '-createdAt',
        })
      : Promise.resolve({ docs: [] }),

    isAdmin
      ? payload.find({
          collection: 'activities',
          overrideAccess: false,
          user,
          limit: 20,
          sort: '-createdAt',
        })
      : Promise.resolve({ docs: [] }),
  ])

  return (
    <WellDentApp
      initialUser={JSON.parse(JSON.stringify(userWithProfileImage))}
      initialData={JSON.parse(
        JSON.stringify({
          services: services.docs,
          dentists: dentists.docs,
          schedules: schedules.docs,
          appointments: appointments.docs,
          reviews: reviews.docs,
          notifications: notifications.docs,
          patients: patients.docs,
          activities: activities.docs,
        }),
      )}
    />
  )
}
