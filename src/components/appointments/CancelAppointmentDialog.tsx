'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/ui'
import { Modal } from '@/components/ui/Modal'
import type { RunAction } from '@/lib/clinic/types'

export function CancelAppointmentDialog({
  appointmentId,
  run,
  onClose,
}: {
  appointmentId: string
  run: RunAction
  onClose: () => void
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  return (
    <Modal title="Cancel appointment?" onClose={onClose}>
      <p className="text-[#657594]">
        Are you sure, you want to cancel this Appointment? The time slot will be released
        immediately
      </p>
      {error && (
        <p role="alert" className="mt-4 rounded-xl bg-[#fff0f1] p-3 text-sm text-[#a5283b]">
          {error}
        </p>
      )}
      <div className="mt-6 flex flex-wrap justify-end gap-3">
        <Button variant="secondary" disabled={busy} onClick={onClose}>
          No, Keep Appointment
        </Button>
        <Button
          variant="danger"
          disabled={busy}
          onClick={async () => {
            setBusy(true)
            const result = await run({ operation: 'cancel-appointment', id: appointmentId })
            setBusy(false)
            if (result.ok) onClose()
            else setError(result.message)
          }}
        >
          {busy ? 'Cancelling…' : 'Yes, Cancel Appointment'}
        </Button>
      </div>
    </Modal>
  )
}
