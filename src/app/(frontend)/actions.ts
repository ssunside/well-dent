
'use server'

import config from '@payload-config'
import { getPayload, type Where } from 'payload'
import { appAuth } from '@/lib/app-auth'
import { isDentalSpecialization, type DentalSpecialization } from '@/lib/clinic/specializations'
import { isValidPhilippineMobileNumber, normalizePhilippineMobileNumber } from '@/lib/clinic/contact'
import { personNameError } from '@/lib/clinic/name'

export type ActionResult = {
  ok: boolean
  message: string
  fieldErrors?: Record<string, string>
  id?: string
}

const fail = (message: string, fieldErrors?: Record<string, string>): ActionResult => ({
  ok: false,
  message,
  fieldErrors,
})
const success = (message: string, id?: string): ActionResult => ({ ok: true, message, id })
const clean = (value: unknown) => String(value ?? '').trim()

const toRelationId = (value: unknown): number => {
  const raw =
    typeof value === 'object' && value !== null && 'id' in value
      ? (value as { id: unknown }).id
      : value

  const id = typeof raw === 'number' ? raw : Number(String(raw).trim())

  if (!Number.isSafeInteger(id) || id <= 0) {
    throw new Error('Invalid relationship ID.')
  }

  return id
}

const weakPassword = (value: string) =>
  value.length < 8 || !/[a-z]/.test(value) || !/[A-Z]/.test(value) || !/\d/.test(value)
const PASSWORD_RULE = 'Use at least 8 characters with uppercase, lowercase, and a number.'

// Validates and de-duplicates a list of unavailable dates; returns null when any entry is invalid.
function normalizeUnavailableDates(value: unknown) {
  if (!Array.isArray(value) || value.length > 800) return null
  const seen = new Set<string>()
  const entries: { date: string; reason: string }[] = []
  for (const item of value) {
    const date = clean((item as { date?: unknown })?.date).slice(0, 10)
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(`${date}T00:00:00Z`)))
      return null
    if (seen.has(date)) continue
    seen.add(date)
    entries.push({
      date,
      reason: clean((item as { reason?: unknown }).reason).slice(0, 120) || 'Unavailable',
    })
  }
  return entries.sort((a, b) => a.date.localeCompare(b.date))
}
const idOfRelationship = (value: unknown) =>
  typeof value === 'object' && value !== null && 'id' in value
    ? String((value as { id: string | number }).id)
    : String(value)

const clinicToday = () => {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Manila',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date())
  const part = (type: string) => parts.find((item) => item.type === type)?.value ?? ''
  return `${part('year')}-${part('month')}-${part('day')}`
}

const patientCancellationError = (appointmentDate: unknown) => {
  const date = clean(appointmentDate).slice(0, 10)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return 'The appointment date is invalid.'
  const today = clinicToday()
  const [year, month, day] = today.split('-').map(Number)
  const [appointmentYear, appointmentMonth, appointmentDay] = date.split('-').map(Number)
  const daysUntilAppointment =
    (Date.UTC(appointmentYear, appointmentMonth - 1, appointmentDay) -
      Date.UTC(year, month - 1, day)) /
    86_400_000

  if (daysUntilAppointment === 0) return "Can't cancel on the same day."
  if (daysUntilAppointment === 1)
    return "You can’t cancel an appointment one day before its scheduled date."
  if (daysUntilAppointment < 0) return 'This appointment date has already passed.'
  return ''
}

export async function loginAction(input: {
  email: string
  password: string
  remember?: boolean
  expectedRole?: 'patient' | 'admin'
}): Promise<ActionResult> {
  const email = clean(input.email).toLowerCase()
  const password = clean(input.password)
  if (!email || !password) return fail('Email and password are required.')
  try {
    const user = await appAuth.login(email, password, Boolean(input.remember))
    if ((user as { status?: string }).status !== 'active') {
      await appAuth.logout()
      return fail('This account is inactive. Please contact the clinic.')
    }
    const role = (user as { role?: string }).role
    if (input.expectedRole && role !== input.expectedRole) {
      await appAuth.logout()
      return fail(
        input.expectedRole === 'admin'
          ? 'This account does not have administrator access.'
          : 'Administrator accounts must use the Admin Login portal.',
      )
    }
    return success(
      role === 'admin'
        ? 'Administrator access verified. Opening the clinic dashboard.'
        : 'Welcome back to WellDent Dental Care.',
    )
  } catch {
    return fail('Invalid email or password.')
  }
}

