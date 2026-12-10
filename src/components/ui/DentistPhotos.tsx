'use client'

import Image from 'next/image'
import { useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { Button } from '@/components/ui/ui'

// Frontend-only store: dentist photos live in this browser's localStorage, keyed by dentist id.
const STORAGE_KEY = 'welldent.dentist-photos.v1'
const listeners = new Set<() => void>()
const readRaw = () => {
  try {
    return window.localStorage.getItem(STORAGE_KEY) ?? '{}'
  } catch {
    return '{}'
  }
}
const subscribe = (callback: () => void) => {
  listeners.add(callback)
  window.addEventListener('storage', callback)
  return () => {
    listeners.delete(callback)
    window.removeEventListener('storage', callback)
  }
}

export function setDentistPhoto(id: string, photo: string | null) {
  try {
    const photos = JSON.parse(readRaw()) as Record<string, string>
    if (photo) photos[id] = photo
    else delete photos[id]
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(photos))
    listeners.forEach((listener) => listener())
    return true
  } catch {
    return false
  }
}

export function useDentistPhotos() {
  const raw = useSyncExternalStore(subscribe, readRaw, () => '{}')
  return useMemo(() => {
    try {
      return JSON.parse(raw) as Record<string, string>
    } catch {
      return {}
    }
  }, [raw])
}

export function DentistAvatar({
  name,
  photo,
  className = 'size-14',
}: {
  name: string
  photo?: string | null
  className?: string
}) {
  const initials = name
    .split(' ')
    .filter(Boolean)
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
  const [failed, setFailed] = useState<string | null>(null)
  return (
    <span
      className={`relative grid shrink-0 place-items-center overflow-hidden rounded-full bg-[#dfe8fb] font-bold text-[#20365F] ${className}`}
    >
      {photo && failed !== photo ? (
        <Image
          src={photo}
          alt={`${name} profile photo`}
          fill
          unoptimized
          sizes="96px"
          className="object-cover"
          onError={() => setFailed(photo)}
        />
      ) : (
        initials
      )}
    </span>
  )
}

const acceptedTypes = ['image/jpeg', 'image/png', 'image/webp']
const maxBytes = 5 * 1024 * 1024

async function processPhoto(file: File) {
  if (!acceptedTypes.includes(file.type)) throw new Error('Choose a JPG, JPEG, PNG, or WEBP image.')
  if (file.size > maxBytes) throw new Error('The image must be 5 MB or smaller.')
  const url = URL.createObjectURL(file)
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const element = new window.Image()
      element.onload = () => resolve(element)
      element.onerror = () => reject(new Error('That file could not be read as an image.'))
      element.src = url
    })
    const size = 256
    const canvas = document.createElement('canvas')
    canvas.width = size
    canvas.height = size
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Your browser could not process this image.')
    const side = Math.min(image.width, image.height)
    context.drawImage(
      image,
      (image.width - side) / 2,
      (image.height - side) / 2,
      side,
      side,
      0,
      0,
      size,
      size,
    )
    return canvas.toDataURL('image/jpeg', 0.85)
  } finally {
    URL.revokeObjectURL(url)
  }
}

export function PhotoField({
  name,
  value,
  onChange,
  sessionOnly = false,
  disabled = false,
}: {
  name: string
  value: string | null
  onChange: (photo: string | null) => void
  sessionOnly?: boolean
  disabled?: boolean
}) {
  const input = useRef<HTMLInputElement>(null)
  const [error, setError] = useState('')
  const choose = async (file: File | undefined) => {
    if (!file) return
    try {
      setError('')
      onChange(await processPhoto(file))
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'The image could not be used.')
    } finally {
      if (input.current) input.current.value = ''
    }
  }
  return (
    <div className="sm:col-span-2">
      <p className="mb-2 text-sm font-medium text-[#34496d]">Profile Photo</p>
      <div className="flex flex-wrap items-center gap-4">
        <DentistAvatar name={name || 'Dentist'} photo={value} className="size-20 text-xl" />
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="secondary"
            disabled={disabled}
            onClick={() => input.current?.click()}
          >
            {sessionOnly
              ? value
                ? 'Change Profile Picture'
                : 'Upload Picture'
              : value
                ? 'Change Photo'
                : 'Upload Photo'}
          </Button>
          {value && (
            <Button
              type="button"
              variant="danger"
              disabled={disabled}
              onClick={() => {
                setError('')
                onChange(null)
              }}
            >
              {sessionOnly ? 'Remove Picture' : 'Remove Photo'}
            </Button>
          )}
        </div>
        <input
          ref={input}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          aria-label="Profile photo file"
          disabled={disabled}
          onChange={(event) => choose(event.target.files?.[0])}
        />
      </div>
      <p className="mt-2 text-sm text-[#526481]">
        JPG, JPEG, PNG, or WEBP up to 5 MB.{' '}
        {sessionOnly ? 'Preview only; resets on reload.' : 'Stored in this browser only.'}
      </p>
      {error && (
        <p role="alert" className="mt-1 text-sm font-medium text-[#b93643]">
          {error}
        </p>
      )}
    </div>
  )
}
