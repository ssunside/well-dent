'use client'

import { inputClass, invalidInputClass } from '@/components/ui/ui'
import { formatPhilippineMobileNumber } from '@/lib/clinic/contact'

export function ContactNumberInput({ value, onChange, error, readOnly = false }: {
  value: string
  onChange: (value: string) => void
  error?: string
  readOnly?: boolean
}) {
  const digits = formatPhilippineMobileNumber(value).replace(/^\+63 /, '')
  const display = [digits.slice(0, 3), digits.slice(3, 6), digits.slice(6)].filter(Boolean).join(' ')
  return (
    <div className={`flex min-w-0 items-stretch overflow-hidden rounded-xl border bg-white focus-within:border-[#315C9B] focus-within:ring-3 focus-within:ring-[#315C9B]/10 ${error ? 'border-[#d94a55]' : 'border-[#d6deed]'}`}>
      <span className="flex shrink-0 items-center gap-1 border-r border-[#d6deed] bg-[#EAF0FF] px-3 font-semibold text-[#20365F]">
        <span aria-hidden="true">🇵🇭</span> +63
      </span>
      <input
        name="contactNumber"
        type="tel"
        inputMode="numeric"
        autoComplete="tel-national"
        aria-label="Contact number, Philippine country code plus 63"
        aria-invalid={Boolean(error)}
        placeholder="9XX XXX XXXX"
        readOnly={readOnly}
        value={display}
        className={`${inputClass} min-w-0 flex-1 rounded-none border-0 focus:ring-0 ${error ? invalidInputClass : ''}`}
        onChange={(event) => onChange(formatPhilippineMobileNumber(event.target.value))}
      />
    </div>
  )
}
