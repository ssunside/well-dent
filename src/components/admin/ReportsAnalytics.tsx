'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { Button, Card, Field, inputClass, invalidInputClass } from '@/components/ui/ui'
import {
  itemOf,
  peso,
  prettyDate,
  prettyTime,
  patientNameOf,
  clinicDate,
} from '@/lib/clinic/format'
import type { ClinicData, Appointment } from '@/lib/clinic/types'

type Period = 'daily' | 'monthly' | 'yearly' | 'custom'
type Applied = { period: Period; start: string; end: string }
type Bucket = {
  key: string
  label: string
  full: string
  match: (day: string, hour: number) => boolean
}
type Series = { key: string; label: string; color: string; values: number[] }

// Palette taken from the existing WellDent interface.
const COLORS = { upcoming: '#315C9B', completed: '#23845D', cancelled: '#D94A55', sales: '#20365F' }
const BAR_COLORS = ['#20365F', '#315C9B', '#6d8fcd', '#23845D', '#8aa8dc', '#5479bd', '#a9c6ff']
const DAY_MS = 86_400_000
const periodNames: Record<Period, string> = {
  daily: 'Daily',
  monthly: 'Monthly',
  yearly: 'Yearly',
  custom: 'Custom Date Range',
}
const axisMoney = new Intl.NumberFormat('en-PH', {
  style: 'currency',
  currency: 'PHP',
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
})

const hourOf = (date: Date) =>
  Number(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Manila',
      hour: '2-digit',
      hourCycle: 'h23',
    }).format(date),
  )
const hourName = (hour: number) =>
  new Intl.DateTimeFormat('en-US', { hour: 'numeric', timeZone: 'UTC' }).format(
    new Date(Date.UTC(2026, 0, 1, hour % 24)),
  )
const monthShort = (key: string, year: boolean) =>
  new Intl.DateTimeFormat('en-US', {
    month: 'short',
    ...(year ? { year: '2-digit' as const } : {}),
    timeZone: 'UTC',
  }).format(new Date(`${key}-01T00:00:00Z`))
const monthLong = (key: string) =>
  new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(`${key}-01T00:00:00Z`),
  )
const compactDate = (key: string) =>
  new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(
    new Date(`${key}T00:00:00Z`),
  )
const fullDate = (key: string) =>
  new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${key}T00:00:00Z`))
const daysBetween = (start: string, end: string) =>
  Math.round((Date.parse(`${end}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) / DAY_MS) + 1

function rangeFor(period: Period, custom: { start: string; end: string }) {
  const today = clinicDate()
  if (period === 'daily') return { start: today, end: today }
  if (period === 'monthly')
    return {
      start: `${today.slice(0, 7)}-01`,
      end: new Date(Date.UTC(Number(today.slice(0, 4)), Number(today.slice(5, 7)), 0))
        .toISOString()
        .slice(0, 10),
    }
  if (period === 'yearly')
    return { start: `${today.slice(0, 4)}-01-01`, end: `${today.slice(0, 4)}-12-31` }
  return custom
}

function bucketsFor({ period, start, end }: Applied): Bucket[] {
  if (period === 'daily') {
    return Array.from({ length: 8 }, (_, index) => {
      const from = index * 3
      return {
        key: String(from),
        label: hourName(from),
        full: `${fullDate(start)} · ${hourName(from)} – ${hourName(from + 3)}`,
        match: (_day, hour) => hour >= from && hour < from + 3,
      }
    })
  }
  const days = daysBetween(start, end)
  if (period === 'yearly' || days > 62) {
    const keys: string[] = []
    for (
      let cursor = new Date(`${start.slice(0, 7)}-01T00:00:00Z`);
      cursor.toISOString().slice(0, 7) <= end.slice(0, 7);
      cursor = new Date(Date.UTC(cursor.getUTCFullYear(), cursor.getUTCMonth() + 1, 1))
    )
      keys.push(cursor.toISOString().slice(0, 7))
    return keys.map((key) => ({
      key,
      label: monthShort(key, true),
      full: monthLong(key),
      match: (day) => day.slice(0, 7) === key,
    }))
  }
  return Array.from({ length: days }, (_, index) => {
    const key = new Date(Date.parse(`${start}T00:00:00Z`) + index * DAY_MS)
      .toISOString()
      .slice(0, 10)
    return { key, label: compactDate(key), full: fullDate(key), match: (day) => day === key }
  })
}

