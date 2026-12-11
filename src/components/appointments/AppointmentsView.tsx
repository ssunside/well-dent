'use client'

import { useState } from 'react'
import { Button, Card, Field, PageTitle, Status, inputClass } from '@/components/ui/ui'
import { Modal } from '@/components/ui/Modal'
import { Facts } from '@/components/ui/Facts'
import {
  appointmentFacts,
  clinicDate,
  fullName,
  idOf,
  itemOf,
  money,
  prettyDate,
  prettyTime,
} from '@/lib/clinic/format'
import { WEEKEND_MESSAGE, isWeekend } from '@/lib/clinic/availability'
import type { ClinicData, RunAction, Appointment } from '@/lib/clinic/types'
import { AppointmentSchedule } from '@/components/appointments/AppointmentSchedule'
import { CancelAppointmentDialog } from '@/components/appointments/CancelAppointmentDialog'
import { DateFilterPopover } from '@/components/appointments/DateFilterPopover'

const appointmentStatus = (status: Appointment['status'], admin: boolean) =>
  !admin && status === 'confirmed' ? 'upcoming' : status

export function AppointmentsView({
  data,
  admin,
  run,
}: {
  data: ClinicData
  admin: boolean
  run: RunAction
}) {
  const [filter, setFilter] = useState('all')
  const [search, setSearch] = useState('')
  const [dateFilter, setDateFilter] = useState('')
  const [dentistFilter, setDentistFilter] = useState('')
  const [serviceFilter, setServiceFilter] = useState('')
  const [sort, setSort] = useState<'newest' | 'oldest'>('newest')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [cancelId, setCancelId] = useState<string | null>(null)
  const selected = data.appointments.find((a) => a.id === selectedId)
  const headers = [
    'Appointment ID',
    ...(admin ? ['Patient'] : []),
    'Dentist',
    'Dental Service',
    'Appointment Date',
    'Time',
    'Status',
    ...(admin ? ['Date Created'] : []),
    'Actions',
  ]
  const rows = data.appointments
    .filter(
      (a) =>
        (!admin || !a.appointmentCode.startsWith('WD-DEMO')) &&
        (filter === 'all' || a.status === filter) &&
        (!search ||
          a.appointmentCode.toLowerCase().includes(search.toLowerCase()) ||
          fullName(a.patient, data.patients).toLowerCase().includes(search.toLowerCase())) &&
        (!dateFilter || (!isWeekend(dateFilter) && a.date.slice(0, 10) === dateFilter)) &&
        (!dentistFilter || idOf(a.dentist) === dentistFilter) &&
        (!serviceFilter || idOf(a.service) === serviceFilter),
    )
    .sort((a, b) =>
      admin
        ? (Date.parse(b.createdAt) - Date.parse(a.createdAt)) * (sort === 'newest' ? 1 : -1)
        : 0,
    )
  return (
    <>
      <PageTitle
        title={admin ? 'Manage Appointments' : 'My Appointments'}
        description={
          admin
            ? 'Search, review, complete, or cancel clinic appointments.'
            : 'View upcoming appointments and your complete appointment history.'
        }
      />
      <Card className={`overflow-hidden ${admin ? '' : 'border-t-4 border-t-[#315C9B]'}`}>
        <div className="flex flex-wrap gap-3 border-b border-[#e5eaf3] p-4">
          {admin && (
            <input
              aria-label="Search appointments"
              className={`${inputClass} max-w-md`}
              placeholder="Search patient or appointment ID"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          )}
          <div className="flex flex-wrap gap-2">
            {['all', 'confirmed', 'completed', 'cancelled'].map((value) => (
              <button
                key={value}
                aria-pressed={filter === value}
                onClick={() => setFilter(value)}
                className={`min-h-11 rounded-xl px-3 text-sm font-semibold capitalize ${filter === value ? 'bg-[#20365F] text-white' : 'bg-[#f0f3f9] text-[#526481]'}`}
              >
                {!admin && value === 'confirmed' ? 'Upcoming' : value}
              </button>
            ))}
          </div>
          {admin && (
            <div className="grid w-full items-start gap-4 border-t border-[#edf0f5] pt-4 sm:grid-cols-2 xl:grid-cols-4">
              <Field label="Sort By">
                <select
                  className={inputClass}
                  value={sort}
                  onChange={(e) => setSort(e.target.value as 'newest' | 'oldest')}
                >
                  <option value="newest">Newest to Oldest</option>
                  <option value="oldest">Oldest to Newest</option>
                </select>
              </Field>
              <DateFilterPopover value={dateFilter} onChange={setDateFilter} />
              <Field label="Filter by Dentist">
                <select
                  className={inputClass}
                  value={dentistFilter}
                  onChange={(e) => setDentistFilter(e.target.value)}
                >
                  <option value="">All dentists</option>
                  {data.dentists.map((dentist) => (
                    <option key={dentist.id} value={dentist.id}>
                      {dentist.fullName}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Filter by Service">
                <select
                  className={inputClass}
                  value={serviceFilter}
                  onChange={(e) => setServiceFilter(e.target.value)}
                >
                  <option value="">All services</option>
                  {data.services.map((service) => (
                    <option key={service.id} value={service.id}>
                      {service.name}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
          )}
        </div>
        <div className="overflow-x-auto">
          <table
            className={`w-full text-left text-sm ${admin ? 'min-w-[990px]' : 'min-w-[730px]'}`}
          >
            <thead className="bg-[#f7f9fd] text-[#526481]">
              <tr>
                {headers.map((h) => (
                  <th key={h} className="px-4 py-3 font-semibold">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#edf0f5]">
              {rows.map((a) => (
                <tr key={a.id} className="hover:bg-[#fafbfe]">
                  <td className="px-4 py-4 font-semibold text-[#315C9B]">{a.appointmentCode}</td>
                  {admin && <td className="px-4 py-4">{fullName(a.patient, data.patients)}</td>}
                  <td className="px-4 py-4">{itemOf(a.dentist, data.dentists)?.fullName}</td>
                  <td className="px-4 py-4">{itemOf(a.service, data.services)?.name}</td>
                  <td className="px-4 py-4">{prettyDate(a.date)}</td>
                  <td className="px-4 py-4">{prettyTime(a.time)}</td>
                  <td className="px-4 py-4">
                    <Status value={appointmentStatus(a.status, admin)} />
                  </td>
                  {admin && (
                    <td className="px-4 py-4">
                      <time dateTime={a.createdAt}>
                        {prettyDate(clinicDate(new Date(a.createdAt)))}
                      </time>
                    </td>
                  )}
                  <td className="px-4 py-4">
                    <div className="flex gap-2">
                      <Button variant="ghost" onClick={() => setSelectedId(a.id)}>
                        View
                      </Button>
                      {a.status === 'confirmed' && (
                        <Button
                          variant={admin ? 'secondary' : 'danger'}
                          onClick={() =>
                            admin
                              ? run({ operation: 'complete-appointment', id: a.id })
                              : setCancelId(a.id)
                          }
                        >
                          {admin ? 'Complete' : 'Cancel'}
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {rows.length === 0 && (
            <p className="p-10 text-center text-[#526481]">No appointments match these filters.</p>
          )}
        </div>
      </Card>
      {selected && (
        <Modal title="Appointment Details" onClose={() => setSelectedId(null)}>
          <Facts
            items={[
              ...appointmentFacts(selected, data, admin),
              ['Date Created', prettyDate(clinicDate(new Date(selected.createdAt)))],
              ['Service Price', money(selected.priceSnapshot)],
              ['Estimated Duration', `${selected.durationSnapshot} minutes`],
            ]}
          />
          {isWeekend(selected.date) && selected.status !== 'confirmed' && (
            <p className="mt-3 text-sm text-[#526481]">{WEEKEND_MESSAGE}</p>
          )}
          {admin && selected.status === 'confirmed' && (
            <AppointmentSchedule
              key={selected.id}
              appointment={selected}
              data={data}
              admin={admin}
              run={run}
              onDone={() => setSelectedId(null)}
            />
          )}
        </Modal>
      )}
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
