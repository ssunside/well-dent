'use client'

import { useState, type ReactNode } from 'react'
import { Button } from '@/components/ui/ui'
import { Modal } from '@/components/ui/Modal'
import type { RunAction } from '@/lib/clinic/types'

export function useRunner(run: RunAction) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const exec = async (input: Parameters<RunAction>[0]) => {
    setBusy(true)
    setError('')
    const result = await run(input)
    setBusy(false)
    if (!result.ok) setError(result.message)
    return result
  }
  return { busy, error, exec, setError }
}

export function ConfirmDialog({
  title,
  children,
  confirmLabel,
  busy,
  error,
  onConfirm,
  onClose,
  danger = true,
}: {
  title: string
  children: ReactNode
  confirmLabel: string
  busy?: boolean
  error?: string
  onConfirm: () => void
  onClose: () => void
  danger?: boolean
}) {
  return (
    <Modal title={title} onClose={onClose}>
      <div className="text-sm leading-6 text-[#34496d]">{children}</div>
      {error && (
        <p role="alert" className="mt-4 rounded-xl bg-[#fff0f1] p-3 text-sm text-[#a5283b]">
          {error}
        </p>
      )}
      <div className="mt-6 flex flex-wrap justify-end gap-3">
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button variant={danger ? 'danger' : 'primary'} disabled={busy} onClick={onConfirm}>
          {busy ? 'Working…' : confirmLabel}
        </Button>
      </div>
    </Modal>
  )
}

export const FormError = ({ message }: { message: string }) => (
  <div className="relative min-h-5 sm:col-span-2">
    {message && (
      <p
        role="alert"
        className="absolute inset-x-0 top-0 truncate text-sm font-medium text-[#a5283b]"
      >
        {message}
      </p>
    )}
  </div>
)
