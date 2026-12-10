'use client'

import { useId, type CSSProperties } from 'react'
import { WEEKEND_MESSAGE, isWeekend } from '@/lib/clinic/availability'

export function WeekdayDateField({
  label,
  date,
  onDate,
  min,
  style,
  inputStyle,
}: {
  label: string
  date: string
  onDate: (date: string) => void
  min?: string
  style?: CSSProperties
  inputStyle?: CSSProperties
}) {
  const id = useId()
  const weekend = isWeekend(date)
  return (
    <div className="grid min-w-0 gap-1" style={style}>
      <label htmlFor={id} className="text-sm font-semibold">
        {label}
      </label>
      <input
        id={id}
        type="date"
        min={min}
        value={date}
        aria-invalid={weekend}
        aria-describedby={weekend ? `${id}-error` : undefined}
        style={inputStyle}
        className="min-h-11 w-full rounded-xl border border-[#cdd7ec] bg-white px-3 text-sm focus-visible:outline-2 focus-visible:outline-[#315C9B]"
        onChange={(event) => onDate(event.target.value)}
      />
      {weekend && (
        <p id={`${id}-error`} role="alert" className="text-sm text-[#a5283b]">
          {WEEKEND_MESSAGE}
        </p>
      )}
    </div>
  )
}
