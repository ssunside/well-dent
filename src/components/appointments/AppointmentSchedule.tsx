'use client'

import { useState } from 'react'
import { Button, Field, inputClass } from '@/components/ui/ui'
import { idOf, prettyTime } from '@/lib/clinic/format'
import {
  WEEKEND_MESSAGE,
  DENTIST_MESSAGE,
  isWeekend,
  stateLabel,
  getSlots,
  validateSlot,
} from '@/lib/clinic/availability'
import type { ClinicData, RunAction, Appointment } from '@/lib/clinic/types'

export function AppointmentSchedule({
  appointment,
  data,
  admin,
  run,
  onDone,
}: {
  appointment: Appointment
  data: ClinicData
  admin: boolean
  run: RunAction
  onDone: () => void
}) {
  const [date, setDate] = useState(appointment.date.slice(0, 10))
  const [time, setTime] = useState(appointment.time.slice(0, 5))
  const [dentist, setDentist] = useState(idOf(appointment.dentist))
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const slotsFor = (day: string, id = dentist) =>
    getSlots(data, id, day, appointment.durationSnapshot, appointment.id)
  const slots = slotsFor(date)
  const problem = validateSlot(
    data,
    dentist,
    date,
    appointment.durationSnapshot,
    time,
    appointment.id,
  )
  const chooseDate = (value: string) => {
    setDate(value)
    setError('')
  }
  const eligible = (id: string) =>
    Boolean(
      date &&
      time &&
      slotsFor(date, id).some((slot) => slot.slot === time && slot.state === 'available'),
    )

  return (
    <form
      className="mt-5 grid gap-3 rounded-2xl border border-[#dfe5f2] p-4"
      onSubmit={async (event) => {
        event.preventDefault()
        const currentProblem = validateSlot(
          data,
          dentist,
          date,
          appointment.durationSnapshot,
          time,
          appointment.id,
        )
        if (currentProblem) return setError(currentProblem)
        setBusy(true)
        const result = await run({
          operation: 'reschedule-appointment',
          id: appointment.id,
          data: { dentist, date, time },
        })
        setBusy(false)
        if (result.ok) onDone()
        else setError(result.message)
      }}
    >
      <h3 className="font-bold text-[#172B52]">
        {admin ? 'Reschedule or Reassign' : 'Reschedule Appointment'}
      </h3>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Appointment Date">
          <input
            type="date"
            className={inputClass}
            value={date}
            onChange={(event) => chooseDate(event.target.value)}
          />
        </Field>
        <Field label="Appointment Time">
          <select
            className={inputClass}
            value={time}
            onChange={(event) => {
              setTime(event.target.value)
              setError('')
            }}
          >
            <option value="">Choose a time</option>
            {time && !slots.some((item) => item.slot === time) && (
              <option value={time} disabled>
                {prettyTime(time)} — Unavailable
              </option>
            )}
            {slots.map(({ slot, state }) => (
              <option key={slot} value={slot} disabled={state !== 'available'}>
                {prettyTime(slot)}
                {state !== 'available' ? ` — ${stateLabel[state]}` : ''}
              </option>
            ))}
          </select>
        </Field>
      </div>
      {admin && (
        <Field label="Assigned Dentist">
          <select
            className={inputClass}
            value={dentist}
            onChange={(event) => {
              if (!eligible(event.target.value)) return setError(DENTIST_MESSAGE)
              setDentist(event.target.value)
              setError('')
            }}
          >
            {data.dentists
              .filter((item) => !item.archived)
              .map((item) => (
                <option
                  key={item.id}
                  value={item.id}
                  disabled={item.id !== dentist && !eligible(item.id)}
                >
                  {item.fullName}
                  {item.id !== dentist && !eligible(item.id) ? ' — Unavailable' : ''}
                </option>
              ))}
          </select>
        </Field>
      )}
      {admin && !time && (
        <p className="text-sm text-[#526481]">
          Select an appointment time to check other dentists’ availability.
        </p>
      )}
      {(error || isWeekend(date) || problem === DENTIST_MESSAGE || (time && problem)) && (
        <p role="alert" className="text-sm font-semibold text-[#a5283b]">
          {error || (isWeekend(date) ? WEEKEND_MESSAGE : problem)}
        </p>
      )}
      <div className="flex flex-wrap justify-end gap-2">
        {admin && (
          <Button
            type="button"
            variant="danger"
            disabled={busy}
            onClick={async () => {
              const result = await run({
                operation: 'cancel-appointment',
                id: appointment.id,
                data: { reason: 'Cancelled by administrator' },
              })
              if (result.ok) onDone()
              else setError(result.message)
            }}
          >
            Cancel Appointment
          </Button>
        )}
        <Button type="submit" disabled={busy || Boolean(problem)}>
          {busy ? 'Saving…' : 'Save Schedule'}
        </Button>
      </div>
    </form>
  )
}
