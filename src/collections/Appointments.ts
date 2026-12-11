
import type { CollectionBeforeChangeHook, CollectionConfig, Where } from 'payload'
import {
  appAdminOnly,
  appUserOnly,
  isAppAdmin,
  isAppUser,
  patientOwnedOrAdmin,
} from '@/access/appAccess'

const relationId = (value: unknown) =>
  typeof value === 'object' && value !== null && 'id' in value
    ? String((value as { id: string | number }).id)
    : String(value)

const relationNumber = (value: unknown): number => {
  const id = Number(relationId(value))

  if (!Number.isSafeInteger(id) || id <= 0) {
    throw new Error('Invalid relationship ID.')
  }

  return id
}

const manilaDate = (date = new Date()) =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Manila',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date)

const cancellationRestriction = (appointmentDate: string) => {
  const today = manilaDate()
  const [year, month, day] = today.split('-').map(Number)
  const tomorrowDate = new Date(Date.UTC(year, month - 1, day + 1))
    .toISOString()
    .slice(0, 10)
  if (appointmentDate === today)
    return "Can't cancel on the same day."
  if (appointmentDate === tomorrowDate)
    return 'You can’t cancel an appointment one day before its scheduled date.'
  if (appointmentDate < today)
    return 'This appointment date has already passed and can no longer be cancelled.'
  return null
}

const minutes = (value: unknown) => {
  const [hour, minute] = String(value).split(':').map(Number)
  return hour * 60 + minute
}

const validateAppointment: CollectionBeforeChangeHook = async ({
  data,
  originalDoc,
  operation,
  req,
}) => {
  const user = req.user

  if (!isAppUser(user)) {
    throw new Error('You are not authorized to modify appointments.')
  }

  // PATIENT SECURITY CHECKS
  if (!isAppAdmin(user)) {
    if (operation === 'create') {
      if (
        user.role !== 'patient' ||
        relationId(data.patient) !== String(user.id)
      ) {
        throw new Error('You can only book appointments under your own account.')
      }

      if (data.status && data.status !== 'confirmed') {
        throw new Error('Invalid appointment status.')
      }
    }

    if (operation === 'update') {
      if (
        !originalDoc ||
        relationId(originalDoc.patient) !== String(user.id)
      ) {
        throw new Error('You can only modify your own appointments.')
      }

      if (originalDoc.status !== 'confirmed') {
        throw new Error('Only confirmed appointments can be cancelled.')
      }

      if (data.status === 'cancelled') {
        const restriction = cancellationRestriction(String(originalDoc.date).slice(0, 10))
        if (restriction) throw new Error(restriction)
      }

      const allowedFields = ['status', 'cancellationReason']
      const relationshipFields = ['patient', 'dentist', 'service']
      const changedProtectedFields = Object.keys(data).filter((field) => {
        if (allowedFields.includes(field)) return false
        if (!(field in originalDoc)) return false

        const currentValue = data[field]
        const originalValue = originalDoc[field as keyof typeof originalDoc]

        if (relationshipFields.includes(field)) {
          return relationId(currentValue) !== relationId(originalValue)
        }

        return JSON.stringify(currentValue) !== JSON.stringify(originalValue)
      })

      if (changedProtectedFields.length > 0) {
        throw new Error('Patients are not allowed to modify appointment details.')
      }

      if (data.status !== 'cancelled') {
        throw new Error('Patients can only cancel confirmed appointments.')
      }
    }
  }

  const next = { ...originalDoc, ...data }

  if (next.status !== 'confirmed') return data

  if (operation === 'create' && String(next.date) <= manilaDate()) {
    throw new Error('Same-day bookings are not allowed. Please select tomorrow or a later available date.')
  }

  const serviceId = relationId(next.service)
  const dentistId = relationId(next.dentist)

  const service = await req.payload.findByID({
    collection: 'dental-services',
    id: serviceId,
    overrideAccess: true,
  })

  if (!service.active || service.archived) {
    throw new Error('The selected dental service is unavailable.')
  }

  const dentist = await req.payload.findByID({
    collection: 'dentists',
    id: dentistId,
    overrideAccess: true,
  })

  if (dentist.archived) {
    throw new Error('The selected dentist is unavailable.')
  }

  const assignedServices = (dentist.services ?? []).map(relationId)

  if (!assignedServices.includes(serviceId)) {
    throw new Error('The selected dentist does not offer this dental service.')
  }

  const { docs: schedules } = await req.payload.find({
    collection: 'dentist-schedules',
    overrideAccess: true,
    limit: 100,
    where: {
      and: [
        { dentist: { equals: dentistId } },
        { active: { equals: true } },
      ],
    },
  })

  if (!schedules.length) {
    throw new Error('The selected dentist has no active working schedule.')
  }

  const appointmentDate = new Date(`${next.date}T12:00:00`)

  if (
    Number.isNaN(appointmentDate.getTime()) ||
    appointmentDate < new Date(new Date().toDateString())
  ) {
    throw new Error('Please select a valid future appointment date.')
  }

  const requestedStart = minutes(next.time)
  const requestedEnd = requestedStart + service.durationMinutes

  const workingSchedules = schedules.filter((schedule) =>
    (schedule.workingDays ?? []).includes(
      String(appointmentDate.getDay()) as never,
    ),
  )

  if (!workingSchedules.length) {
    throw new Error('The dentist is not working on the selected date.')
  }

  const eligibleSchedule = workingSchedules.find((schedule) => {
    const blocked = (schedule.unavailableDates ?? []).some(
      (item) => String(item.date).slice(0, 10) === String(next.date),
    )

    return (
      !blocked &&
      requestedStart >= minutes(schedule.startTime) &&
      requestedEnd <= minutes(schedule.endTime)
    )
  })

  if (!eligibleSchedule) {
    throw new Error("The selected time is outside the dentist's working hours.")
  }

  const scheduleChanged =
    operation === 'create' ||
    originalDoc?.date !== next.date ||
    originalDoc?.time !== next.time

  if (
    scheduleChanged &&
    Date.parse(`${next.date}T${next.time}:00+08:00`) <= Date.now()
  ) {
    throw new Error('That time has already passed. Please select a future time.')
  }

  const patientId = relationId(next.patient)

  const conditions: Where[] = [
    { date: { equals: next.date } },
    { status: { equals: 'confirmed' } },
    {
      or: [
        { dentist: { equals: dentistId } },
        { patient: { equals: patientId } },
      ],
    },
  ]

  if (originalDoc?.id) {
    conditions.push({ id: { not_equals: originalDoc.id } })
  }

  const conflicts = await req.payload.find({
    collection: 'appointments',
    overrideAccess: true,
    depth: 0,
    limit: 100,
    where: { and: conditions },
  })

  if (
    conflicts.docs.some((appointment) => {
      const existingStart = minutes(appointment.time)
      const existingEnd = existingStart + appointment.durationSnapshot

      return requestedStart < existingEnd && requestedEnd > existingStart
    })
  ) {
    throw new Error(
      'That schedule overlaps an existing patient or dentist appointment. Please select another time.',
    )
  }

  return {
    ...data,
    status: next.status ?? 'confirmed',
    priceSnapshot: service.price,
    durationSnapshot: service.durationMinutes,
  }
}