export async function registerAction(input: {
  firstName: string
  lastName: string
  email: string
  contactNumber: string
  password: string
  confirmPassword: string
}): Promise<ActionResult> {
  const firstName = clean(input.firstName)
  const lastName = clean(input.lastName)
  const email = clean(input.email).toLowerCase()
  const contactNumber = normalizePhilippineMobileNumber(input.contactNumber)
  const password = String(input.password ?? '')
  const confirmPassword = String(input.confirmPassword ?? '')
  const fieldErrors: Record<string, string> = {}

  const firstNameError = personNameError('First name', firstName)
  const lastNameError = personNameError('Last name', lastName)
  if (firstNameError) fieldErrors.firstName = firstNameError
  if (lastNameError) fieldErrors.lastName = lastNameError
  if (!email) fieldErrors.email = 'Email address is required.'
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    fieldErrors.email = 'Enter a valid email address.'
  }
  if (!contactNumber) fieldErrors.contactNumber = 'Contact number is required.'
  else if (!isValidPhilippineMobileNumber(contactNumber))
    fieldErrors.contactNumber = 'Use the format +63 9XXXXXXXXX.'
  if (!password) fieldErrors.password = 'Password is required.'
  else if (
    password.length < 8 ||
    !/[a-z]/.test(password) ||
    !/[A-Z]/.test(password) ||
    !/\d/.test(password)
  ) {
    fieldErrors.password = 'Use at least 8 characters with uppercase, lowercase, and a number.'
  }
  if (!confirmPassword) fieldErrors.confirmPassword = 'Confirm your password.'
  else if (password !== confirmPassword) {
    fieldErrors.confirmPassword = 'Passwords do not match.'
  }
  if (Object.keys(fieldErrors).length > 0) {
    return fail('Please correct the highlighted fields.', fieldErrors)
  }

  try {
    const payload = await getPayload({ config })
    await payload.create({
      collection: 'users',
      overrideAccess: false,
      draft: false,
      data: {
        firstName,
        lastName,
        email,
        contactNumber,
        password,
        role: 'patient',
        status: 'active',
      },
    })
    return success('Account created successfully! You can now log in to your WellDent account.')
  } catch (error) {
    const message = error instanceof Error ? error.message.toLowerCase() : ''
    let details = ''
    try {
      details = JSON.stringify(error).toLowerCase()
    } catch {
      // Some framework errors contain circular metadata; the message remains usable.
    }
    if (
      message.includes('email') ||
      message.includes('unique') ||
      details.includes('email') ||
      details.includes('unique')
    ) {
      return fail('An account with this email already exists.', {
        email: 'An account with this email already exists.',
      })
    }
    return fail('Registration could not be completed. Please try again.')
  }
}

export async function logoutAction(): Promise<ActionResult> {
  await appAuth.logout()
  return success('You have been signed out.')
}

type MutationInput = {
  operation: string
  id?: string
  data?: Record<string, unknown>
}

