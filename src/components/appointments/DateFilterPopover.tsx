'use client'

import { useEffect, useRef, useState } from 'react'
import { Icon } from '@/components/ui/ui'
import { BookingCalendar } from '@/components/ui/BookingCalendar'
import { prettyDate, clinicDate } from '@/lib/clinic/format'

export function DateFilterPopover({
  value,
  onChange,
}: {
  value: string
  onChange: (value: string) => void
}) {
  const [open, setOpen] = useState(false)
  const [month, setMonth] = useState(() => (value || clinicDate()).slice(0, 7))
  const root = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const close = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', close)
    return () => document.removeEventListener('pointerdown', close)
  }, [open])
  return (
    <div ref={root} className="relative grid min-w-0 gap-1">
      <span className="text-sm font-medium text-[#34496d]">Filter by Date</span>
      <div className="flex min-h-11 items-center rounded-xl border border-[#cdd7ec] bg-white">
        <span className="min-w-0 flex-1 truncate px-3 text-sm text-[#34496d]">
          {value ? prettyDate(value) : 'All appointment dates'}
        </span>
        {value && (
          <button
            type="button"
            aria-label="Clear date filter"
            onClick={() => onChange('')}
            className="grid size-11 place-items-center text-[#526481] hover:text-[#20365F]"
          >
            <Icon name="close" className="size-4" />
          </button>
        )}
        <button
          type="button"
          aria-label="Open date filter calendar"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
          className="grid size-11 place-items-center rounded-r-xl border-l border-[#dfe5f2] text-[#20365F] hover:bg-[#EAF0FF]"
        >
          <Icon name="calendar" className="size-5" />
        </button>
      </div>
      {open && (
        <div className="absolute right-0 top-full z-50 mt-2 w-[min(24rem,calc(100vw-2.5rem))] rounded-2xl shadow-2xl">
          <BookingCalendar
            month={month}
            onMonth={setMonth}
            date={value}
            allowPast
            slotsFor={() => ['open']}
            onDate={(date) => {
              onChange(date)
              setOpen(false)
            }}
          />
        </div>
      )}
    </div>
  )
}
