'use client'

import { useState } from 'react'
import { Button, Card, Icon } from '@/components/ui/ui'
import { itemOf, money, prettyDate, prettyTime, clinicDate } from '@/lib/clinic/format'
import type { ClinicData, RunAction, User } from '@/lib/clinic/types'
import { CancelAppointmentDialog } from '@/components/appointments/CancelAppointmentDialog'

export function PatientDashboard({
  user,
  data,
  navigate,
  run,
}: {
  user: User
  data: ClinicData
  navigate: (p: string) => void
  run: RunAction
}) {
  const upcoming = data.appointments
    .filter((a) => a.status === 'confirmed' && a.date >= clinicDate())
    .sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`))
  const next = upcoming[0]
  const [cancelId, setCancelId] = useState<string | null>(null)
  return (
    <>
      <div className="mb-7 rounded-2xl bg-gradient-to-br from-[#172B52] to-[#315C9B] p-4 text-white shadow-sm sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-widest text-blue-200">Patient portal</p>
        <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">Welcome back, {user.firstName}!</h1>
        <p className="mt-2 text-sm text-blue-100">Your smile is our priority.</p>
      </div>
      {next ? (
        <Card className="mb-6 flex flex-col items-start gap-5 border-t-4 border-t-[#315C9B] p-4 sm:p-6 md:flex-row md:items-center">
          <span className="grid size-16 shrink-0 place-items-center rounded-2xl bg-[#EAF0FF] text-[#20365F]">
            <Icon name="calendar" className="size-8" />
          </span>
          <div className="flex-1">
            <p className="text-sm text-[#657594]">Upcoming Appointment</p>
            <h2 className="mt-1 text-2xl font-bold text-[#172B52]">
              {prettyDate(next.date)} · {prettyTime(next.time)}
            </h2>
            <p className="mt-1 text-[#657594]">
              {itemOf(next.service, data.services)?.name} with{' '}
              {itemOf(next.dentist, data.dentists)?.fullName}
            </p>
          </div>
          <Button variant="danger" onClick={() => setCancelId(next.id)}>
            Cancel
          </Button>
        </Card>
      ) : (
        <Card className="mb-6 flex flex-wrap items-center justify-between gap-4 border-t-4 border-t-[#315C9B] p-4 sm:p-6">
          <div>
            <h2 className="text-xl font-bold text-[#172B52]">No upcoming appointment</h2>
            <p className="mt-1 text-[#657594]">
              Choose a service and a schedule that works for you.
            </p>
          </div>
          <Button onClick={() => navigate('book')}>Book Now</Button>
        </Card>
      )}
      <div className="grid gap-6 xl:grid-cols-2">
        <Card className="border-t-4 border-t-[#315C9B] p-4 sm:p-6">
          <div className="mb-5 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-xl font-bold text-[#172B52]">
              <Icon name="calendar" />
              Your Appointments
            </h2>
            <button
              onClick={() => navigate('appointments')}
              className="text-sm font-bold text-[#315C9B]"
            >
              View All →
            </button>
          </div>
          <div className="divide-y divide-[#e8ecf3]">
            {upcoming.slice(0, 3).map((a) => (
              <button
                key={a.id}
                onClick={() => navigate('appointments')}
                className="flex w-full items-center gap-4 rounded-xl px-2 py-4 text-left hover:bg-[#f7f9fe]"
              >
                <span className="grid size-12 place-items-center rounded-2xl bg-[#EAF0FF] text-[#20365F]">
                  <Icon name="calendar" />
                </span>
                <span>
                  <strong className="block text-[#172B52]">
                    {prettyDate(a.date)} · {prettyTime(a.time)}
                  </strong>
                  <span className="text-sm text-[#657594]">
                    {itemOf(a.service, data.services)?.name} ·{' '}
                    {itemOf(a.dentist, data.dentists)?.fullName}
                  </span>
                </span>
              </button>
            ))}
            {upcoming.length === 0 && (
              <p className="py-8 text-center text-sm text-[#657594]">No upcoming appointments.</p>
            )}
          </div>
        </Card>
        <Card className="border-t-4 border-t-[#315C9B] p-4 sm:p-6">
          <h2 className="mb-5 flex items-center gap-2 text-xl font-bold text-[#172B52]">
            <Icon name="tooth" />
            Dental Services
          </h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {data.services
              .filter((s) => s.active && !s.archived)
              .slice(0, 4)
              .map((service) => (
                <div key={service.id} className="rounded-xl border border-[#e0e6f1] bg-[#f7f9fe] p-4">
                  <span className="grid size-10 place-items-center rounded-xl bg-[#e3ebff] text-[#20365F]">
                    <Icon name="tooth" />
                  </span>
                  <strong className="mt-3 block text-[#172B52]">{service.name}</strong>
                  <span className="text-sm text-[#657594]">
                    {money(service.price)} · {service.durationMinutes} min
                  </span>
                </div>
              ))}
          </div>
          <Button onClick={() => navigate('services')} className="mt-5 w-full">
            Explore Services
          </Button>
        </Card>
      </div>
      <div className="mt-6 flex items-center gap-4 rounded-[20px] bg-[#e6edff] p-4 sm:p-6">
        <Icon name="tooth" className="size-12 shrink-0 text-[#20365F]" />
        <div>
          <h2 className="text-xl font-bold text-[#172B52]">Take care of your smile!</h2>
          <p className="text-[#657594]">
            Regular dental visits help you maintain good oral health.
          </p>
        </div>
      </div>
      {cancelId && (
        <CancelAppointmentDialog
          appointmentId={cancelId}
          run={run}
          onClose={() => setCancelId(null)}
        />
      )}
    </>
  )
}