export async function mutateAction(input: MutationInput): Promise<ActionResult> {
  const user = await appAuth.currentUser()
  if (!user) return fail('Your session has expired. Please sign in again.')
  const payload = await getPayload({ config })
  const role = (user as { role?: string }).role
  const data = input.data ?? {}

  try {
    if (input.operation === 'book') {
      if (role !== 'patient') return fail('Only patients can book appointments.')
      const date = clean(data.date)
      const time = clean(data.time)
      const dentist = clean(data.dentist)
      const service = clean(data.service)
      if (!date || !time || !dentist || !service) return fail('Complete every booking step.')
      await payload.create({
        collection: 'appointments',
        overrideAccess: false,
        user,
        data: {
          appointmentCode: `WD-${Date.now().toString(36).toUpperCase()}`,
          patient: user.id,
          dentist: toRelationId(dentist),
          service: toRelationId(service),
          date,
          time,
          status: 'confirmed',
          priceSnapshot: 0,
          durationSnapshot: 30,
        },
      })
      return success(
        'Appointment Successfully Booked! Your appointment has been automatically confirmed. We look forward to seeing you!',
      )
    }

    if (input.operation === 'cancel-appointment') {
      if (!input.id) return fail('Appointment not found.')
      const appointment = await payload.findByID({
        collection: 'appointments',
        id: input.id,
        overrideAccess: false,
        user,
        depth: 0,
      })
      if (appointment.status !== 'confirmed')
        return fail('Only confirmed appointments can be cancelled.')
      if (role === 'patient') {
        const cancellationError = patientCancellationError(appointment.date)
        if (cancellationError) return fail(cancellationError)
      }
      await payload.update({
        collection: 'appointments',
        id: input.id,
        overrideAccess: false,
        user,
        data: {
          status: 'cancelled',
          cancellationReason: clean(data.reason) || 'Cancelled by user',
        },
      })
      return success('The appointment has been cancelled and the time slot is available again.')
    }

    if (input.operation === 'complete-appointment') {
      if (role !== 'admin' || !input.id) return fail('Administrator access is required.')
      await payload.update({
        collection: 'appointments',
        id: input.id,
        overrideAccess: false,
        user,
        data: { status: 'completed', completedAt: new Date().toISOString() },
      })
      return success('Appointment marked as completed.')
    }

    if (input.operation === 'reschedule-appointment') {
      if (role !== 'admin' || !input.id) return fail('Administrator access is required.')
      await payload.update({
        collection: 'appointments',
        id: input.id,
        overrideAccess: false,
        user,
        data: {
          dentist: toRelationId(data.dentist),
          date: clean(data.date),
          time: clean(data.time),
          status: 'confirmed',
        },
      })
      return success('Appointment schedule and dentist assignment updated.')
    }

    if (input.operation === 'review') {
      if (role !== 'patient') return fail('Only patients can submit reviews.')
      await payload.create({
        collection: 'reviews',
        overrideAccess: false,
        user,
        data: {
          appointment: toRelationId(data.appointment),
          patient: user.id,
          dentist: toRelationId(data.dentist),
          service: toRelationId(data.service),
          rating: Number(data.rating),
          feedback: clean(data.feedback),
          moderationStatus: 'visible',
        },
      })
      return success('Thank you. Your review has been submitted.')
    }

    if (input.operation === 'mark-notification' && input.id) {
      await payload.update({
        collection: 'notifications',
        id: input.id,
        overrideAccess: false,
        user,
        data: { read: true },
      })
      return success('Notification marked as read.')
    }

    if (input.operation === 'mark-all-notifications') {
      await payload.update({
        collection: 'notifications',
        where: { recipient: { equals: user.id } },
        overrideAccess: false,
        user,
        data: { read: true },
      })
      return success('All notifications marked as read.')
    }

    if (input.operation === 'clear-notifications') {
      await payload.delete({
        collection: 'notifications',
        where: { and: [{ recipient: { equals: user.id } }, { read: { equals: true } }] },
        overrideAccess: false,
        user,
      })
      return success('Read notifications cleared.')
    }

    if (input.operation === 'update-profile') {
      const firstName = clean(data.firstName)
      const lastName = clean(data.lastName)
      const contactNumber = normalizePhilippineMobileNumber(data.contactNumber)
      const errors: Record<string, string> = {}
      const firstNameError = personNameError('First name', firstName)
      const lastNameError = personNameError('Last name', lastName)
      if (firstNameError) errors.firstName = firstNameError
      if (lastNameError) errors.lastName = lastNameError
      if (!contactNumber) errors.contactNumber = 'Contact number is required.'
      else if (!isValidPhilippineMobileNumber(contactNumber))
        errors.contactNumber = 'Use the format +63 9XXXXXXXXX.'
      if (Object.keys(errors).length) return fail('Please correct the highlighted fields.', errors)
      const updateData: Record<string, unknown> = {
        firstName,
        lastName,
        contactNumber,
      }

      if (data.photoChanged === true) {
        if (role !== 'admin') return fail('Only administrators can change this profile picture.')

        const photo = String(data.photo ?? '')
        if (!photo) {
          updateData.profileImage = null
        } else {
          const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(photo)
          if (!match) return fail('The profile picture could not be processed.')

          const bytes = Buffer.from(match[2], 'base64')
          if (!bytes.length) return fail('The profile picture is empty.')
          if (bytes.length > 5 * 1024 * 1024)
            return fail('The profile picture must be 5 MB or smaller.')

          const extension =
            match[1] === 'image/png' ? 'png' : match[1] === 'image/webp' ? 'webp' : 'jpg'

          const media = await payload.create({
            collection: 'media',
            overrideAccess: false,
            user,
            data: { alt: `${firstName} ${lastName} profile photo` },
            file: {
              data: bytes,
              mimetype: match[1],
              name: `admin-profile-${Date.now()}.${extension}`,
              size: bytes.length,
            },
          })

          updateData.profileImage = media.id
        }
      }

      await payload.update({
        collection: 'users',
        id: user.id,
        overrideAccess: false,
        user,
        data: updateData,
      })
      return success('Profile changes saved.')
    }

    if (input.operation === 'change-password') {
      const current = String(data.currentPassword ?? '')
      const next = String(data.newPassword ?? '')
      const confirmation = String(data.confirmPassword ?? '')
      const errors: Record<string, string> = {}
      if (!current) errors.currentPassword = 'Current password is required.'
      if (!next) errors.newPassword = 'New password is required.'
      else if (weakPassword(next)) errors.newPassword = PASSWORD_RULE
      else if (next === current)
        errors.newPassword = 'New password must be different from your current password.'
      if (!confirmation) errors.confirmPassword = 'Confirm your new password.'
      else if (confirmation !== next) errors.confirmPassword = 'Passwords do not match.'
      if (Object.keys(errors).length) return fail('Please correct the highlighted fields.', errors)
      try {
        await payload.login({ collection: 'users', data: { email: user.email, password: current } })
      } catch {
        return fail('Current password is incorrect.', {
          currentPassword: 'Current password is incorrect.',
        })
      }
      await payload.update({
        collection: 'users',
        id: user.id,
        overrideAccess: false,
        user,
        data: { password: next },
      })
      try {
        await appAuth.login(user.email, next, false)
      } catch {
        // The password is already changed; the user can sign in again if the session was reset.
      }
      return success('Your password has been updated.')
    }

    if (role !== 'admin') return fail('Administrator access is required.')

    if (input.operation === 'save-service') {
      const name = clean(data.name)
      if (!name) return fail('Service name is required.', { name: 'Service name is required.' })
      const serviceData = {
        name,
        description: clean(data.description),
        price: Number(data.price),
        durationMinutes: Number(data.durationMinutes),
        icon: (clean(data.icon) || 'tooth') as 'tooth',
        active: Boolean(data.active),
      }
      if (input.id) {
        await payload.update({
          collection: 'dental-services',
          id: input.id,
          overrideAccess: false,
          user,
          data: serviceData,
        })
      } else {
        // Re-adding a previously deleted service restores its archived record instead of colliding on the unique name.
        const archived = await payload.find({
          collection: 'dental-services',
          overrideAccess: false,
          user,
          limit: 1,
          depth: 0,
          where: { and: [{ name: { equals: name } }, { archived: { equals: true } }] },
        })
        if (archived.docs[0]) {
          await payload.update({
            collection: 'dental-services',
            id: archived.docs[0].id,
            overrideAccess: false,
            user,
            data: { ...serviceData, archived: false },
          })
        } else {
          await payload.create({
            collection: 'dental-services',
            overrideAccess: false,
            user,
            data: serviceData,
          })
        }
      }
      return success('Dental service saved.')
    }

    if (input.operation === 'archive-service' && input.id) {
      await payload.update({
        collection: 'dental-services',
        id: input.id,
        overrideAccess: false,
        user,
        data: { archived: true },
      })
      return success('Service deleted from active listings. Appointment history was preserved.')
    }

    if (input.operation === 'toggle-service' && input.id) {
      await payload.update({
        collection: 'dental-services',
        id: input.id,
        overrideAccess: false,
        user,
        data: { active: Boolean(data.active) },
      })
      return success('Service availability updated.')
    }

    if (input.operation === 'save-dentist') {
      const fullName = clean(data.fullName)
      const email = clean(data.email).toLowerCase()
      const specialization = clean(data.specialization)
      const requestedServices = Array.isArray(data.services)
        ? [...new Set(data.services.map((value) => idOfRelationship(value)).filter(Boolean))]
        : []
      const errors: Record<string, string> = {}
      const fullNameError = personNameError('Full name', fullName)
      if (fullNameError) errors.fullName = fullNameError
      if (!isDentalSpecialization(specialization))
        errors.specialization = 'Choose a valid specialization.'
      if (!email) errors.email = 'Email address is required.'
      else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
        errors.email = 'Enter a valid email address.'
      const contactNumber = normalizePhilippineMobileNumber(data.contactNumber)
      if (!contactNumber) errors.contactNumber = 'Contact number is required.'
      else if (!isValidPhilippineMobileNumber(contactNumber))
        errors.contactNumber = 'Use the format +63 9XXXXXXXXX.'
      if (!requestedServices.length) errors.services = 'Select at least one service.'
      if (Object.keys(errors).length) return fail('Please correct the highlighted fields.', errors)
      const validSpecialization = specialization as DentalSpecialization
      const eligibleServices = await payload.find({
        collection: 'dental-services',
        overrideAccess: false,
        user,
        depth: 0,
        limit: 100,
        where: {
          and: [
            { id: { in: requestedServices } },
            { active: { equals: true } },
            { archived: { not_equals: true } },
          ],
        },
      })
      let legacyServiceIds: string[] = []
      if (input.id) {
        const currentDentist = await payload.findByID({
          collection: 'dentists',
          id: input.id,
          overrideAccess: false,
          user,
          depth: 0,
        })
        const currentIds = (currentDentist.services ?? []).map(idOfRelationship)
        legacyServiceIds = requestedServices.filter(
          (id) =>
            currentIds.includes(id) &&
            !eligibleServices.docs.some((service) => String(service.id) === id),
        )
      }
      if (
        !eligibleServices.docs.length ||
        eligibleServices.docs.length + legacyServiceIds.length !== requestedServices.length
      ) {
        return fail('One or more selected services are no longer available.', {
          services: 'Refresh the form and select active services.',
        })
      }
      if (email) {
        const duplicateConditions: Where[] = [{ email: { equals: email } }]
        if (input.id) duplicateConditions.push({ id: { not_equals: input.id } })
        const duplicate = await payload.count({
          collection: 'dentists',
          overrideAccess: false,
          user,
          where: { and: duplicateConditions },
        })
        if (duplicate.totalDocs)
          return fail('A dentist with this email already exists.', {
            email: 'This email is already in use.',
          })
      }
      let profileImage: string | null | undefined
      if (data.photoChanged === true) {
        const photo = String(data.photo ?? '')
        if (!photo) profileImage = null
        else {
          const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(photo)
          if (!match) return fail('The profile picture could not be processed.')
          const bytes = Buffer.from(match[2], 'base64')
          if (!bytes.length) return fail('The profile picture is empty.')
          if (bytes.length > 5 * 1024 * 1024)
            return fail('The profile picture must be 5 MB or smaller.')
          const extension =
            match[1] === 'image/png' ? 'png' : match[1] === 'image/webp' ? 'webp' : 'jpg'
          const media = await payload.create({
            collection: 'media',
            overrideAccess: false,
            user,
            data: { alt: `${fullName} profile photo` },
            file: {
              data: bytes,
              mimetype: match[1],
              name: `dentist-${Date.now()}.${extension}`,
              size: bytes.length,
            },
          })
          profileImage = String(media.id)
        }
      }
      const dentistData = {
        fullName,
        email,
        contactNumber,
        specialization: validSpecialization,
        services: requestedServices.map(toRelationId),
        ...(data.photoChanged === true
          ? {
              profileImage: profileImage ? toRelationId(profileImage) : null,
            }
          : {}),
      }
      if (input.id) {
        await payload.update({
          collection: 'dentists',
          id: input.id,
          overrideAccess: false,
          user,
          data: dentistData,
        })
        return success('Dentist record saved.', input.id)
      }
      const created = await payload.create({
        collection: 'dentists',
        overrideAccess: false,
        user,
        data: { ...dentistData, active: true },
      })
      return success('Dentist record saved.', String(created.id))
    }

    if (input.operation === 'archive-dentist' && input.id) {
      await payload.update({
        collection: 'dentists',
        id: input.id,
        overrideAccess: false,
        user,
        data: { archived: true, archivedAt: new Date().toISOString() },
      })
      return success('Dentist moved to the Dentist Archive. Appointment history was preserved.')
    }

    if (input.operation === 'restore-dentist' && input.id) {
      await payload.update({
        collection: 'dentists',
        id: input.id,
        overrideAccess: false,
        user,
        data: { archived: false },
      })
      return success('Dentist restored to the active list.')
    }

    if (input.operation === 'delete-dentist-permanent' && input.id) {
      const dentist = await payload.findByID({
        collection: 'dentists',
        id: input.id,
        overrideAccess: false,
        user,
        depth: 0,
      })
      if (!dentist.archived) return fail('Only archived dentists can be permanently deleted.')
      const [appointments, reviews] = await Promise.all([
        payload.count({
          collection: 'appointments',
          overrideAccess: true,
          where: { dentist: { equals: input.id } },
        }),
        payload.count({
          collection: 'reviews',
          overrideAccess: true,
          where: { dentist: { equals: input.id } },
        }),
      ])
      if (appointments.totalDocs + reviews.totalDocs > 0) {
        return fail('This dentist has appointment history, so the record must stay in the archive.')
      }
      await payload.delete({ collection: 'dentists', id: input.id, overrideAccess: false, user })
      return success('Archived dentist permanently deleted.')
    }

    if (input.operation === 'save-schedule') {
      const unavailableDates = normalizeUnavailableDates(data.unavailableDates ?? [])
      if (!unavailableDates) return fail('Enter valid unavailable dates.')
      const label = clean(data.label)
      const dentistId = clean(data.dentist)
      const workingDays = Array.isArray(data.workingDays) ? data.workingDays.map(clean) : []
      const startTime = clean(data.startTime)
      const endTime = clean(data.endTime)
      const slotMinutes = Number(data.slotMinutes)
      const timeMinutes = (value: string) => {
        const [hour, minute] = value.split(':').map(Number)
        return hour * 60 + minute
      }

      const errors: Record<string, string> = {}
      if (!label) errors.label = 'Schedule label is required.'
      if (!dentistId) errors.dentist = 'Choose a dentist.'
      if (
        !workingDays.length ||
        workingDays.some((day) => !['1', '2', '3', '4', '5'].includes(day))
      )
        errors.workingDays = 'Choose at least one weekday.'
      if (
        !Number.isInteger(slotMinutes) ||
        slotMinutes < 15 ||
        timeMinutes(endTime) - timeMinutes(startTime) < slotMinutes
      )
        errors.hours = 'Choose valid hours and slot duration.'
      if (Object.keys(errors).length) return fail('Please correct the highlighted fields.', errors)
      const dentist = await payload.findByID({
        collection: 'dentists',
        id: dentistId,
        overrideAccess: false,
        user,
        depth: 0,
      })
      if (dentist.archived)
        return fail('Archived dentists cannot have schedules.', {
          dentist: 'Choose an active dentist.',
        })
      const scheduleData = {
        label,
        dentist: toRelationId(dentistId),
        workingDays: workingDays as ('1' | '2' | '3' | '4' | '5' | '6')[],
        startTime,
        endTime,
        slotMinutes,
        active: Boolean(data.active),
        unavailableDates,
      }
      if (input.id) {
        await payload.update({
          collection: 'dentist-schedules',
          id: input.id,
          overrideAccess: false,
          user,
          data: scheduleData,
        })
        return success('Dentist schedule synchronized with booking.', input.id)
      }

      const createdSchedule = await payload.create({
        collection: 'dentist-schedules',
        overrideAccess: false,
        user,
        data: scheduleData,
      })
      return success('Dentist schedule synchronized with booking.', String(createdSchedule.id))
    }

    if (input.operation === 'update-unavailable-dates' && input.id) {
      const unavailableDates = normalizeUnavailableDates(data.unavailableDates)
      if (!unavailableDates) return fail('Enter valid unavailable dates.')
      await payload.update({
        collection: 'dentist-schedules',
        id: input.id,
        overrideAccess: false,
        user,
        data: { unavailableDates },
      })
      return success('Unavailable dates updated. Patient booking now reflects the change.')
    }

    if (input.operation === 'delete-schedule' && input.id) {
      await payload.delete({
        collection: 'dentist-schedules',
        id: input.id,
        overrideAccess: false,
        user,
      })
      return success('Schedule deleted. Appointment history was preserved.')
    }

    if (input.operation === 'update-patient' && input.id) {
      const firstName = clean(data.firstName)
      const lastName = clean(data.lastName)
      const contactNumber = normalizePhilippineMobileNumber(data.contactNumber)
      const errors: Record<string, string> = {}
      const firstNameError = personNameError('First Name', firstName)
      const lastNameError = personNameError('Last Name', lastName)
      if (firstNameError) errors.firstName = firstNameError
      if (lastNameError) errors.lastName = lastNameError
      if (!contactNumber) errors.contactNumber = 'Contact Number is required.'
      else if (!isValidPhilippineMobileNumber(contactNumber))
        errors.contactNumber = 'Use the format +63 9XXXXXXXXX.'
      if (Object.keys(errors).length) return fail('Please correct the highlighted fields.', errors)
      await payload.update({
        collection: 'users',
        id: input.id,
        overrideAccess: false,
        user,
        data: { firstName, lastName, contactNumber },
      })
      return success('Patient information updated.')
    }

    if (input.operation === 'moderate-review' && input.id) {
      await payload.update({
        collection: 'reviews',
        id: input.id,
        overrideAccess: false,
        user,
        data: { moderationStatus: clean(data.moderationStatus) as 'visible' | 'hidden' },
      })
      return success('Review moderation updated.')
    }

    return fail('This action is not available.')
  } catch (error) {
    const seen = new Set<unknown>()
    let cause: unknown = error
    while (cause && typeof cause === 'object' && !seen.has(cause)) {
      seen.add(cause)
      const e = cause as { code?: string; constraint?: string; message?: string; cause?: unknown }
      if (e.code === '23P01' || /appointments_no_(dentist|patient)_overlap|overlaps an existing patient or dentist appointment/i.test(`${e.constraint ?? ''} ${e.message ?? ''}`)) {
        return fail('This time slot has already been booked. Please select another available time.')
      }
      cause = e.cause
    }
    return fail(error instanceof Error ? error.message : 'The request could not be completed.')
  }
}


