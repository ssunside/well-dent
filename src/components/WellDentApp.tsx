'use client'

import { useEffect, useOptimistic, useState, useTransition, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { Button, Icon } from '@/components/ui/ui'
import { Modal } from '@/components/ui/Modal'
import { Facts } from '@/components/ui/Facts'
import { Toast } from '@/components/ui/Toast'
import { idOf, notificationText, appointmentFacts } from '@/lib/clinic/format'
import type { ClinicData, RunAction, User, Appointment, Notification } from '@/lib/clinic/types'
import { DentistsView } from '@/components/admin/DentistsView'
import { SchedulesView } from '@/components/admin/SchedulesView'
import { PatientsView } from '@/components/admin/PatientsView'
import { AdminDashboard } from '@/components/admin/AdminDashboard'
import { ReportsAnalytics } from '@/components/admin/ReportsAnalytics'
import { ServicesView } from '@/components/services/ServicesView'
import { Booking } from '@/components/patient/Booking'
import { PatientDashboard } from '@/components/patient/PatientDashboard'
import { AppointmentsView } from '@/components/appointments/AppointmentsView'
import { NotificationsView } from '@/components/notifications/NotificationsView'
import { ProfileView } from '@/components/profile/ProfileView'
import { Header } from '@/components/layout/Header'
import { Sidebar } from '@/components/layout/Sidebar'
import { AuthScreen } from '@/components/auth/AuthScreen'
import { logoutAction, mutateAction, type ActionResult } from '@/app/(frontend)/actions'

export default function WellDentApp({
  initialUser,
  initialData,
}: {
  initialUser: User | null
  initialData: ClinicData | null
}) {
  const router = useRouter()
  const [page, setPage] = useState('dashboard')
  const [mobileOpen, setMobileOpen] = useState(false)
  const [pending, startTransition] = useTransition()
  const [result, setResult] = useState<ActionResult | null>(null)
  const [selectedNotification, setSelectedNotification] = useState<Notification | null>(null)
  const [clearRead, setClearRead] = useState(false)
  const [activityAppointment, setActivityAppointment] = useState<Appointment | null>(null)
  const [profilePhoto, setProfilePhoto] = useState<string | null>(() => {
    const image = initialUser?.profileImage
    return image && typeof image === 'object' && image.url ? image.url : null
  })

  useEffect(() => {
    const image = initialUser?.profileImage
    setProfilePhoto(image && typeof image === 'object' && image.url ? image.url : null)
  }, [initialUser?.profileImage])

  const ownNotifications = (initialData?.notifications ?? []).filter(
    (item) => idOf(item.recipient) === String(initialUser?.id ?? ''),
  )
  const [savedNotifications, setSavedNotifications] = useState<{
    source: Notification[]
    items: Notification[]
  } | null>(null)
  const [notifications, applyNotification] = useOptimistic(
    savedNotifications?.source === initialData?.notifications
      ? (savedNotifications?.items ?? ownNotifications)
      : ownNotifications,
    (items, action: { operation: string; id?: string }) => {
      if (action.operation === 'clear-notifications') return items.filter((item) => !item.read)
      return items.map((item) =>
        action.operation === 'mark-all-notifications' || item.id === action.id
          ? { ...item, read: true }
          : item,
      )
    },
  )
  if (!initialUser || !initialData) return <AuthScreen portal="patient" />

  const run: RunAction = (input) =>
    new Promise<ActionResult>((resolve) => {
      startTransition(async () => {
        const response = await mutateAction(input).catch((): ActionResult => ({
          ok: false,
          message: 'The request could not be completed. Please try again.',
        }))
        setResult(response)
        if (response.ok) router.refresh()
        resolve(response)
      })
    })
  const updateNotifications = (operation: string, id?: string) =>
    startTransition(async () => {
      const action = { operation, id }
      applyNotification(action)
      const response = await mutateAction(action).catch((): ActionResult => ({
        ok: false,
        message: 'Notifications could not be updated. Please try again.',
      }))
      if (!response.ok) {
        setResult(response)
        return
      }
      setSavedNotifications((previous) => {
        const items =
          previous?.source === initialData.notifications ? previous.items : ownNotifications
        return {
          source: initialData.notifications,
          items:
            operation === 'clear-notifications'
              ? items.filter((item) => !item.read)
              : items.map((item) =>
                  operation === 'mark-all-notifications' || item.id === id
                    ? { ...item, read: true }
                    : item,
                ),
        }
      })
      router.refresh()
    })
  const openNotification = (item: Notification) => {
    setSelectedNotification(item)
    if (!item.read) updateNotifications('mark-notification', item.id)
  }
  const linkedAppointment = selectedNotification?.appointment
    ? (initialData.appointments.find(
        (appointment) => appointment.id === idOf(selectedNotification.appointment),
      ) ??
      (typeof selectedNotification.appointment === 'object'
        ? selectedNotification.appointment
        : null))
    : null
  const logout = () =>
    startTransition(async () => {
      await logoutAction()
      router.refresh()
    })
  const admin = initialUser.role === 'admin'
  const textFor = (item: Notification) => notificationText(item, initialData, admin)
  const dashboard = admin ? (
    <AdminDashboard data={initialData} navigate={setPage} onActivity={setActivityAppointment} />
  ) : (
    <PatientDashboard user={initialUser} data={initialData} navigate={setPage} run={run} />
  )
  let content: ReactNode
  if (page === 'book' && !admin)
    content = <Booking data={initialData} user={initialUser} run={run} />
  else if (page === 'appointments' || page === 'manage-appointments')
    content = <AppointmentsView data={initialData} admin={admin} run={run} />
  else if (page === 'services' || page === 'manage-services')
    content = <ServicesView data={initialData} admin={admin} run={run} />
  else if (page === 'profile')
    content = (
      <ProfileView
        user={initialUser}
        admin={admin}
        run={run}
        photo={profilePhoto}
        onPhoto={setProfilePhoto}
      />
    )
  else if (page === 'notifications')
    content = (
      <NotificationsView
        key="inbox"
        notifications={notifications}
        textFor={textFor}
        admin={admin}
        onOpen={openNotification}
        onReadAll={() => updateNotifications('mark-all-notifications')}
        onClear={() => setClearRead(true)}
      />
    )
  else if (page === 'manage-patients' && admin)
    content = <PatientsView data={initialData} run={run} />
  else if (page === 'manage-dentists' && admin)
    content = <DentistsView data={initialData} run={run} />
  else if (page === 'manage-schedules' && admin)
    content = <SchedulesView data={initialData} run={run} />
  else if (page === 'reports' && admin) content = <ReportsAnalytics data={initialData} />
  else content = dashboard

  return (
    <div className="min-h-screen bg-[#F5F7FD] text-[#172B52] lg:grid lg:grid-cols-[264px_minmax(0,1fr)] print:block">
      <Sidebar
        role={initialUser.role}
        page={page}
        setPage={setPage}
        mobileOpen={mobileOpen}
        setMobileOpen={setMobileOpen}
        logout={logout}
      />
      {mobileOpen && (
        <button
          aria-label="Close menu"
          className="fixed inset-0 z-40 bg-[#172B52]/30 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}
      <div className="min-w-0">
        <Header
          key={page}
          user={initialUser}
          photo={profilePhoto}
          notifications={notifications}
          textFor={textFor}
          onNavigate={setPage}
          onNotification={openNotification}
          onReadAll={() => updateNotifications('mark-all-notifications')}
          menu={
            <button
              type="button"
              aria-label="Open navigation"
              aria-expanded={mobileOpen}
              onClick={() => setMobileOpen(true)}
              className="grid size-11 shrink-0 place-items-center rounded-xl text-[#20365F] lg:hidden"
            >
              <Icon name="menu" />
            </button>
          }
        />
        <main className={`mx-auto min-w-0 max-w-[1500px] px-3 py-4 sm:p-5 md:p-8 ${pending ? 'opacity-70' : ''}`}>
          {content}
        </main>
      </div>
      {selectedNotification && (
        <Modal title={selectedNotification.title} onClose={() => setSelectedNotification(null)}>
          <p className="text-sm text-[#526481]">
            <time dateTime={selectedNotification.createdAt}>
              {new Intl.DateTimeFormat('en-PH', {
                timeZone: 'Asia/Manila',
                dateStyle: 'long',
                timeStyle: 'short',
              }).format(new Date(selectedNotification.createdAt))}{' '}
              PHT
            </time>
          </p>
          <p className="mt-4 whitespace-pre-wrap break-words leading-7">
            {textFor(selectedNotification)}
          </p>
          {linkedAppointment && (
            <Facts items={appointmentFacts(linkedAppointment, initialData, admin)} />
          )}
        </Modal>
      )}
      {activityAppointment && (
        <Modal title="Appointment Details" onClose={() => setActivityAppointment(null)}>
          <Facts items={appointmentFacts(activityAppointment, initialData, admin)} />
        </Modal>
      )}
      {clearRead && (
        <Modal title="Clear read notifications?" onClose={() => setClearRead(false)}>
          <p className="mb-5">This clears only read notifications in your admin inbox.</p>
          <Button
            variant="danger"
            onClick={() => {
              setClearRead(false)
              updateNotifications('clear-notifications')
            }}
          >
            Clear Read Notifications
          </Button>
        </Modal>
      )}
      <div className="print:hidden">
        <Toast result={result} onClose={() => setResult(null)} />
      </div>
    </div>
  )
}
