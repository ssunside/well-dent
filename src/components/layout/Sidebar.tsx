import { Icon } from '@/components/ui/ui'
import type { User } from '@/lib/clinic/types'

const patientNav = [
  ['dashboard', 'dashboard', 'Dashboard'],
  ['book', 'calendar', 'Book an Appointment'],
  ['appointments', 'tooth', 'My Appointments'],
  ['services', 'shield', 'Dental Services'],
  ['profile', 'user', 'My Profile'],
]
const adminNav = [
  ['dashboard', 'dashboard', 'Dashboard'],
  ['manage-appointments', 'calendar', 'Manage Appointments'],
  ['manage-patients', 'users', 'Manage Patients'],
  ['manage-dentists', 'user', 'Manage Dentists'],
  ['manage-services', 'tooth', 'Manage Dental Services'],
  ['manage-schedules', 'clock', 'Manage Schedules'],
  ['reports', 'chart', 'Reports & Analytics'],
  ['notifications', 'bell', 'Notifications'],
  ['profile', 'user', 'Admin Profile'],
]

export function Sidebar({
  role,
  page,
  setPage,
  mobileOpen,
  setMobileOpen,
  logout,
}: {
  role: User['role']
  page: string
  setPage: (page: string) => void
  mobileOpen: boolean
  setMobileOpen: (value: boolean) => void
  logout: () => void
}) {
  const nav = role === 'admin' ? adminNav : patientNav
  return (
    <aside
      className={`print:hidden fixed inset-y-0 left-0 z-50 flex w-[264px] max-w-[85vw] flex-col overflow-hidden bg-gradient-to-b from-[#172B52] to-[#20365F] text-white transition-transform lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${mobileOpen ? 'translate-x-0' : '-translate-x-full'}`}
    >
      <div className="flex items-center justify-between mx-4 mb-5 border-b border-white/10 px-3 pb-6 pt-7">
        <div className="flex items-center gap-3">
          <span className="grid size-12 place-items-center rounded-xl bg-white/10"><Icon name="tooth" className="size-8" /></span>
          <div>
            <strong className="block text-2xl">WellDent</strong>
            <span className="text-sm text-blue-200">Dental Care</span>
          </div>
        </div>
        <button onClick={() => setMobileOpen(false)} className="grid size-11 shrink-0 place-items-center rounded-xl hover:bg-white/10 lg:hidden">
          <Icon name="close" />
        </button>
      </div>
      <nav aria-label="Portal navigation" className="flex-1 space-y-1.5 overflow-y-auto px-4 pb-5">
        <p className="px-4 pb-2 text-xs font-semibold tracking-wider text-blue-200">{role === 'admin' ? 'WORKSPACE' : 'PATIENT PORTAL'}</p>
        {nav.map(([key, icon, label]) => (
          <button
            key={key}
            aria-current={page === key ? 'page' : undefined}
            onClick={() => {
              setPage(key)
              setMobileOpen(false)
            }}
            className={`flex min-h-11 w-full items-center gap-3 rounded-xl px-4 py-3 text-left text-sm transition ${page === key ? 'bg-white font-semibold text-[#20365F] shadow-md' : 'text-blue-100 hover:bg-white/10'}`}
          >
            <Icon name={icon} className="size-5 shrink-0" />
            <span className="flex-1">{label}</span>
            {page === key && <span className="size-2 rounded-full bg-[#5479bd]" />}
          </button>
        ))}
      </nav>
      <div className="border-t border-white/10 p-3">
        <button
          onClick={logout}
          className="flex min-h-11 w-full items-center gap-3 rounded-xl px-4 py-3 text-sm text-blue-100 hover:bg-white/8"
        >
          <Icon name="logout" />
          Logout
        </button>
      </div>
    </aside>
  )
}
