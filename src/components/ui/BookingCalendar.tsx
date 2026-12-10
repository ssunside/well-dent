'use client'

import { clinicDate } from '@/lib/clinic/format'
import { WEEKEND_MESSAGE, isWeekend } from '@/lib/clinic/availability'

export function BookingCalendar({
  month,
  onMonth,
  date,
  onDate,
  slotsFor,
  allowPast = false,
}: {
  month: string
  onMonth: (value: string) => void
  date: string
  onDate: (value: string) => void
  slotsFor?: (value: string) => string[]
  allowPast?: boolean
}) {
  const [year, number] = month.split('-').map(Number)
  const first = new Date(Date.UTC(year, number - 1, 1))
  const days = new Date(Date.UTC(year, number, 0)).getUTCDate()
  const move = (delta: number) =>
    onMonth(new Date(Date.UTC(year, number - 1 + delta, 1)).toISOString().slice(0, 7))
  return (
    <div className="w-full max-w-sm rounded-2xl border border-[#dfe5f2] bg-white p-2 sm:p-4">
      <div className="mb-2 flex items-center justify-between gap-1">
        <button
          type="button"
          aria-label="Previous month"
          disabled={!allowPast && month <= clinicDate().slice(0, 7)}
          onClick={() => move(-1)}
          className="size-11 rounded-lg text-xl font-bold hover:bg-[#EAF0FF] disabled:text-[#6a7790]"
        >
          ‹
        </button>
        <strong aria-live="polite" className="text-center text-sm">
          {new Intl.DateTimeFormat('en', {
            month: 'long',
            year: 'numeric',
            timeZone: 'UTC',
          }).format(first)}
        </strong>
        <button
          type="button"
          aria-label="Next month"
          onClick={() => move(1)}
          className="size-11 rounded-lg text-xl font-bold hover:bg-[#EAF0FF]"
        >
          ›
        </button>
      </div>
      <div className="grid grid-cols-7 gap-y-1 text-center">
        {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((day) => (
          <span key={day} className="py-1 text-sm font-semibold text-[#34496d]">
            {day}
          </span>
        ))}
        {Array.from({ length: first.getUTCDay() }, (_, index) => (
          <span key={`blank-${index}`} />
        ))}
        {Array.from({ length: days }, (_, index) => {
          const key = `${month}-${String(index + 1).padStart(2, '0')}`
          const weekend = isWeekend(key)
          const available =
            !weekend &&
            (allowPast || key >= clinicDate()) &&
            (!slotsFor || slotsFor(key).length > 0)
          return (
            <button
              type="button"
              key={key}
              disabled={!available}
              aria-pressed={key === date}
              aria-label={`${key}${weekend ? ', weekend, unavailable' : available ? '' : ', unavailable'}`}
              title={weekend ? WEEKEND_MESSAGE : undefined}
              onClick={() => onDate(key)}
              className={`min-h-11 rounded-lg text-sm font-semibold focus-visible:outline-2 focus-visible:outline-[#315C9B] ${key === date && available ? 'bg-[#20365F] text-white' : 'text-[#20365F] enabled:hover:bg-[#EAF0FF] disabled:bg-[#eef1f6] disabled:text-[#526481] disabled:line-through'}`}
            >
              {index + 1}
            </button>
          )
        })}
      </div>
      <p className="mt-2 text-sm text-[#526481]">{WEEKEND_MESSAGE}</p>
    </div>
  )
}
