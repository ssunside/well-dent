
'use client'

import { useEffect, useState } from 'react'
import { Button, Card, Field, Icon, PageTitle, inputClass } from '@/components/ui/ui'
import { BookingCalendar } from '@/components/ui/BookingCalendar'
import { DentistAvatar } from '@/components/ui/DentistPhotos'
import { idOf, money, prettyDate, prettyTime, clinicDate } from '@/lib/clinic/format'
import {
  WEEKEND_MESSAGE,
  isWeekend,
  dentistIsAvailable,
  activeSchedules,
  stateLabel,
  getSlots,
  validateSlot,
} from '@/lib/clinic/availability'
import type { ClinicData, RunAction, User } from '@/lib/clinic/types'

export function Booking({ data, user, run }: { data: ClinicData; user: User; run: RunAction }) {
  const activeServices = data.services.filter((service) => service.active && !service.archived)
  const [step, setStep] = useState(1)
  const [serviceId, setServiceId] = useState('')
  const [dentistId, setDentistId] = useState('')
  const [date, setDate] = useState('')
  const [time, setTime] = useState('')
  const [month, setMonth] = useState(() => clinicDate().slice(0, 7))
  const [clock, setClock] = useState(() => Date.now())
  const [bookingError, setBookingError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [rejected, setRejected] = useState<Record<string, boolean>>({})

  useEffect(() => {
    const timer = window.setInterval(() => setClock(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [])

  const selectedService = activeServices.find((service) => idOf(service) === serviceId)

  const availableDentists = data.dentists.filter(
    (dentist) =>
      dentistIsAvailable(data, dentist.id) &&
      (dentist.services ?? []).some((service) => idOf(service) === serviceId) &&
      activeSchedules(data, dentist.id).length > 0,
  )

  const selectedDentist = availableDentists.find((dentist) => idOf(dentist) === dentistId)

  const slotsInfo = (day: string, now = clock) =>
    !day || day <= clinicDate(new Date(now)) ? [] : getSlots(
      data,
      dentistId,
      day,
      selectedService?.durationMinutes ?? 0,
      undefined,
      now,
      user.id,
    ).map((item) =>
      item.state === 'available' && rejected[`${dentistId}:${day}:${item.slot}`]
        ? { ...item, state: 'booked' as const }
        : item,
    )

  const slotsFor = (day: string, now = clock) =>
    slotsInfo(day, now)
      .filter((item) => item.state === 'available')
      .map((item) => item.slot)

  const allSlots = slotsInfo(date)
  const openSlots = allSlots.filter((item) => item.state === 'available').map((item) => item.slot)

  const canNext =
    step === 1 ? !!selectedService : step === 2 ? !!selectedDentist : openSlots.includes(time)

  const changeStep = (nextStep: number) => {
    setBookingError('')
    setStep(nextStep)
  }

  const confirm = async () => {
    if (!date || date <= clinicDate()) {
      setBookingError('Same-day bookings are not allowed. Please select tomorrow or a later available date.')
      setDate('')
      setTime('')
      setStep(3)
      return
    }
    const conflict = validateSlot(
      data,
      dentistId,
      date,
      selectedService?.durationMinutes ?? 0,
      time,
      undefined,
      user.id,
    )

    if (conflict) {
      setBookingError(conflict)
      setStep(3)
      return
    }

    if (!slotsFor(date, Date.now()).includes(time)) {
      setBookingError(
        isWeekend(date)
          ? WEEKEND_MESSAGE
          : 'That time is no longer available. Please select another available schedule.',
      )
      setStep(3)
      return
    }

    setSubmitting(true)

    const result = await run({
      operation: 'book',
      data: { service: serviceId, dentist: dentistId, date, time },
    })

    setSubmitting(false)

    if (!result.ok) {
      if (/reserved|slot|unavailable|working hours|passed/i.test(result.message))
        setRejected((previous) => ({ ...previous, [`${dentistId}:${date}:${time}`]: true }))

      setBookingError(`${result.message} Please select another available schedule.`)
      setTime('')
      setStep(3)
    } else {
      setBookingError('')
      setDate('')
      setTime('')
      setStep(1)
    }
  }

  return (
    <>
      <PageTitle
        title="Book an Appointment"
        description="Choose an available service, dentist, date, and time. Valid bookings are confirmed automatically."
      />

      <ol className="mb-5 grid grid-cols-2 gap-3 rounded-2xl border border-[#dfe5f2] bg-white p-3 sm:mb-7 sm:flex sm:flex-wrap sm:items-center sm:p-4">
        {['Service', 'Dentist', 'Date & Time', 'Summary'].map((label, index) => (
          <li
            key={label}
            aria-current={step === index + 1 ? 'step' : undefined}
            className="flex items-center gap-2 text-sm font-semibold"
          >
            <span
              className={`grid size-8 shrink-0 place-items-center rounded-full ${step >= index + 1 ? 'bg-[#20365F] text-white' : 'bg-[#dfe5f1] text-[#526481]'}`}
            >
              {index + 1}
            </span>
            {label}
          </li>
        ))}
      </ol>

      <Card className="border-t-4 border-t-[#315C9B] p-3 sm:p-6">
        {step === 1 && (
          <div>
            <h2 className="text-xl font-bold text-[#172B52]">Select Dental Service</h2>

            <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {activeServices.map((service) => (
                <button
                  aria-pressed={serviceId === idOf(service)}
                  key={idOf(service)}
                  onClick={() => {
                    setServiceId(idOf(service))
                    setDentistId('')
                    setDate('')
                    setTime('')
                    setBookingError('')
                    setStep(2)
                  }}
                  className={`rounded-xl border p-4 text-left sm:p-5 transition-shadow hover:shadow-sm ${serviceId === idOf(service) ? 'border-[#315C9B] bg-[#f1f5ff] ring-2 ring-[#315C9B]/15' : 'border-[#e0e6f1] hover:border-[#9fb1d5]'}`}
                >
                  <Icon name="tooth" className="size-9 text-[#315C9B]" />
                  <strong className="mt-4 block">{service.name}</strong>
                  <p className="mt-2 text-sm leading-5 text-[#526481]">{service.description}</p>

                  <div className="mt-4 flex flex-wrap justify-between gap-2 text-sm font-semibold">
                    <span>{money(service.price)}</span>
                    <span>{service.durationMinutes} min</span>
                  </div>
                </button>
              ))}
            </div>

            {!activeServices.length && (
              <p className="mt-4 text-sm text-[#526481]">
                No services are available for booking right now.
              </p>
            )}
          </div>
        )}

        {step === 2 && (
          <div>
            <h2 className="text-xl font-bold text-[#172B52]">Select Dentist</h2>

            <div className="mt-5 grid gap-4 md:grid-cols-2">
              {availableDentists.map((dentist) => (
                <button
                  key={idOf(dentist)}
                  aria-pressed={dentistId === idOf(dentist)}
                  onClick={() => {
                    setDentistId(idOf(dentist))
                    setDate('')
                    setTime('')
                    setBookingError('')
                    setStep(3)
                  }}
                  className={`flex min-w-0 items-center gap-3 rounded-xl border p-4 text-left sm:p-5 transition-shadow hover:shadow-sm ${dentistId === idOf(dentist) ? 'border-[#315C9B] bg-[#f1f5ff] ring-2 ring-[#315C9B]/15' : 'border-[#e0e6f1]'}`}
                >
                  <DentistAvatar
                    name={dentist.fullName}
                    photo={
                      typeof dentist.profileImage === 'object'
                        ? dentist.profileImage?.url ?? null
                        : null
                    }
                    className="size-14 shrink-0 text-lg"
                  />

                  <span>
                    <strong className="block text-[#172B52]">{dentist.fullName}</strong>
                    <span className="text-sm text-[#526481]">{dentist.specialization}</span>
                    <span className="mt-1 block text-xs font-semibold text-[#216e51]">
                      Available for booking
                    </span>
                  </span>
                </button>
              ))}
            </div>

            {availableDentists.length === 0 && (
              <p className="mt-6 rounded-xl bg-[#fff0f1] p-4 text-[#a5283b]">
                No available dentist is assigned to this service.
              </p>
            )}
          </div>
        )}

        {step === 3 && (
          <div>
            <h2 className="text-xl font-bold">Select Date &amp; Time</h2>

            <p className="mt-2 text-sm text-[#526481]">
              Book at least one calendar day in advance (Philippine time). Same-day bookings are not allowed. Booked and unavailable times cannot be selected.
            </p>

            <div className="mt-5 grid items-start gap-5 xl:grid-cols-[minmax(0,24rem)_minmax(0,1fr)]">
              <BookingCalendar
                month={month}
                onMonth={setMonth}
                date={date}
                onDate={(value) => {
                  setDate(value)
                  setTime('')
                  setBookingError('')
                }}
                slotsFor={slotsFor}
              />

              <div className="w-full min-w-0 sm:max-w-sm">
                <Field label={date ? `Appointment Time · ${prettyDate(date)}` : 'Appointment Time'}>
                  <select
                    className={`${inputClass} [&_option:disabled]:bg-[#eef1f6] [&_option:disabled]:text-[#6a7790]`}
                    disabled={!allSlots.length}
                    value={openSlots.includes(time) ? time : ''}
                    onChange={(event) => {
                      setTime(event.target.value)
                      setBookingError('')
                    }}
                  >
                    <option value="">
                      {allSlots.length
                        ? 'Choose a time'
                        : date
                          ? 'No times for this date'
                          : 'Select a date first'}
                    </option>

                    {allSlots.map(({ slot, state }) => (
                      <option key={slot} value={slot} disabled={state !== 'available'}>
                        {prettyTime(slot)}
                        {state !== 'available' ? ` — ${stateLabel[state]}` : ''}
                      </option>
                    ))}
                  </select>
                </Field>

                {date && (
                  <p className="mt-2 text-sm text-[#526481]">
                    {openSlots.length
                      ? `${openSlots.length} of ${allSlots.length} times available`
                      : 'No times are open on this date. Please select another date.'}
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        {step === 4 && (
          <div>
            <h2 className="text-xl font-bold">Appointment Summary</h2>

            <div className="mt-5 grid gap-4 rounded-xl border border-[#dfe5f2] bg-[#f7f9fe] p-5 md:grid-cols-2">
              {[
                ['Selected Service', selectedService?.name],
                ['Selected Dentist', selectedDentist?.fullName],
                ['Appointment Date', prettyDate(date)],
                ['Appointment Time', `${prettyTime(time)} PHT`],
                ['Service Price', money(selectedService?.price ?? 0)],
                ['Estimated Duration', `${selectedService?.durationMinutes} minutes`],
              ].map(([label, value]) => (
                <div key={label}>
                  <span className="text-sm text-[#526481]">{label}</span>
                  <strong className="mt-1 block">{value}</strong>
                </div>
              ))}
            </div>

            <p className="mt-5 rounded-xl bg-[#e9f7f1] p-4 text-sm text-[#246d52]">
              Please review your appointment summary before you confirm the Appointment
            </p>

            {!canNext && (
              <p role="alert" className="mt-3 text-sm text-[#a5283b]">
                This time is no longer available. Go back and pick another time.
              </p>
            )}
          </div>
        )}

        {step === 3 && bookingError && (
          <p role="alert" className="mt-4 rounded-xl bg-[#fff0f1] p-3 text-sm text-[#a5283b]">
            {bookingError}
          </p>
        )}

        {step > 1 && (
          <div className="mt-7 flex flex-wrap justify-between gap-3 [&>button]:flex-1 sm:[&>button]:flex-none">
            <Button variant="secondary" disabled={submitting} onClick={() => changeStep(step - 1)}>
              Back
            </Button>

            {step === 3 ? (
              <Button disabled={!canNext} onClick={() => changeStep(4)}>
                Continue
              </Button>
            ) : step === 4 ? (
              <Button disabled={!canNext || submitting} onClick={confirm}>
                {submitting ? 'Confirming…' : 'Confirm Appointment'}
              </Button>
            ) : null}
          </div>
        )}
      </Card>
    </>
  )
}
