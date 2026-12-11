'use client'

import { useState } from 'react'
import { Button, Card, Icon, PageTitle } from '@/components/ui/ui'
import type { Notification } from '@/lib/clinic/types'

export function NotificationsView({
  notifications,
  textFor,
  admin,
  onOpen,
  onReadAll,
  onClear,
}: {
  notifications: Notification[]
  textFor: (item: Notification) => string
  admin: boolean
  onOpen: (item: Notification) => void
  onReadAll: () => void
  onClear: () => void
}) {
  const [filter, setFilter] = useState('all')
  const rows = notifications.filter(
    (n) => filter === 'all' || (filter === 'read' ? n.read : !n.read),
  )
  return (
    <>
      <PageTitle
        title="Notifications"
        description="Appointment and account updates."
        action={
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              disabled={!notifications.some((n) => !n.read)}
              onClick={onReadAll}
            >
              Mark All as Read
            </Button>
            {admin && (
              <Button
                variant="danger"
                disabled={!notifications.some((n) => n.read)}
                onClick={onClear}
              >
                Clear Read Notifications
              </Button>
            )}
          </div>
        }
      />
      <Card className="border-t-4 border-t-[#315C9B]">
        <div className="flex flex-wrap gap-2 border-b border-[#e5eaf3] p-3">
          {['all', 'unread', 'read'].map((value) => (
            <button
              key={value}
              aria-pressed={filter === value}
              onClick={() => setFilter(value)}
              className={`min-h-11 rounded-xl px-3 text-sm font-semibold capitalize ${filter === value ? 'bg-[#20365F] text-white' : 'bg-[#f0f3f9] text-[#526481]'}`}
            >
              {value} Notifications
            </button>
          ))}
        </div>
        <div className="divide-y divide-[#e9edf4]">
          {rows.map((item) => (
            <button
              key={item.id}
              onClick={() => onOpen(item)}
              className={`flex w-full flex-wrap items-start gap-3 p-4 text-left hover:bg-[#f9faff] ${item.read ? '' : 'bg-[#f2f6ff]'}`}
            >
              <Icon name="bell" className="mt-1 size-5 shrink-0 text-[#315C9B]" />
              <span className="min-w-0 flex-1 break-words">
                <strong>{item.title}</strong>
                <span className="mt-1 line-clamp-2 block text-sm text-[#526481]">
                  {textFor(item)}
                </span>
              </span>
              <span className="text-sm font-medium text-[#526481]">
                {item.read ? 'Read' : 'Unread'}
              </span>
            </button>
          ))}
          {rows.length === 0 && (
            <p className="p-8 text-center text-[#526481]">No notifications in this view.</p>
          )}
        </div>
      </Card>
    </>
  )
}