export const Appointments: CollectionConfig = {
  slug: 'appointments',

  admin: {
    group: 'WellDent',
    useAsTitle: 'appointmentCode',
  },

  access: {
    create: appUserOnly,
    read: patientOwnedOrAdmin('patient'),
    update: patientOwnedOrAdmin('patient'),
    delete: appAdminOnly,
  },

  hooks: {
    beforeChange: [validateAppointment],

    afterChange: [
      async ({ doc, previousDoc, operation, req }) => {
        const patientId = relationNumber(doc.patient)

        const adminUsers = await req.payload.find({
          collection: 'users',
          overrideAccess: true,
          where: { role: { equals: 'admin' } },
          limit: 100,
        })

        const appointmentKey = String(doc.id)

        const patientRecord = await req.payload
          .findByID({
            collection: 'users',
            id: patientId,
            depth: 0,
            overrideAccess: true,
            req,
          })
          .catch(() => null)

        const patientName =
          [patientRecord?.firstName, patientRecord?.lastName]
            .filter(Boolean)
            .join(' ')
            .trim() || ''

        const possessive = patientName
          ? `${patientName}'s`
          : "A patient's"

        const createNotification = async (
          recipient: number,
          title: string,
          message: string,
          type:
            | 'booking'
            | 'cancellation'
            | 'reschedule'
            | 'assignment'
            | 'schedule'
            | 'reminder'
            | 'completed'
            | 'registration'
            | 'review',
          eventKey: string,
          target = 'appointments',
        ) => {
          try {
            await req.payload.create({
              collection: 'notifications',
              overrideAccess: true,
              req,
              data: {
                recipient,
                title,
                message,
                type,
                appointment: doc.id,
                target,
                read: false,
                eventKey,
              },
            })
          } catch {
            // eventKey is unique, so retries stay idempotent.
          }
        }

        const notifyAdmins = async (
          title: string,
          message: string,
          type:
            | 'booking'
            | 'cancellation'
            | 'reschedule'
            | 'assignment'
            | 'completed',
          keySuffix: string,
        ) => {
          for (const admin of adminUsers.docs) {
            await createNotification(
              admin.id,
              title,
              message,
              type,
              `appointment:${appointmentKey}:${keySuffix}:admin:${admin.id}`,
              'manage-appointments',
            )
          }
        }

        const logActivity = async (
          title: string,
          description: string,
        ) => {
          await req.payload.create({
            collection: 'activities',
            overrideAccess: true,
            req,
            data: {
              title,
              description,
              actor: patientName || 'Patient',
              target: 'manage-appointments',
              appointment: doc.id,
            },
          })
        }

        if (operation === 'create' && doc.status === 'confirmed') {
          await createNotification(
            patientId,
            'Appointment Successfully Booked',
            'Your appointment has been successfully booked and automatically confirmed. We look forward to seeing you!',
            'booking',
            `appointment:${appointmentKey}:booked:patient`,
          )

          await notifyAdmins(
            'New Appointment Booked',
            patientName
              ? `A new confirmed appointment has been booked by ${patientName}.`
              : 'A new confirmed appointment has been booked.',
            'booking',
            'booked',
          )

          await logActivity(
            'New appointment booked',
            `${possessive} appointment was automatically confirmed.`,
          )
        }

        if (operation === 'update' && previousDoc?.status !== doc.status) {
          if (doc.status === 'cancelled') {
            await createNotification(
              patientId,
              'Appointment Cancelled',
              `Your appointment scheduled for ${doc.date} at ${doc.time} has been cancelled.`,
              'cancellation',
              `appointment:${appointmentKey}:cancelled`,
            )
          }

          if (doc.status === 'cancelled') {
            await notifyAdmins(
              'Appointment Cancelled',
              `${possessive} appointment has been cancelled.`,
              'cancellation',
              'cancelled',
            )

            await logActivity(
              'Appointment cancelled',
              `${possessive} appointment has been cancelled.`,
            )
          }

          if (doc.status === 'completed') {
            await logActivity(
              'Appointment completed',
              `${possessive} appointment has been marked as completed.`,
            )

            await createNotification(
              patientId,
              'Appointment Completed',
              'Your dental appointment has been marked as completed. Thank you for visiting WellDent Dental Care!',
              'completed',
              `appointment:${appointmentKey}:completed`,
            )
          }
        }

        if (
          operation === 'update' &&
          (previousDoc?.date !== doc.date ||
            previousDoc?.time !== doc.time)
        ) {
          await createNotification(
            patientId,
            'Appointment Rescheduled',
            `Your appointment has been rescheduled to ${doc.date} at ${doc.time}. Please check your appointment details.`,
            'reschedule',
            `appointment:${appointmentKey}:rescheduled:${doc.date}:${doc.time}`,
          )

          await notifyAdmins(
            'Appointment Rescheduled',
            `${possessive} appointment has been rescheduled.`,
            'reschedule',
            `rescheduled:${doc.date}:${doc.time}`,
          )

          await logActivity(
            'Appointment rescheduled',
            `${possessive} appointment has been rescheduled.`,
          )
        }

        if (
          operation === 'update' &&
          relationId(previousDoc?.dentist) !== relationId(doc.dentist)
        ) {
          await createNotification(
            patientId,
            'Dentist Assignment Updated',
            'Your assigned dentist for your upcoming appointment has been updated. Please check your appointment details.',
            'assignment',
            `appointment:${appointmentKey}:dentist:${relationId(doc.dentist)}`,
          )

          await logActivity(
            'Dentist assignment updated',
            `${possessive} assigned dentist has been updated.`,
          )
        }
      },
    ],
  },

  fields: [
    {
      name: 'appointmentCode',
      type: 'text',
      required: true,
      unique: true,
      index: true,
    },
    {
      name: 'patient',
      type: 'relationship',
      relationTo: 'users',
      required: true,
      index: true,
    },
    {
      name: 'dentist',
      type: 'relationship',
      relationTo: 'dentists',
      required: true,
      index: true,
    },
    {
      name: 'service',
      type: 'relationship',
      relationTo: 'dental-services',
      required: true,
      index: true,
    },
    {
      name: 'date',
      type: 'text',
      required: true,
      index: true,
    },
    {
      name: 'time',
      type: 'text',
      required: true,
      index: true,
    },
    {
      name: 'status',
      type: 'select',
      options: ['confirmed', 'completed', 'cancelled'],
      defaultValue: 'confirmed',
      required: true,
      index: true,
    },
    {
      name: 'priceSnapshot',
      type: 'number',
      required: true,
      min: 0,
    },
    {
      name: 'durationSnapshot',
      type: 'number',
      required: true,
      min: 15,
    },
    {
      name: 'completedAt',
      type: 'date',
    },
    {
      name: 'cancellationReason',
      type: 'text',
    },
  ],
}