function niceStep(raw: number) {
  const power = 10 ** Math.floor(Math.log10(raw))
  const factor = raw / power
  return (factor <= 1 ? 1 : factor <= 2 ? 2 : factor <= 2.5 ? 2.5 : factor <= 5 ? 5 : 10) * power
}

type ChartNavigation = {
  previous: () => void
  next: () => void
  previousDisabled: boolean
  nextDisabled: boolean
  changing: boolean
}

function LineChart({
  series,
  buckets,
  money,
  label,
  navigation,
}: {
  series: Series[]
  buckets: Bucket[]
  money: boolean
  label: string
  navigation?: ChartNavigation
}) {
  const [hover, setHover] = useState<{ index: number; series: number } | null>(null)
  const [narrow, setNarrow] = useState(false)
  useEffect(() => {
    const media = window.matchMedia('(max-width: 639px)')
    const update = () => setNarrow(media.matches)
    update()
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [])
  const W = 640,
    H = 280,
    L = money ? 78 : 40,
    R = 32,
    T = 18,
    B = 46
  const peak = Math.max(0, ...series.flatMap((item) => item.values))
  const max = money
    ? peak > 0
      ? niceStep(peak / 4) * 4
      : 4
    : peak <= 2
      ? 2
      : Math.ceil(peak / 4) * 4
  const count = buckets.length
  const x = (index: number) =>
    count === 1 ? L + (W - L - R) / 2 : L + (index * (W - L - R)) / (count - 1)
  const y = (value: number) => T + (H - T - B) * (1 - value / max)
  const every = Math.max(1, Math.ceil(count / (narrow ? 5 : 8)))
  const format = (value: number) => (money ? peso(value) : String(value))
  const hovered = hover
    ? { x: x(hover.index), y: y(series[hover.series].values[hover.index]) }
    : null
  return (
    <div>
      <ul className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-sm font-medium text-[#34496d]">
        {series.map((item) => (
          <li key={item.key} className="flex items-center gap-2">
            <svg width="22" height="10" aria-hidden="true">
              <line
                x1="0"
                x2="22"
                y1="5"
                y2="5"
                stroke={item.color}
                strokeWidth="3"
                strokeLinecap="round"
              />
              <circle cx="11" cy="5" r="3.5" fill={item.color} />
            </svg>
            {item.label}
          </li>
        ))}
      </ul>
      <div className={`relative ${navigation ? 'px-8 sm:px-10' : ''}`}>
        {navigation && (
          <button
            type="button"
            aria-label="Show previous dates"
            disabled={navigation.previousDisabled || navigation.changing}
            onClick={navigation.previous}
            className="absolute left-0 top-1/2 z-20 grid size-8 -translate-y-1/2 place-items-center rounded-full border border-[#d4dceb] bg-white text-xl font-semibold text-[#20365F] shadow-sm transition hover:border-[#9fb1d5] hover:bg-[#f4f7fc] disabled:cursor-not-allowed disabled:border-[#e5e9f1] disabled:bg-[#f7f8fb] disabled:text-[#a9b2c2]"
          >
            ‹
          </button>
        )}
        <div
          className={`transition-opacity duration-200 ${navigation?.changing ? 'opacity-35' : 'opacity-100'}`}
        >
          <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={label}>
            {[0, 1, 2, 3, 4].map((tick) => {
              const value = (max * tick) / 4
              return (
                <g key={tick}>
                  <line x1={L} x2={W - R} y1={y(value)} y2={y(value)} stroke="#dfe5f2" />
                  <text x={L - 8} y={y(value) + 5} textAnchor="end" fontSize="13" fill="#34496d">
                    {money ? axisMoney.format(value) : value}
                  </text>
                </g>
              )
            })}
            {buckets.map(
              (bucket, index) =>
                index % every === 0 && (
                  <text
                    key={bucket.key}
                    x={x(index)}
                    y={H - 14}
                    textAnchor="middle"
                    fontSize="13"
                    fill="#34496d"
                  >
                    {bucket.label}
                  </text>
                ),
            )}
            {series.map((item) => (
              <polyline
                key={item.key}
                fill="none"
                stroke={item.color}
                strokeWidth="2.5"
                strokeLinejoin="round"
                strokeLinecap="round"
                points={item.values.map((value, index) => `${x(index)},${y(value)}`).join(' ')}
              />
            ))}
            {series.map((item, seriesIndex) =>
              item.values.map((value, index) => (
                <g key={`${item.key}-${index}`}>
                  <circle
                    cx={x(index)}
                    cy={y(value)}
                    r={
                      hover?.index === index && hover.series === seriesIndex
                        ? 7
                        : count > 31
                          ? 3
                          : 4.5
                    }
                    fill={
                      hover?.index === index && hover.series === seriesIndex ? '#fff' : item.color
                    }
                    stroke={item.color}
                    strokeWidth={hover?.index === index && hover.series === seriesIndex ? 3.5 : 1.5}
                  />
                  <circle
                    cx={x(index)}
                    cy={y(value)}
                    r="12"
                    fill="transparent"
                    className="cursor-pointer"
                    onMouseEnter={() => setHover({ index, series: seriesIndex })}
                    onMouseLeave={() => setHover(null)}
                  />
                </g>
              )),
            )}
          </svg>
          {hover && hovered && (
            <div
              role="tooltip"
              className="pointer-events-none absolute z-30 w-max max-w-[16rem] rounded-xl border border-[#dfe5f2] bg-white p-3 text-sm shadow-xl"
              style={{
                left: `${Math.min(86, Math.max(14, (hovered.x / W) * 100))}%`,
                top: `${(hovered.y / H) * 100}%`,
                transform:
                  hovered.y / H < 0.3
                    ? 'translate(-50%, 14px)'
                    : 'translate(-50%, calc(-100% - 12px))',
              }}
            >
              <strong className="block text-[#172B52]">{buckets[hover.index].full}</strong>
              {series.map((item, seriesIndex) => (
                <span
                  key={item.key}
                  className={`mt-1 flex items-center gap-2 ${seriesIndex === hover.series ? 'font-bold' : 'text-[#526481]'}`}
                >
                  <svg width="10" height="10" aria-hidden="true">
                    <circle cx="5" cy="5" r="5" fill={item.color} />
                  </svg>
                  {item.label}: {format(item.values[hover.index])}
                </span>
              ))}
            </div>
          )}
        </div>
        {navigation && (
          <button
            type="button"
            aria-label="Show next dates"
            disabled={navigation.nextDisabled || navigation.changing}
            onClick={navigation.next}
            className="absolute right-0 top-1/2 z-20 grid size-8 -translate-y-1/2 place-items-center rounded-full border border-[#d4dceb] bg-white text-xl font-semibold text-[#20365F] shadow-sm transition hover:border-[#9fb1d5] hover:bg-[#f4f7fc] disabled:cursor-not-allowed disabled:border-[#e5e9f1] disabled:bg-[#f7f8fb] disabled:text-[#a9b2c2]"
          >
            ›
          </button>
        )}
      </div>
      <details className="mt-3 text-sm text-[#34496d]">
        <summary className="min-h-11 cursor-pointer py-2 font-semibold">View chart data</summary>
        <div className="max-h-56 overflow-auto">
          <table className="w-full text-left">
            <thead>
              <tr>
                <th className="py-1 pr-3">Interval</th>
                {series.map((item) => (
                  <th key={item.key} className="py-1 pr-3">
                    {item.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {buckets.map((bucket, index) => (
                <tr key={bucket.key} className="border-t border-[#edf0f5]">
                  <td className="py-1 pr-3">{bucket.full}</td>
                  {series.map((item) => (
                    <td key={item.key} className="py-1 pr-3">
                      {format(item.values[index])}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  )
}

export function buildAppointmentTrends(appointments: Appointment[], applied: Applied) {
  const buckets = bucketsFor(applied)
  const events = appointments
    .map((appointment) => {
      const completed =
        appointment.status === 'completed' && appointment.completedAt
          ? new Date(appointment.completedAt)
          : null
      return completed && !Number.isNaN(completed.getTime())
        ? { appointment, day: clinicDate(completed), hour: hourOf(completed) }
        : {
            appointment,
            day: appointment.date.slice(0, 10),
            hour: Number(appointment.time.slice(0, 2)),
          }
    })
    .filter((event) => event.day >= applied.start && event.day <= applied.end)
  const perBucket = (status: Appointment['status']) =>
    buckets.map(
      (bucket) =>
        events.filter(
          (event) => event.appointment.status === status && bucket.match(event.day, event.hour),
        ).length,
    )
  const statusSeries = [
    { key: 'upcoming', label: 'Upcoming', color: COLORS.upcoming, values: perBucket('confirmed') },
    {
      key: 'completed',
      label: 'Completed',
      color: COLORS.completed,
      values: perBucket('completed'),
    },
    {
      key: 'cancelled',
      label: 'Cancelled',
      color: COLORS.cancelled,
      values: perBucket('cancelled'),
    },
  ] satisfies Series[]
  return { buckets, events, statusSeries }
}

export function AppointmentTrendsChart({
  trends,
  className = 'p-5 sm:p-6',
  paginated = false,
  subtitle = '',
}: {
  trends: ReturnType<typeof buildAppointmentTrends>
  className?: string
  paginated?: boolean
  subtitle?: string
}) {
  const today = clinicDate()
  const [windowSize, setWindowSize] = useState(7)
  const defaultStart = (size: number) => {
    const todayIndex = trends.buckets.findIndex((bucket) => bucket.key === today)
    return Math.max(
      0,
      Math.min(
        trends.buckets.length - size,
        (todayIndex >= 0 ? todayIndex : trends.buckets.length - 1) - size + 1,
      ),
    )
  }
  const [start, setStart] = useState(() => defaultStart(7))
  const [changing, setChanging] = useState(false)
  const timer = useRef<number | null>(null)
  const bucketKeys = trends.buckets.map((bucket) => bucket.key).join('|')
  useEffect(() => {
    if (!paginated) return
    const media = window.matchMedia('(max-width: 639px)')
    const update = () => setWindowSize(media.matches ? 5 : 7)
    update()
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [paginated])
  useEffect(() => {
    if (paginated) setStart(defaultStart(windowSize))
  }, [bucketKeys, paginated, windowSize])
  useEffect(
    () => () => {
      if (timer.current !== null) window.clearTimeout(timer.current)
    },
    [],
  )
  const maxStart = Math.max(0, trends.buckets.length - windowSize)
  const visibleStart = paginated ? Math.min(start, maxStart) : 0
  const visibleBuckets = (
    paginated ? trends.buckets.slice(visibleStart, visibleStart + windowSize) : trends.buckets
  ).map((bucket) =>
    paginated && /^\d{4}-\d{2}-\d{2}$/.test(bucket.key)
      ? { ...bucket, label: compactDate(bucket.key), full: fullDate(bucket.key) }
      : bucket,
  )
  const visibleSeries = trends.statusSeries.map((series) => ({
    ...series,
    values: paginated
      ? series.values.slice(visibleStart, visibleStart + windowSize)
      : series.values,
  }))
  const move = (nextStart: number) => {
    setChanging(true)
    if (timer.current !== null) window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => {
      setStart(Math.max(0, Math.min(maxStart, nextStart)))
      setChanging(false)
    }, 140)
  }
  const first = visibleBuckets[0]?.key
  const last = visibleBuckets.at(-1)?.key
  const monthTitle =
  first && /^\d{4}-\d{2}(?:-\d{2})?$/.test(first)
    ? monthLong(first.slice(0, 7))
    : ''
  const rangeLabel =
  first && last && /^\d{4}-\d{2}-\d{2}$/.test(first) && /^\d{4}-\d{2}-\d{2}$/.test(last)
    ? `${compactDate(first)} – ${compactDate(last)}, ${last.slice(0, 4)}`
    : ''
  const navigation = paginated
    ? {
        previous: () => move(visibleStart - windowSize),
        next: () => move(visibleStart + windowSize),
        previousDisabled: visibleStart === 0,
        nextDisabled: visibleStart >= maxStart,
        changing,
      }
    : undefined
  return (
    <Card className={className}>
      <div className="mb-4">
        <h2 className="text-xl font-bold text-[#172B52]">Appointment Status Trends</h2>
        {(paginated || subtitle) && (
          <p className="mt-1 text-sm text-[#657594]">{paginated ? monthTitle : subtitle}</p>
        )}
        {paginated && <p className="mt-2 text-sm font-semibold text-[#34496d]">{rangeLabel}</p>}
      </div>
      <LineChart
        series={visibleSeries}
        buckets={visibleBuckets}
        money={false}
        label="Appointment counts by status over the selected period"
        navigation={navigation}
      />
    </Card>
  )
}

function BarChart({ rows }: { rows: { label: string; value: number }[] }) {
  const [hover, setHover] = useState<number | null>(null)
  const max = Math.max(...rows.map((row) => row.value), 1)
  return (
    <div className="grid gap-4">
      {rows.map((row, index) => (
        <div
          key={row.label}
          tabIndex={0}
          onMouseEnter={() => setHover(index)}
          onMouseLeave={() => setHover(null)}
          onFocus={() => setHover(index)}
          onBlur={() => setHover(null)}
          className="relative grid gap-1 rounded-lg focus-visible:outline-2 focus-visible:outline-[#315C9B]"
        >
          <div className="flex flex-wrap items-center justify-between gap-x-3 text-sm">
            <span className="flex min-w-0 items-center gap-2 font-medium text-[#34496d]">
              <svg width="10" height="10" aria-hidden="true" className="shrink-0">
                <circle cx="5" cy="5" r="5" fill={BAR_COLORS[index % BAR_COLORS.length]} />
              </svg>
              <span className="break-words">{row.label}</span>
            </span>
            <strong className="text-[#172B52]">{peso(row.value)}</strong>
          </div>
          <div className="h-3 overflow-hidden rounded-full bg-[#edf1f8]">
            <div
              className={`h-full rounded-full transition-opacity ${hover !== null && hover !== index ? 'opacity-50' : ''}`}
              style={{
                width: `${row.value > 0 ? Math.max(2, (row.value / max) * 100) : 0}%`,
                background: BAR_COLORS[index % BAR_COLORS.length],
              }}
            />
          </div>
          {hover === index && (
            <div
              role="tooltip"
              className="pointer-events-none absolute right-0 top-0 z-30 -translate-y-full rounded-xl border border-[#dfe5f2] bg-white px-3 py-2 text-sm shadow-xl"
            >
              <strong>{row.label}</strong>
              <span className="block">Total Sales: {peso(row.value)}</span>
            </div>
          )}
        </div>
      ))}
    </div>
  )
}

const Empty = () => (
  <p className="grid min-h-48 place-items-center rounded-xl bg-[#f7f9fd] p-6 text-center text-[#526481]">
    No data available for this period.
  </p>
)

const csvCell = (value: string | number) => {
  const text = String(value)
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe
}

export function ReportsAnalytics({ data }: { data: ClinicData }) {
  const today = clinicDate()
  const [period, setPeriod] = useState<Period>('monthly')
  const [dailyDate, setDailyDate] = useState(today)
  const [month, setMonth] = useState(today.slice(0, 7))
  const [year, setYear] = useState(today.slice(0, 4))
  const [custom, setCustom] = useState({ start: '', end: '' })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [generated, setGenerated] = useState(true)
  const [applied, setApplied] = useState<Applied>(() => ({
    period: 'monthly',
    ...rangeFor('monthly', { start: '', end: '' }),
  }))
  const valid =
    Array.isArray(data?.appointments) &&
    Array.isArray(data?.patients) &&
    Array.isArray(data?.services) &&
    Array.isArray(data?.dentists)
  const years = Array.from(
    new Set([
      today.slice(0, 4),
      ...data.appointments.map((appointment) => appointment.date.slice(0, 4)),
    ]),
  )
    .sort()
    .reverse()
  const automaticRange = (
    next: Exclude<Period, 'custom'>,
    selectedDate = dailyDate,
    selectedMonth = month,
    selectedYear = year,
  ): Applied => {
    if (next === 'daily') return { period: next, start: selectedDate, end: selectedDate }
    if (next === 'monthly')
      return {
        period: next,
        start: `${selectedMonth}-01`,
        end: new Date(
          Date.UTC(Number(selectedMonth.slice(0, 4)), Number(selectedMonth.slice(5, 7)), 0),
        )
          .toISOString()
          .slice(0, 10),
      }
    return { period: next, start: `${selectedYear}-01-01`, end: `${selectedYear}-12-31` }
  }

  const report = useMemo(() => {
    if (!valid) return null
    // Completed appointments are reported on their completion date; every other status on its scheduled date.
    const trends = buildAppointmentTrends(data.appointments, applied)
    const { buckets, events, statusSeries } = trends
    const count = (status: string) =>
      events.filter((event) => event.appointment.status === status).length
    const completedEvents = events.filter((event) => event.appointment.status === 'completed')
    const totalSales = completedEvents.reduce(
      (sum, event) => sum + event.appointment.priceSnapshot,
      0,
    )
    const perBucket = (filter: (status: string) => boolean, sum: boolean) =>
      buckets.map((bucket) =>
        events
          .filter(
            (event) => filter(event.appointment.status) && bucket.match(event.day, event.hour),
          )
          .reduce((total, event) => total + (sum ? event.appointment.priceSnapshot : 1), 0),
      )
    const group = (name: (event: (typeof completedEvents)[number]) => string) => {
      const totals = new Map<string, number>()
      for (const event of completedEvents)
        totals.set(name(event), (totals.get(name(event)) ?? 0) + event.appointment.priceSnapshot)
      return [...totals]
        .map(([label, value]) => ({ label, value }))
        .sort((a, b) => b.value - a.value || a.label.localeCompare(b.label))
    }
    return {
      buckets,
      events,
      completedEvents,
      totalSales,
      total: events.length,
      completed: count('completed'),
      upcoming: count('confirmed'),
      cancelled: count('cancelled'),
      newPatients: data.patients.filter((patient) => {
        const created = new Date(patient.createdAt)
        const day = clinicDate(created)
        return day >= applied.start && day <= applied.end
      }).length,
      statusSeries,
      salesSeries: [
        {
          key: 'sales',
          label: 'Total Sales',
          color: COLORS.sales,
          values: perBucket((status) => status === 'completed', true),
        },
      ] satisfies Series[],
      byService: group(
        (event) => itemOf(event.appointment.service, data.services)?.name ?? 'Service unavailable',
      ),
      byDentist: group(
        (event) =>
          itemOf(event.appointment.dentist, data.dentists)?.fullName ?? 'Dentist unavailable',
      ),
    }
  }, [applied, data, valid])

  if (!valid || !report)
    return (
      <p role="alert" className="rounded-xl bg-[#fff0f1] p-4 text-[#a5283b]">
        Report data could not be loaded. Refresh the page to try again.
      </p>
    )

  const average = report.completed ? report.totalSales / report.completed : 0
  const periodLabel = `${periodNames[applied.period]} · ${applied.start === applied.end ? prettyDate(applied.start) : `${prettyDate(applied.start)} – ${prettyDate(applied.end)}`}`
  const chartSubtitle =
    applied.start.slice(0, 7) === applied.end.slice(0, 7)
      ? monthLong(applied.start.slice(0, 7))
      : applied.start.slice(0, 4) === applied.end.slice(0, 4)
        ? applied.start.slice(0, 4)
        : `${applied.start.slice(0, 4)} – ${applied.end.slice(0, 4)}`

  const generate = () => {
    const found: Record<string, string> = {}
    if (period === 'custom') {
      if (!custom.start) found.start = 'Choose a start date.'
      if (!custom.end) found.end = 'Choose an end date.'
      if (custom.start && custom.end && custom.end < custom.start)
        found.end = 'End date can’t be earlier than the start date.'
      else if (custom.start && custom.end && daysBetween(custom.start, custom.end) > 1830)
        found.end = 'Choose a range of 5 years or fewer.'
    }
    setErrors(found)
    if (Object.keys(found).length) return
    setApplied({ period, ...rangeFor(period, custom) })
    setGenerated(true)
  }

  const exportCsv = () => {
    const rows: (string | number)[][] = [
      ['WellDent Dental Care - Reports & Analytics'],
      ['Period', periodLabel],
      ['Start date', applied.start],
      ['End date', applied.end],
      ['Time zone', 'Asia/Manila'],
      [],
      ['Summary'],
      ['Metric', 'Value'],
      ['Total Appointments', report.total],
      ['Completed', report.completed],
      ['Upcoming', report.upcoming],
      ['Cancelled', report.cancelled],
      ['Registered Patients', data.patients.length],
      ['New Registrations', report.newPatients],
      ['Total Sales (PHP)', report.totalSales.toFixed(2)],
      ['Average Sales (PHP)', average.toFixed(2)],
      [],
      ['Appointment status trends'],
      ['Interval', 'Upcoming', 'Completed', 'Cancelled'],
      ...report.buckets.map((bucket, index) => [
        bucket.full,
        ...report.statusSeries.map((item) => item.values[index]),
      ]),
      [],
      ['Sales trends'],
      ['Interval', 'Total Sales (PHP)'],
      ...report.buckets.map((bucket, index) => [
        bucket.full,
        report.salesSeries[0].values[index].toFixed(2),
      ]),
      [],
      ['Appointment records'],
      [
        'Appointment ID',
        'Patient',
        'Service',
        'Dentist',
        'Scheduled date',
        'Scheduled time',
        'Status',
        'Report date',
        'Recorded price (PHP)',
      ],
      ...report.events.map(({ appointment, day }) => [
        appointment.appointmentCode,
        patientNameOf(appointment, data.patients) ?? 'Patient name unavailable',
        itemOf(appointment.service, data.services)?.name ?? 'Service unavailable',
        itemOf(appointment.dentist, data.dentists)?.fullName ?? 'Dentist unavailable',
        appointment.date.slice(0, 10),
        prettyTime(appointment.time),
        appointment.status,
        day,
        appointment.priceSnapshot.toFixed(2),
      ]),
      [],
      ['Sales by service'],
      ['Service', 'Total Sales (PHP)'],
      ...report.byService.map((row) => [row.label, row.value.toFixed(2)]),
      [],
      ['Sales by dentist'],
      ['Dentist', 'Total Sales (PHP)'],
      ...report.byDentist.map((row) => [row.label, row.value.toFixed(2)]),
      [],
      ['Total sales (PHP)', report.totalSales.toFixed(2)],
    ]
    const blob = new Blob([`\uFEFF${rows.map((row) => row.map(csvCell).join(',')).join('\r\n')}`], {
      type: 'text/csv;charset=utf-8',
    })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `welldent-report-${applied.start}-to-${applied.end}.csv`
    document.body.append(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
  }

  const summary: [string, string | number][][] = [
    [
      ['Total Appointments', report.total],
      ['Completed', report.completed],
      ['Upcoming', report.upcoming],
      ['Cancelled', report.cancelled],
    ],
    [
      ['Registered Patients', data.patients.length],
      ['New Registrations', report.newPatients],
      ['Total Sales', peso(report.totalSales)],
      ['Average Sales', peso(average)],
    ],
  ]
  const chartCard = 'p-5 sm:p-6'
  return (
    <div className="print:text-black">
      <header className="mb-6">
        <p className="text-xs font-bold uppercase tracking-[.18em] text-[#315C9B]">
          Clinic Operations
        </p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight text-[#172B52] md:text-4xl">
          Reports &amp; Analytics
        </h1>
        <p className="mt-2 text-[#657594]">
          Review appointment records, patient activity, and sales performance.
        </p>
        <p className="mt-2 hidden font-semibold print:block">
          WellDent Dental Care · {periodLabel} · Philippine time
        </p>
      </header>

      <Card className="mb-6 p-5 print:hidden">
        <div className="flex flex-wrap items-start gap-4">
          <Field label="Period">
            <select
              className={`${inputClass} min-w-48`}
              value={period}
              onChange={(event) => {
                const next = event.target.value as Period
                setPeriod(next)
                setErrors({})
                if (next === 'custom') setGenerated(false)
                else {
                  setApplied(automaticRange(next))
                  setGenerated(true)
                }
              }}
            >
              {(Object.keys(periodNames) as Period[]).map((key) => (
                <option key={key} value={key}>
                  {periodNames[key]}
                </option>
              ))}
            </select>
          </Field>
          {period === 'daily' && (
            <Field label="Report Date">
              <input
                type="date"
                className={inputClass}
                value={dailyDate}
                onChange={(event) => {
                  setDailyDate(event.target.value)
                  if (event.target.value) setApplied(automaticRange('daily', event.target.value))
                  setGenerated(Boolean(event.target.value))
                }}
              />
            </Field>
          )}
          {period === 'monthly' && (
            <Field label="Report Month">
              <input
                type="month"
                className={inputClass}
                value={month}
                onChange={(event) => {
                  setMonth(event.target.value)
                  if (event.target.value)
                    setApplied(automaticRange('monthly', dailyDate, event.target.value))
                  setGenerated(Boolean(event.target.value))
                }}
              />
            </Field>
          )}
          {period === 'yearly' && (
            <Field label="Report Year">
              <select
                className={inputClass}
                value={year}
                onChange={(event) => {
                  setYear(event.target.value)
                  setApplied(automaticRange('yearly', dailyDate, month, event.target.value))
                  setGenerated(true)
                }}
              >
                {years.map((value) => (
                  <option key={value}>{value}</option>
                ))}
              </select>
            </Field>
          )}
          {period === 'custom' && (
            <>
              <Field label="Start Date" error={errors.start}>
                <input
                  type="date"
                  max={today}
                  className={`${inputClass} ${errors.start ? invalidInputClass : ''}`}
                  value={custom.start}
                  onChange={(event) => {
                    setCustom({ ...custom, start: event.target.value })
                    setErrors({})
                    setGenerated(false)
                  }}
                />
              </Field>
              <Field label="End Date" error={errors.end}>
                <input
                  type="date"
                  min={custom.start || undefined}
                  className={`${inputClass} ${errors.end ? invalidInputClass : ''}`}
                  value={custom.end}
                  onChange={(event) => {
                    setCustom({ ...custom, end: event.target.value })
                    setErrors({})
                    setGenerated(false)
                  }}
                />
              </Field>
            </>
          )}
          {period === 'custom' && (
            <div className="flex flex-wrap gap-2 self-end">
              <Button onClick={generate}>Generate Report</Button>
            </div>
          )}
        </div>
        <p aria-live="polite" className="mt-3 text-sm text-[#526481]">
          {generated
            ? `Showing ${periodLabel}. Completed appointments are reported on their completion date; others on their scheduled date. Sales use recorded appointment prices.`
            : period === 'custom'
              ? 'Choose a start and end date, then generate the custom report.'
              : 'Choose a reporting period.'}
        </p>
      </Card>

      {generated && (
        <div key={`${applied.period}-${applied.start}-${applied.end}`}>
          <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {summary.flat().map(([label, value]) => (
              <Card key={label} className="break-inside-avoid p-5">
                <p className="text-sm font-medium text-[#526481]">{label}</p>
                <p className="mt-2 break-words text-2xl font-bold text-[#172B52]">{value}</p>
              </Card>
            ))}
          </div>

          <div className="grid gap-6 xl:grid-cols-2">
            <AppointmentTrendsChart
              trends={{
                buckets: report.buckets,
                events: report.events,
                statusSeries: report.statusSeries,
              }}
              className={chartCard}
              subtitle={chartSubtitle}
            />
            <Card className={chartCard}>
              <div className="mb-4">
                <h2 className="text-xl font-bold text-[#172B52]">Sales Trends</h2>
                <p className="mt-1 text-sm text-[#657594]">{chartSubtitle}</p>
              </div>
              <LineChart
                series={report.salesSeries}
                buckets={report.buckets}
                money
                label="Total sales in Philippine pesos over the selected period"
              />
            </Card>
            <Card className={chartCard}>
              <h2 className="mb-4 text-xl font-bold text-[#172B52]">Sales by Service</h2>
              {report.byService.length ? <BarChart rows={report.byService} /> : <Empty />}
            </Card>
            <Card className={chartCard}>
              <h2 className="mb-4 text-xl font-bold text-[#172B52]">Sales by Dentist</h2>
              {report.byDentist.length ? <BarChart rows={report.byDentist} /> : <Empty />}
            </Card>
          </div>
          <p className="mt-6 hidden font-bold print:block">
            Total Sales: {peso(report.totalSales)}
          </p>
          <div className="mt-6 flex flex-wrap justify-end gap-2 print:hidden">
            <Button variant="secondary" onClick={exportCsv}>
              Export CSV for Excel
            </Button>
            <Button variant="secondary" onClick={() => window.print()}>
              Print / Save PDF
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
