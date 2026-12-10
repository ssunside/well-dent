import type { ClinicData, User, Appointment, Notification, Activity } from '@/lib/clinic/types'

export const clinicDate = (date = new Date()) =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Manila',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date)

export const fullName = (user: User | string, users: User[] = []) => {
  const item = itemOf(user, users)
  return item ? `${item.firstName} ${item.lastName}` : 'Patient'
}

export const idOf = (value: unknown) =>
  typeof value === 'object' && value !== null && 'id' in value
    ? String((value as { id: string }).id)
    : String(value ?? '')
export const itemOf = <T>(value: T | string, items: T[]) =>
  typeof value === 'object' ? value : items.find((item) => idOf(item) === value)
export const money = (value: number) =>
  new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
    maximumFractionDigits: 0,
  }).format(value)
export const peso = (value: number) =>
  new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value)
export const prettyDate = (value: string) =>
  new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).format(
    new Date(`${value.slice(0, 10)}T12:00:00`),
  )
export const prettyTime = (value: string) => {
  const [hour, minute] = value.split(':').map(Number)
  return new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' }).format(
    new Date(2026, 0, 1, hour, minute),
  )
}
export const weekdayDate = (value: string) =>
  new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${value.slice(0, 10)}T00:00:00Z`))

const codeRe = /WD-[A-Z0-9]+/

export const patientNameOf = (appointment: Appointment, patients: User[]) => {
  const patient = itemOf(appointment.patient, patients)
  const name = patient ? `${patient.firstName ?? ''} ${patient.lastName ?? ''}`.trim() : ''
  return name || null
}

// Resolves the appointment a notification or activity refers to, via its relationship or a legacy appointment code.
export const appointmentFor = (reference: unknown, text: string, data: ClinicData) => {
  const id = reference ? idOf(reference) : ''
  const byId = id ? data.appointments.find((appointment) => appointment.id === id) : undefined
  if (byId) return byId
  const code = text.match(codeRe)?.[0]
  return code
    ? data.appointments.find((appointment) => appointment.appointmentCode === code)
    : undefined
}

export const notificationText = (item: Notification, data: ClinicData, admin: boolean) => {
  if (!admin) return item.message
  const appointment = appointmentFor(item.appointment, item.message, data)
  const name = appointment ? patientNameOf(appointment, data.patients) : null
  const possessive = name ? `${name}'s` : "A patient's"
  switch (item.type) {
    case 'booking':
      return name
        ? `A new confirmed appointment has been booked by ${name}.`
        : 'A new confirmed appointment has been booked.'
    case 'cancellation':
      return `${possessive} appointment has been cancelled.`
    case 'reschedule':
      return `${possessive} appointment has been rescheduled.`
    case 'assignment':
      return `${possessive} assigned dentist has been updated.`
    case 'completed':
      return `${possessive} appointment has been marked as completed.`
    default:
      return item.message.replace(codeRe, `${possessive} appointment`)
  }
}

export const activityText = (activity: Activity, data: ClinicData) => {
  if (!codeRe.test(activity.description)) return activity.description
  const appointment = appointmentFor(activity.appointment, activity.description, data)
  const name = appointment ? patientNameOf(appointment, data.patients) : null
  return activity.description.replace(codeRe, `${name ? `${name}'s` : "A patient's"} appointment`)
}

export const appointmentFacts = (
  appointment: Appointment,
  data: ClinicData,
  admin: boolean,
): [string, string][] => [
  ['Appointment ID', appointment.appointmentCode],
  ['Patient', patientNameOf(appointment, data.patients) ?? 'Patient name unavailable'],
  ['Dental service', itemOf(appointment.service, data.services)?.name ?? 'Service unavailable'],
  ['Dentist', itemOf(appointment.dentist, data.dentists)?.fullName ?? 'Dentist unavailable'],
  ['Date', prettyDate(appointment.date)],
  ['Time', `${prettyTime(appointment.time)} PHT`],
  ['Status', !admin && appointment.status === 'confirmed' ? 'Upcoming' : appointment.status],
]