// Sends a password-reset email only for patient accounts. The response is deliberately
// identical for unknown/admin emails to avoid revealing which addresses are registered.
export async function forgotPasswordAction(input: { email: string }): Promise<ActionResult> {
  const email = clean(input.email).toLowerCase()
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return fail('Enter a valid email address.', { email: 'Enter a valid email address.' })
  }

  try {
    const payload = await getPayload({ config })
    const matchingUsers = await payload.find({
      collection: 'users',
      overrideAccess: true,
      limit: 1,
      depth: 0,
      where: { email: { equals: email } },
    })
    const patient = matchingUsers.docs[0] as
      | ({ id: string | number; role?: string; status?: string } & Record<string, unknown>)
      | undefined

    if (patient?.role === 'patient' && patient.status !== 'inactive') {
      await payload.forgotPassword({
        collection: 'users',
        overrideAccess: true,
        data: { email },
      })
    }
  } catch (error) {
    // Keep the public response generic; server logs retain the underlying delivery error.
    console.error('WellDent forgot-password request failed:', error)
  }

  return success(
    'If a patient account exists for that email address, a password reset link has been sent. Please check your inbox and spam folder.',
  )
}

export async function resetPatientPasswordAction(input: {
  token: string
  password: string
  confirmPassword: string
}): Promise<ActionResult> {
  const token = clean(input.token)
  const password = String(input.password ?? '')
  const confirmPassword = String(input.confirmPassword ?? '')
  const errors: Record<string, string> = {}

  if (!token) errors.password = 'The reset link is missing or invalid. Request a new link.'
  if (!password) errors.password = 'Enter your new password.'
  else if (weakPassword(password)) errors.password = PASSWORD_RULE
  if (!confirmPassword) errors.confirmPassword = 'Confirm your new password.'
  else if (confirmPassword !== password)
    errors.confirmPassword = 'Passwords do not match.'

  if (Object.keys(errors).length) return fail('Please correct the highlighted fields.', errors)

  try {
    const payload = await getPayload({ config })
    await payload.resetPassword({
      collection: 'users',
      overrideAccess: true,
      data: { token, password },
    })
    return success('Your password has been reset successfully. You can now sign in with your new password.')
  } catch (error) {
    console.error('WellDent password reset failed:', error)
    return fail('This reset link is invalid, expired, or already used. Please request a new password reset link.')
  }
}
