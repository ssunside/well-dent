import { Icon } from '@/components/ui/ui'
import type { ActionResult } from '@/app/(frontend)/actions'

export function Toast({ result, onClose }: { result: ActionResult | null; onClose: () => void }) {
  if (!result) return null
  return (
    <div
      role="status"
      className={`fixed bottom-5 right-5 z-[80] flex max-w-md items-start gap-3 rounded-2xl border bg-white p-4 shadow-2xl ${result.ok ? 'border-[#9fd8c3]' : 'border-[#efbbc0]'}`}
    >
      <span
        className={`mt-0.5 grid size-7 place-items-center rounded-full ${result.ok ? 'bg-[#e6f5ef] text-[#23845D]' : 'bg-[#fff0f1] text-[#D94A55]'}`}
      >
        <Icon name={result.ok ? 'check' : 'close'} className="size-4" />
      </span>
      <p className="flex-1 text-sm leading-6 text-[#34496d]">{result.message}</p>
      <button onClick={onClose} aria-label="Dismiss">
        <Icon name="close" className="size-4" />
      </button>
    </div>
  )
}
