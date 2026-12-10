import { idOf } from '@/lib/clinic/format'
import type { ClinicData, Schedule } from '@/lib/clinic/types'

export const WEEKEND_MESSAGE =
  'Saturday and Sunday are unavailable for appointments. Please select a weekday.'

export const DENTIST_MESSAGE =
  'This dentist is unavailable on the selected date.'

export const PATIENT_TIME_MESSAGE =
  'You already have an appointment that overlaps this time. Please select another time.'

export const weekday = (date: string) =>
  new Date(`${date.slice(0, 10)}T12:00:00Z`).getUTCDay()

export const isWeekend = (date: string) =>
  [0, 6].includes(weekday(date))

export const timeMinutes = (time: string) => {
  const [h, m] = time.split(':').map(Number)
  return h * 60 + m
}

export const workingDays = ['1', '2', '3', '4', '5']

export const validWorkingHours = (schedule: Schedule) =>
  schedule.workingDays.some((day) => workingDays.includes(day)) &&
  Number.isInteger(schedule.slotMinutes) &&
  schedule.slotMinutes > 0 &&
  timeMinutes(schedule.endTime) - timeMinutes(schedule.startTime) >=
    schedule.slotMinutes

export const dentistIsAvailable = (
  data: ClinicData,
  dentistId: string,
) => {
  const normalizedDentistId = String(dentistId)

  const dentist = data.dentists.find(
    (item) => idOf(item) === normalizedDentistId,
  )

  return Boolean(
    dentist &&
      !dentist.archived &&
      data.schedules.some(
        (schedule) =>
          idOf(schedule.dentist) === normalizedDentistId &&
          schedule.active,
      ),
  )
}

export const activeSchedules = (
  data: ClinicData,
  dentistId: string,
) =>
  data.schedules.filter(
    (schedule) =>
      idOf(schedule.dentist) === String(dentistId) &&
      schedule.active &&
      validWorkingHours(schedule),
  )

export type SlotState =
  | 'available'
  | 'booked'
  | 'unavailable'

export const stateLabel: Record<SlotState, string> = {
  available: '',
  booked: 'Booked',
  unavailable: 'Unavailable',
}

export function getSlots(
  data: ClinicData,
  dentistId: string,
  date: string,
  duration: number,
  ignoreId?: string,
  now = Date.now(),
  patientId?: string,
) {
  const schedules = activeSchedules(data, dentistId)
  const slots = new Map<string, SlotState>()

  if (
    !Number.isFinite(weekday(date)) ||
    !Number.isFinite(duration) ||
    duration <= 0
  ) {
    return []
  }

  const closed =
    !dentistIsAvailable(data, dentistId) ||
    isWeekend(date)

  const appointments = data.appointments.filter(
    (a) =>
      a.id !== ignoreId &&
      a.status === 'confirmed' &&
      a.date.slice(0, 10) === date &&
      (
        idOf(a.dentist) === String(dentistId) ||
        Boolean(
          patientId &&
            idOf(a.patient) === String(patientId),
        )
      ),
  )

  for (const schedule of schedules) {
    for (
      let minute = timeMinutes(schedule.startTime);
      minute < timeMinutes(schedule.endTime);
      minute += schedule.slotMinutes
    ) {
      const time = `${String(
        Math.floor(minute / 60),
      ).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`

      const blocked = schedule.unavailableDates?.some(
        (day) => day.date.slice(0, 10) === date,
      )

      const unavailable =
        closed ||
        blocked ||
        !schedule.workingDays.includes(String(weekday(date))) ||
        minute + duration > timeMinutes(schedule.endTime) ||
        Date.parse(`${date}T${time}:00+08:00`) <= now

      const booked = appointments.some(
        (a) =>
          minute < timeMinutes(a.time) + a.durationSnapshot &&
          minute + duration > timeMinutes(a.time),
      )

      if (slots.get(time) !== 'available') {
        slots.set(
          time,
          !unavailable
            ? booked
              ? 'booked'
              : 'available'
            : slots.get(time) ?? 'unavailable',
        )
      }
    }
  }

  return Array.from(slots, ([slot, state]) => ({
    slot,
    state,
  })).sort((a, b) => a.slot.localeCompare(b.slot))
}

export function validateSlot(
  data: ClinicData,
  dentistId: string,
  date: string,
  duration: number,
  time: string,
  ignoreId?: string,
  patientId?: string,
) {
  if (!date) {
    return 'Choose an appointment date.'
  }

  if (isWeekend(date)) {
    return WEEKEND_MESSAGE
  }

  const slots = getSlots(
    data,
    dentistId,
    date,
    duration,
    ignoreId,
    Date.now(),
    patientId,
  )

  const selected = slots.find(
    (item) => item.slot === time,
  )

  if (selected?.state === 'available') {
    return ''
  }

  if (selected?.state === 'booked') {
    return 'This time overlaps an existing patient or dentist appointment. Please select another time.'
  }

  if (!slots.some((item) => item.state !== 'unavailable')) {
    return DENTIST_MESSAGE
  }

  return 'Choose an available appointment time.'
}