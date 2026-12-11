'use client'

import { useEffect, useId, useRef, type ReactNode } from 'react'

export function Modal({
  title,
  children,
  footer,
  onClose,
  wide = false,
  size,
}: {
  title: string
  children: ReactNode
  footer?: ReactNode
  onClose: () => void
  wide?: boolean
  size?: 'compact' | 'default' | 'schedule' | 'wide' | 'large'
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const id = useId()
  const width =
    size === 'compact'
      ? 'max-w-96'
      : size === 'schedule'
        ? 'max-w-[44rem]'
        : size === 'large'
          ? 'max-w-[52rem]'
          : size === 'wide' || wide
            ? 'max-w-3xl'
            : 'max-w-xl'
  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    const previous = document.activeElement
    dialog.showModal()
    return () => {
      dialog.close()
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus()
    }
  }, [])
  return (
    <dialog
      ref={ref}
      aria-labelledby={id}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      style={size === 'schedule' ? { maxWidth: 704 } : undefined}
      className={`fixed inset-0 m-auto max-h-[94dvh] w-[calc(100%-1rem)] sm:max-h-[90dvh] sm:w-[calc(100%-2rem)] overflow-hidden rounded-2xl bg-white p-0 text-[#172B52] shadow-2xl backdrop:bg-[#172B52]/50 flex flex-col ${width}`}
    >
      <div className="flex shrink-0 items-center justify-between gap-3 border-b border-[#dfe5f2] bg-[#f4f7fc] px-4 py-4 sm:px-6">
        <h2 id={id} className="min-w-0 break-words text-lg font-bold sm:text-xl">
          {title}
        </h2>
        <button
          type="button"
          autoFocus
          onClick={onClose}
          className="min-h-11 shrink-0 rounded-xl border border-[#d6deed] px-3 text-sm font-semibold text-[#20365F] hover:bg-[#EAF0FF] focus-visible:outline-2 focus-visible:outline-[#315C9B]"
        >
          Close
        </button>
      </div>
      <div className="min-h-0 w-full min-w-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6 sm:py-6">
        {children}
      </div>
      {footer && (
        <div className="flex shrink-0 flex-wrap justify-end gap-3 border-t border-[#dfe5f2] bg-[#f4f7fc] px-4 py-3 sm:px-6">
          {footer}
        </div>
      )}
    </dialog>
  )
}
