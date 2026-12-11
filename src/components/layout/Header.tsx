'use client'

import { useState, type ReactNode } from 'react'
import { Card, Icon } from '@/components/ui/ui'
import { DentistAvatar } from '@/components/ui/DentistPhotos'
import type { User, Notification } from '@/lib/clinic/types'

export function Header({
  user,
  photo,
  notifications,
  textFor,
  onNavigate,
  onNotification,
  onReadAll,
  menu,
}: {
  user: User
  photo: string | null
  notifications: Notification[]
  textFor: (item: Notification) => string
  onNavigate: (page: string) => void
  onNotification: (item: Notification) => void
  onReadAll: () => void
  menu: ReactNode
}) {
  const [open, setOpen] = useState(false)
  const unread = notifications.filter((item) => !item.read)
  return (
    <header
      className="relative z-40 flex print:hidden items-center justify-end gap-2 border-b border-[#e2e7f1] bg-white px-3 py-2.5 sm:gap-3 sm:px-4 sm:py-4 md:px-8"
      onKeyDown={(event) => {
        if (event.key === 'Escape' && open) {
          setOpen(false)
          event.currentTarget.querySelector<HTMLButtonElement>('[aria-expanded]')?.focus()
        }
      }}
    >
      {menu}
      <span className={`min-w-0 flex-1 truncate text-sm font-semibold text-[#20365F] ${user.role === 'admin' ? 'lg:block' : 'lg:hidden'}`}>{user.role === 'admin' ? 'Admin Portal' : 'Patient Portal'}</span>
      <div className="relative shrink-0">
        <button
          aria-label={`Notifications: ${unread.length} unread`}
          aria-expanded={open}
          onClick={() => setOpen(!open)}
          className="relative grid size-11 place-items-center rounded-xl text-[#20365F] hover:bg-[#EAF0FF] focus-visible:outline-2 focus-visible:outline-[#315C9B]"
        >
          <Icon name="bell" className="size-6" />
          {unread.length > 0 && (
            <span className="absolute right-1 top-1 grid min-w-5 place-items-center rounded-full bg-[#ad394b] px-1 text-xs font-bold text-white">
              {unread.length}
            </span>
          )}
        </button>
        {open && (
          <Card className="fixed inset-x-3 top-[4rem] overflow-hidden sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-[390px]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e6eaf2] px-4 py-2">
              <div>
                <strong>Notifications</strong>
                <p className="text-sm text-[#526481]">{unread.length} unread</p>
              </div>
              <button
                type="button"
                disabled={!unread.length}
                onClick={onReadAll}
                className="min-h-11 text-sm font-bold text-[#315C9B] disabled:text-[#657594]"
              >
                Mark All as Read
              </button>
            </div>
            <div className="max-h-[min(20rem,50dvh)] overflow-y-auto">
              {notifications.length ? (
                notifications.slice(0, 5).map((item) => (
                  <button
                    key={item.id}
                    onClick={() => {
                      setOpen(false)
                      onNotification(item)
                    }}
                    className={`block w-full break-words border-b border-[#eef1f6] p-4 text-left hover:bg-[#f8faff] ${item.read ? '' : 'bg-[#f1f5ff]'}`}
                  >
                    <strong className="text-sm">
                      {!item.read && (
                        <span
                          className="mr-2 inline-block size-2 rounded-full bg-[#315C9B]"
                          aria-label="Unread"
                        />
                      )}
                      {item.title}
                    </strong>
                    <span className="mt-1 line-clamp-2 block text-sm text-[#526481]">
                      {textFor(item)}
                    </span>
                  </button>
                ))
              ) : (
                <p className="p-4 text-sm text-[#526481]">No notifications yet.</p>
              )}
            </div>
            <button
              onClick={() => {
                onNavigate('notifications')
                setOpen(false)
              }}
              className="min-h-11 w-full p-3 text-sm font-bold text-[#315C9B]"
            >
              View All Notifications
            </button>
          </Card>
        )}
      </div>
      <span className="hidden h-8 w-px bg-[#d8dfed] sm:block" />
      <button
        aria-label={user.role === 'admin' ? 'Admin Profile' : 'My Profile'}
        onClick={() => onNavigate('profile')}
        className="flex min-h-11 shrink-0 items-center gap-3 rounded-xl p-1.5 sm:pr-3 hover:bg-[#EAF0FF] focus-visible:outline-2 focus-visible:outline-[#315C9B]"
      >
        <DentistAvatar
          name={`${user.firstName} ${user.lastName}`}
          photo={user.role === 'admin' ? photo : null}
          className="size-9"
        />
        <span className="hidden text-left sm:block">
          <span className="block text-sm font-semibold text-[#172B52]">
            {user.role === 'admin' ? 'Admin' : `${user.firstName} ${user.lastName}`}
          </span>
          <span className="block text-sm capitalize text-[#526481]">{user.role}</span>
        </span>
      </button>
    </header>
  )
}
