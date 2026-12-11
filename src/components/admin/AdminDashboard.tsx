'use client'

import { Button, Card, Icon, Status, StatCard } from '@/components/ui/ui'
import {
  itemOf,
  prettyDate,
  prettyTime,
  appointmentFor,
  activityText,
  clinicDate,
  fullName,
} from '@/lib/clinic/format'
import type { ClinicData, Appointment, Activity } from '@/lib/clinic/types'
import { AppointmentTrendsChart, buildAppointmentTrends } from '@/components/admin/ReportsAnalytics'

export function AdminDashboard({
  data,
  navigate,
  onActivity,
}: {
  data: ClinicData
  navigate: (p: string) => void
  onActivity: (appointment: Appointment) => void
}) {
  const activeServices = data.services.filter((s) => s.active && !s.archived).length
  const upcoming = data.appointments
    .filter((a) => a.status === 'confirmed' && a.date >= clinicDate())
    .sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`))
  const todayCount = upcoming.filter((a) => a.date === clinicDate()).length
  const month = new Date().toISOString().slice(0, 7)
  const now = new Date()
  const previousMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1)
  const previousMonth = `${previousMonthDate.getFullYear()}-${String(previousMonthDate.getMonth() + 1).padStart(2, '0')}`
  const appointmentsThisMonth = data.appointments.filter((a) =>
    a.createdAt.startsWith(month),
  ).length
  const appointmentsPreviousMonth = data.appointments.filter((a) =>
    a.createdAt.startsWith(previousMonth),
  ).length
  const patientsPreviousMonth = data.patients.filter((p) =>
    p.createdAt.startsWith(previousMonth),
  ).length
  const newPatients = data.patients.filter((p) => p.createdAt.startsWith(month)).length
  const comparison = (current: number, previous: number) =>
    previous === 0
      ? `${current} this month · no prior-month records`
      : `${current >= previous ? '↑' : '↓'} ${Math.abs(Math.round(((current - previous) / previous) * 100))}% vs last month`
  const trends = buildAppointmentTrends(data.appointments, {
    period: 'monthly',
    start: `${month}-01`,
    end: new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0))
      .toISOString()
      .slice(0, 10),
  })
  return (
    <>
      <section className="relative mb-7 overflow-hidden rounded-2xl bg-gradient-to-br from-[#172B52] to-[#315C9B] p-4 sm:rounded-3xl text-white sm:p-9">
        <div className="relative z-10 flex flex-wrap items-end justify-between gap-5">
          <div><p className="mb-3 text-xs font-semibold uppercase tracking-[.2em] text-blue-200">Clinic workspace / Overview</p><h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Admin Dashboard</h1><p className="mt-2 text-blue-100">Welcome back, Admin. Here is your clinic overview.</p><p className="mt-5 text-sm text-blue-100">{prettyDate(clinicDate())} · {todayCount} confirmed appointments today</p></div>
          <button type="button" onClick={() => navigate('manage-appointments')} className="flex min-h-11 items-center gap-2 rounded-xl bg-white px-4 py-3 text-sm font-semibold text-[#20365F] hover:bg-blue-50"><Icon name="calendar" /> Manage appointments</button>
        </div><Icon name="tooth" className="pointer-events-none absolute -right-8 -top-12 size-64 text-white/10" />
      </section>
      <div className="grid gap-3 sm:gap-5 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard
          icon="calendar"
          label="Total Appointments"
          value={data.appointments.length}
          detail={comparison(appointmentsThisMonth, appointmentsPreviousMonth)}
        />
        <StatCard
          icon="users"
          label="Total Patients"
          value={data.patients.length}
          detail={comparison(newPatients, patientsPreviousMonth)}
        />
        <button className="text-left" onClick={() => navigate('manage-services')}>
          <StatCard
            icon="tooth"
            label="Total Services"
            value={activeServices}
            detail="View active services →"
          />
        </button>
      </div>
      <div className="mt-6 grid items-stretch gap-6 xl:grid-cols-[minmax(0,1.5fr)_minmax(320px,1fr)]">
        <AppointmentTrendsChart trends={trends} paginated className="h-full p-5 sm:p-6" />
        <Card className="h-full p-4 sm:p-6">
          <h2 className="flex items-center gap-2 text-lg font-semibold">
            <Icon name="clock" />
            Recent Activities
          </h2>
          <div className="mt-5 space-y-4">
            {data.activities
              .filter((activity) => !/review/i.test(activity.target ?? activity.title))
              .slice(0, 5)
              .map((activity: Activity) => {
                const appointment = appointmentFor(activity.appointment, activity.description, data)
                const body = (
                  <>
                    <strong className="text-sm">{activity.title}</strong>
                    <p className="mt-1 text-sm leading-5 text-[#526481]">
                      {activityText(activity, data)}
                      <br />
                      {new Date(activity.createdAt).toLocaleString()}
                    </p>
                  </>
                )
                return appointment ? (
                  <button
                    key={activity.id}
                    type="button"
                    onClick={() => onActivity(appointment)}
                    className="block min-h-11 w-full rounded-xl border border-[#e5eaf4] bg-[#f8faff] p-4 text-left hover:border-[#5479bd]"
                  >
                    {body}
                  </button>
                ) : (
                  <div key={activity.id} className="rounded-xl border border-[#e5eaf4] bg-[#f8faff] p-4">
                    {body}
                  </div>
                )
              })}
          </div>
        </Card>
      </div>
      <Card className="mt-6 p-3 sm:p-6">
        <div className="mb-4 flex flex-wrap justify-between gap-2">
          <h2 className="flex items-center gap-2 text-lg font-semibold">
            <Icon name="calendar" />
            Upcoming Appointments
          </h2>
          <Button variant="ghost" onClick={() => navigate('manage-appointments')}>
            View all appointments
          </Button>
        </div>
        <div className="overflow-x-auto rounded-xl border border-[#e5eaf4]">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="bg-[#f7f9fd] text-[#526481]">
              <tr>
                {['Date & Time', 'Patient', 'Service', 'Dentist', 'Status'].map((h) => (
                  <th className="px-4 py-4 text-xs font-semibold uppercase tracking-wide" key={h}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {upcoming.slice(0, 4).map((a) => (
                <tr key={a.id} className="border-b border-[#edf0f5] hover:bg-[#f8faff]">
                  <td className="px-4 py-4">
                    {prettyDate(a.date)} · {prettyTime(a.time)}
                  </td>
                  <td className="px-4 py-4">{fullName(a.patient, data.patients)}</td>
                  <td className="px-4 py-4">{itemOf(a.service, data.services)?.name}</td>
                  <td className="px-4 py-4">{itemOf(a.dentist, data.dentists)?.fullName}</td>
                  <td className="px-4 py-4">
                    <Status value={a.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!upcoming.length && (
          <p className="p-3 text-sm text-[#526481]">No upcoming appointments.</p>
        )}
      </Card>
      <div className="mt-6 grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        <Card className="flex items-center gap-5 p-6">
          <span className="grid size-20 shrink-0 place-items-center rounded-3xl bg-[#EAF0FF] text-[#20365F]">
            <Icon name="tooth" className="size-11" />
          </span>
          <div>
            <h2 className="text-lg font-semibold">Keep up the great care!</h2>
            <p className="mt-1 text-[#526481]">Your clinic is running smoothly today.</p>
            <span className="mt-3 inline-block rounded-full bg-[#e6f5ef] px-3 py-1 text-xs font-bold text-[#216e51]">
              System Online
            </span>
          </div>
        </Card>
        <Card className="p-6">
          <h2 className="text-lg font-semibold">Quick Info</h2>
          <dl className="mt-4 space-y-4 text-sm">
            {[
              [
                'Next Appointment',
                upcoming[0]
                  ? `${prettyDate(upcoming[0].date)} · ${prettyTime(upcoming[0].time)}`
                  : 'None',
              ],
              ['Today’s Appointments', todayCount],
              ['New Patients This Month', newPatients],
            ].map(([label, value]) => (
              <div className="flex flex-wrap justify-between gap-2" key={label}>
                <dt>{label}</dt>
                <dd className="font-semibold">{value}</dd>
              </div>
            ))}
          </dl>
        </Card>
      </div>
    </>
  )
}
