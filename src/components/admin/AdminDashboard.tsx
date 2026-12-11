'use client'

import { Button, Card, Icon, PageTitle, Status, StatCard } from '@/components/ui/ui'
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
      <PageTitle
        title="Admin Dashboard"
        description="Welcome back, Admin! Here’s your clinic overview."
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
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
        <Card className="h-full p-6">
          <h2 className="flex items-center gap-2 text-xl font-bold">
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
                    className="block min-h-11 w-full border-l-2 border-[#dbe4f5] pl-5 text-left hover:bg-[#f8faff]"
                  >
                    {body}
                  </button>
                ) : (
                  <div key={activity.id} className="border-l-2 border-[#dbe4f5] pl-5">
                    {body}
                  </div>
                )
              })}
          </div>
        </Card>
      </div>
      <Card className="mt-6 p-6">
        <div className="mb-4 flex flex-wrap justify-between gap-2">
          <h2 className="flex items-center gap-2 text-xl font-bold">
            <Icon name="calendar" />
            Upcoming Appointments
          </h2>
          <Button variant="ghost" onClick={() => navigate('manage-appointments')}>
            View all appointments
          </Button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="bg-[#f7f9fd] text-[#526481]">
              <tr>
                {['Date & Time', 'Patient', 'Service', 'Dentist', 'Status'].map((h) => (
                  <th className="px-4 py-3" key={h}>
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
            <h2 className="text-xl font-bold">Keep up the great care!</h2>
            <p className="mt-1 text-[#526481]">Your clinic is running smoothly today.</p>
            <span className="mt-3 inline-block rounded-full bg-[#e6f5ef] px-3 py-1 text-xs font-bold text-[#216e51]">
              System Online
            </span>
          </div>
        </Card>
        <Card className="p-6">
          <h2 className="text-xl font-bold">Quick Info</h2>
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
