import type { ReactNode, CSSProperties, ButtonHTMLAttributes } from 'react'

export function Icon({ name, className = 'size-5' }: { name: string; className?: string }) {
  const paths: Record<string, ReactNode> = {
    dashboard: (
      <>
        <rect x="3" y="3" width="7" height="7" rx="2" />
        <rect x="14" y="3" width="7" height="7" rx="2" />
        <rect x="3" y="14" width="7" height="7" rx="2" />
        <rect x="14" y="14" width="7" height="7" rx="2" />
      </>
    ),
    calendar: (
      <>
        <rect x="3" y="5" width="18" height="16" rx="3" />
        <path d="M8 3v4m8-4v4M3 10h18M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01" />
      </>
    ),
    users: (
      <>
        <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
      </>
    ),
    tooth: (
      <path d="M12 3C8 0 3 3 4 8c1 5 2 12 5 12 2 0 1-6 3-6s1 6 3 6c3 0 4-7 5-12 1-5-4-8-8-5Z" />
    ),
    bell: (
      <>
        <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
        <path d="M10 21h4" />
      </>
    ),
    user: (
      <>
        <circle cx="12" cy="7" r="4" />
        <path d="M4 21a8 8 0 0 1 16 0" />
      </>
    ),
    logout: (
      <>
        <path d="M10 17l5-5-5-5m5 5H3" />
        <path d="M15 3h6v18h-6" />
      </>
    ),
    star: <path d="m12 2 3 6 7 .9-5 4.8 1.2 6.8L12 17l-6.2 3.5L7 13.7 2 8.9 9 8Z" />,
    chart: (
      <>
        <path d="M4 20V10m6 10V4m6 16v-7m6 7H2" />
      </>
    ),
    clock: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v6l4 2" />
      </>
    ),
    plus: <path d="M12 5v14M5 12h14" />,
    search: (
      <>
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-4-4" />
      </>
    ),
    check: <path d="m5 12 4 4L19 6" />,
    close: <path d="m6 6 12 12M18 6 6 18" />,
    menu: <path d="M4 7h16M4 12h16M4 17h16" />,
    shield: <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" />,
    edit: (
      <>
        <path d="M12 20h9" />
        <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
      </>
    ),
    trash: (
      <>
        <path d="M3 6h18M8 6V4h8v2m-9 0 1 14h8l1-14" />
        <path d="M10 11v6m4-6v6" />
      </>
    ),
    archive: (
      <>
        <rect x="3" y="4" width="18" height="4" rx="1" />
        <path d="M5 8v11h14V8M10 12h4" />
      </>
    ),
  }
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {paths[name] ?? paths.tooth}
    </svg>
  )
}

export function Button({
  children,
  variant = 'primary',
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost'
}) {
  const styles = {
    primary: 'bg-[#20365F] text-white hover:bg-[#315C9B]',
    secondary: 'border border-[#cdd7ec] bg-white text-[#20365F] hover:bg-[#EAF0FF]',
    danger: 'border border-[#efbbc0] bg-white text-[#b93643] hover:bg-[#fff2f3]',
    ghost: 'text-[#315C9B] hover:bg-[#EAF0FF]',
  }
  return (
    <button
      {...props}
      className={`inline-flex min-h-11 max-w-full items-center justify-center gap-2 whitespace-normal text-center rounded-xl px-4 py-2 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-[#315C9B] disabled:cursor-not-allowed disabled:opacity-45 ${styles[variant]} ${className}`}
    >
      {children}
    </button>
  )
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <section
      className={`min-w-0 rounded-2xl border border-[#dfe5f2] bg-white shadow-[0_8px_30px_rgba(32,54,95,.045)] ${className}`}
    >
      {children}
    </section>
  )
}

export const inputClass =
  'h-11 min-w-0 w-full rounded-lg border border-[#d6deed] bg-white px-3 text-sm placeholder:text-[#657594] outline-none transition focus:border-[#315C9B] focus:ring-3 focus:ring-[#315C9B]/10 disabled:bg-[#f3f5f9] disabled:text-[#526481] read-only:bg-[#f3f5f9]'
export const invalidInputClass = 'border-[#d94a55] focus:border-[#d94a55] focus:ring-[#d94a55]/10'

export function Field({
  label,
  children,
  error,
  reserveError = false,
  style,
}: {
  label: string
  children: ReactNode
  error?: string
  reserveError?: boolean
  style?: CSSProperties
}) {
  return (
    <label className="grid min-w-0 gap-2 text-sm font-semibold text-[#34496d]" style={style}>
      <span>{label}</span>
      {children}
      {reserveError ? (
        <span
          role={error ? 'alert' : undefined}
          className="min-h-4 text-xs font-medium text-[#b93643]"
        >
          {error ?? ''}
        </span>
      ) : (
        error && (
          <span role="alert" className="text-xs font-medium text-[#b93643]">
            {error}
          </span>
        )
      )}
    </label>
  )
}

export function PageTitle({
  title,
  description,
  action,
}: {
  title: string
  description: string
  action?: ReactNode
}) {
  return (
    <div className="mb-5 flex flex-col items-stretch gap-3 sm:mb-7 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-4 border-b border-[#dfe5f2] pb-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#172B52] md:text-3xl">{title}</h1>
        <p className="mt-1.5 text-sm text-[#657594]">{description}</p>
      </div>
      {action}
    </div>
  )
}

export function Status({ value }: { value: string }) {
  const styles =
    value === 'completed' || value === 'active' || value === 'available'
      ? 'bg-[#e5f5ee] text-[#216e51]'
      : value === 'cancelled' ||
          value === 'inactive' ||
          value === 'unavailable' ||
          value === 'hidden'
        ? 'bg-[#fff0f1] text-[#a5283b]'
        : 'bg-[#EAF0FF] text-[#315C9B]'
  return (
    <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-bold capitalize ${styles}`}>
      {value}
    </span>
  )
}

export function StatCard({
  icon,
  label,
  value,
  detail,
}: {
  icon: string
  label: string
  value: string | number
  detail: string
}) {
  return (
    <Card className="flex h-full flex-col items-start gap-3 border-t-4 border-t-[#5479bd] p-4 sm:gap-4 sm:p-6">
      <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-[#EAF0FF] text-[#20365F]">
        <Icon name={icon} className="size-7" />
      </span>
      <div>
        <p className="text-sm text-[#657594]">{label}</p>
        <p className="mt-2 text-3xl font-bold sm:text-4xl text-[#172B52]">{value}</p>
        <p className="mt-3 text-xs text-[#526481]">{detail}</p>
      </div>
    </Card>
  )
}
