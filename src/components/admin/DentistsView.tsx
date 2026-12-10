'use client'

import { useRef, useState, type FormEvent } from 'react'
import {
  Button,
  Card,
  Field,
  Icon,
  PageTitle,
  Status,
  inputClass,
  invalidInputClass,
} from '@/components/ui/ui'
import { Modal } from '@/components/ui/Modal'
import {
  DentistAvatar,
  PhotoField,
  setDentistPhoto,
  useDentistPhotos,
} from '@/components/ui/DentistPhotos'
import { idOf, prettyDate, clinicDate } from '@/lib/clinic/format'
import { personNameError } from '@/lib/clinic/name'
import { activeSchedules, dentistIsAvailable } from '@/lib/clinic/availability'
import { formatPhilippineMobileNumber, isValidPhilippineMobileNumber } from '@/lib/clinic/contact'
import type { ClinicData, RunAction, Dentist } from '@/lib/clinic/types'
import { DENTAL_SPECIALIZATIONS } from '@/lib/clinic/specializations'
import { useRunner, ConfirmDialog } from '@/components/admin/AdminShared'

export function DentistsView({ data, run }: { data: ClinicData; run: RunAction }) {
  const photos = useDentistPhotos()
  const [edit, setEdit] = useState<Dentist | null | 'new'>(null)
  const [removing, setRemoving] = useState<Dentist | null>(null)
  const [showArchive, setShowArchive] = useState(false)
  const archive = useRunner(run)
  const dentists = data.dentists.filter((dentist) => !dentist.archived)
  const upcomingFor = (id: string) =>
    data.appointments.filter(
      (a) => a.status === 'confirmed' && idOf(a.dentist) === id && a.date >= clinicDate(),
    ).length
  if (showArchive)
    return <DentistArchiveView data={data} run={run} onBack={() => setShowArchive(false)} />
  return (
    <>
      <PageTitle
        title="Manage Dentists"
        description="Maintain dentist profiles and booking availability."
        action={
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => setShowArchive(true)}>
              <Icon name="archive" />
              Dentist Archive
            </Button>
            <Button onClick={() => setEdit('new')}>
              <Icon name="plus" />
              Add Dentist
            </Button>
          </div>
        }
      />
      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {dentists.map((dentist) => (
          <Card key={dentist.id} className="flex flex-col p-5">
            <div className="flex items-center gap-4">
              <DentistAvatar
                name={dentist.fullName}
                photo={
                  photos[dentist.id] ??
                  (typeof dentist.profileImage === 'object' ? dentist.profileImage?.url : null)
                }
              />
              <div className="min-w-0">
                <h2 className="break-words font-bold">{dentist.fullName}</h2>
                <p className="text-sm text-[#526481]">{dentist.specialization}</p>
              </div>
            </div>
            <div className="mt-5 flex-1 space-y-2 break-words text-sm text-[#526481]">
              <p>{dentist.email}</p>
              <p>{formatPhilippineMobileNumber(dentist.contactNumber)}</p>
              <p>
                Schedule:{' '}
                {data.schedules.find((s) => idOf(s.dentist) === idOf(dentist))?.label ??
                  'Not configured'}
              </p>
            </div>
            <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-[#edf0f5] pt-4">
              <Status
                value={
                  dentistIsAvailable(data, dentist.id) &&
                  activeSchedules(data, dentist.id).length > 0
                    ? 'available'
                    : 'unavailable'
                }
              />
              <div className="flex gap-2">
                <Button variant="ghost" onClick={() => setEdit(dentist)}>
                  Edit
                </Button>
                <Button
                  variant="danger"
                  onClick={() => {
                    archive.setError('')
                    setRemoving(dentist)
                  }}
                >
                  Delete
                </Button>
              </div>
            </div>
          </Card>
        ))}
      </div>
      {!dentists.length && (
        <p className="rounded-xl bg-white p-8 text-center text-[#526481]">
          No active dentists. Add a dentist or restore one from the Dentist Archive.
        </p>
      )}
      {edit && (
        <DentistModal
          dentist={edit === 'new' ? null : (dentists.find((item) => item.id === edit.id) ?? edit)}
          data={data}
          run={run}
          onClose={() => setEdit(null)}
        />
      )}
      {removing && (
        <ConfirmDialog
          title="Delete dentist?"
          confirmLabel="Move to Archive"
          busy={archive.busy}
          error={archive.error}
          onClose={() => setRemoving(null)}
          onConfirm={async () => {
            if ((await archive.exec({ operation: 'archive-dentist', id: removing.id })).ok)
              setRemoving(null)
          }}
        >
          <p>
            <strong>{removing.fullName}</strong> will move to the Dentist Archive and disappear from
            patient booking. The record is not permanently removed, and appointment history is
            preserved
            {upcomingFor(removing.id)
              ? ` (${upcomingFor(removing.id)} upcoming appointment${upcomingFor(removing.id) === 1 ? '' : 's'} stay on record)`
              : ''}
            . You can restore this dentist later.
          </p>
        </ConfirmDialog>
      )}
    </>
  )
}

function DentistModal({
  dentist,
  data,
  run,
  onClose,
}: {
  dentist: Dentist | null
  data: ClinicData
  run: RunAction
  onClose: () => void
}) {
  const formRef = useRef<HTMLFormElement>(null)
  const photos = useDentistPhotos()
  const storedPhoto = dentist
    ? (photos[dentist.id] ??
      (typeof dentist.profileImage === 'object' ? (dentist.profileImage?.url ?? null) : null))
    : null
  const [photo, setPhoto] = useState<string | null>(storedPhoto)
  const [photoChanged, setPhotoChanged] = useState(false)
  const [values, setValues] = useState({
    fullName: dentist?.fullName ?? '',
    email: dentist?.email ?? '',
    contactNumber: formatPhilippineMobileNumber(dentist?.contactNumber ?? ''),
  })
  const [specialization, setSpecialization] = useState(dentist?.specialization ?? '')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const existingIds = (dentist?.services ?? []).map(idOf)
  // Payload relationship IDs can arrive as numbers while form state uses strings.
  // Normalize both sides before comparing so existing services remain checked on edit.
  const initialSelectedIds = existingIds.filter((id) => {
    const service = data.services.find((item) => idOf(item) === id)
    return service?.active && !service.archived
  })
  const [selected, setSelected] = useState(initialSelectedIds)
  const legacyIds = existingIds.filter((id) => !initialSelectedIds.includes(id))
  const [search, setSearch] = useState('')
  const [view, setView] = useState<'grid' | 'list'>('grid')
  const saver = useRunner(run)
  const availableServices = data.services.filter((service) => service.active && !service.archived)
  const allServicesSelected =
    availableServices.length > 0 && availableServices.every((service) => selected.includes(idOf(service)))
  const noServicesSelected = selected.length === 0
  const visibleServices = availableServices.filter((service) =>
    service.name.toLowerCase().includes(search.toLowerCase()),
  )
  const selectedServices = data.services.filter((service) => selected.includes(idOf(service)))
  const fieldError = (key: keyof typeof values, value: string) => {
    if (key === 'fullName') return personNameError('Full name', value)
    if (!value.trim())
      return `${key === 'email' ? 'Email address' : 'Contact number'} is required.`
    if (key === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value))
      return 'Enter a valid email address.'
    if (key === 'contactNumber' && !isValidPhilippineMobileNumber(value))
      return 'Use the format +63 9XXXXXXXXX.'
    return ''
  }
  const changeValue = (key: keyof typeof values, value: string) => {
    const nextValue =
      key === 'contactNumber' ? formatPhilippineMobileNumber(value) : value
    setValues((current) => ({ ...current, [key]: nextValue }))
    setErrors((current) => ({ ...current, [key]: fieldError(key, nextValue) }))
  }
  const toggle = (id: string) => {
    setSelected((items) => {
      const next = items.includes(id) ? items.filter((item) => item !== id) : [...items, id]
      if (errors.services && next.length) setErrors((current) => ({ ...current, services: '' }))
      return next
    })
  }
  const focusFirstError = (found: Record<string, string>) => {
    const first = ['fullName', 'email', 'contactNumber', 'specialization', 'services'].find(
      (key) => found[key],
    )
    if (!first) return
    requestAnimationFrame(() => {
      const target =
        first === 'services'
          ? formRef.current?.querySelector<HTMLElement>('[data-services-field]')
          : formRef.current?.querySelector<HTMLElement>(`[name="${first}"]`)
      target?.scrollIntoView({ block: 'center', behavior: 'smooth' })
      target?.focus({ preventScroll: true })
    })
  }

    const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const found = {
      fullName: fieldError('fullName', values.fullName),
      email: fieldError('email', values.email),
      contactNumber: fieldError('contactNumber', values.contactNumber),
      specialization: specialization ? '' : 'Choose a specialization.',
      services: selected.length ? '' : 'Select at least one service.',
    }
    setErrors(found)
    if (Object.values(found).some(Boolean)) return focusFirstError(found)
    const result = await saver.exec({
      operation: 'save-dentist',
      id: dentist?.id,
      data: {
        ...values,
        specialization,
        services: [...selected, ...legacyIds],
        photo,
        photoChanged,
      },
    })
    if (!result.ok) {
      const serverErrors = result.fieldErrors ?? {}
      setErrors((current) => ({ ...current, ...serverErrors }))
      focusFirstError(serverErrors)
      return
    }
    const id = dentist?.id ?? result.id
    if (id && !setDentistPhoto(id, photo)) {
      saver.setError('The dentist was saved, but this browser could not store the photo.')
      return
    }
    onClose()
  }
  return (
    <Modal title={dentist ? 'Edit Dentist' : 'Add New Dentist'} onClose={onClose} wide>
      <form ref={formRef} onSubmit={submit} noValidate className="grid min-w-0 grid-cols-1 gap-5">
        <section className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <PhotoField
              name={values.fullName}
              value={photo}
              onChange={(value) => {
                setPhoto(value)
                setPhotoChanged(true)
              }}
            />
          </div>
          <div className="sm:col-span-2">
            <Field label="Full Name *" error={errors.fullName} reserveError>
              <input
                name="fullName"
                className={`${inputClass} ${errors.fullName ? invalidInputClass : ''}`}
                placeholder="e.g. Dr. Maria Santos"
                value={values.fullName}
                aria-invalid={Boolean(errors.fullName)}
                onChange={(event) => changeValue('fullName', event.target.value)}
              />
            </Field>
          </div>
          <Field label="Email Address *" error={errors.email} reserveError>
            <input
              type="email"
              name="email"
              className={`${inputClass} ${errors.email ? invalidInputClass : ''}`}
              placeholder="dentist@email.com"
              value={values.email}
              aria-invalid={Boolean(errors.email)}
              onChange={(event) => changeValue('email', event.target.value)}
            />
          </Field>
          <Field label="Contact Number *" error={errors.contactNumber} reserveError>
            <input
              name="contactNumber"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              maxLength={14}
              className={`${inputClass} ${errors.contactNumber ? invalidInputClass : ''}`}
              placeholder="+63 9XXXXXXXXX"
              value={values.contactNumber}
              aria-invalid={Boolean(errors.contactNumber)}
              onChange={(event) => changeValue('contactNumber', event.target.value)}
            />
          </Field>
        </section>
        <section className="grid min-w-0 grid-cols-1 gap-4">
          <Field label="Specialization *" error={errors.specialization} reserveError>
            <select
              name="specialization"
              className={`${inputClass} ${errors.specialization ? invalidInputClass : ''}`}
              value={specialization}
              aria-invalid={Boolean(errors.specialization)}
              onChange={(event) => {
                const value = event.target.value
                setSpecialization(value)
                if (value) setErrors((current) => ({ ...current, specialization: '' }))
              }}
            >
              <option value="">Search or select specialization</option>
              {DENTAL_SPECIALIZATIONS.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </Field>
          <div data-services-field tabIndex={-1} className="min-w-0 focus:outline-none">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h4 className="font-bold">Services Offered *</h4>
                <p className="text-sm text-[#526481]">
                  {selected.length} service{selected.length === 1 ? '' : 's'} selected
                </p>
              </div>
              <span className="rounded-full bg-[#eaf0ff] px-3 py-1 text-sm font-semibold">
                {availableServices.length} available
              </span>
            </div>
            <div className="mt-3 flex flex-wrap justify-between gap-2">
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant={view === 'grid' ? 'primary' : 'secondary'}
                  onClick={() => setView('grid')}
                >
                  Grid View
                </Button>
                <Button
                  type="button"
                  variant={view === 'list' ? 'primary' : 'secondary'}
                  onClick={() => setView('list')}
                >
                  List View
                </Button>
              </div>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant={allServicesSelected ? 'primary' : 'secondary'}
                  disabled={!availableServices.length}
                  onClick={() => setSelected(availableServices.map(idOf))}
                >
                  Select All
                </Button>
                <Button
                  type="button"
                  variant={noServicesSelected ? 'primary' : 'secondary'}
                  disabled={!selected.length}
                  onClick={() => setSelected([])}
                >
                  Deselect All
                </Button>
              </div>
            </div>
            <p className="mt-3 text-sm text-[#526481]">
              Select the services this dentist is qualified to perform.
            </p>
            <input
              aria-label="Search services"
              className={`${inputClass} mt-3`}
              placeholder="Search services..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
            <div
              className={`mt-3 rounded-2xl border p-3 ${errors.services ? 'border-[#d94a55]' : 'border-[#dfe5f2]'} ${view === 'grid' ? 'grid gap-2 sm:grid-cols-2' : 'space-y-2'}`}
            >
              {visibleServices.map((service) => (
                <label
                  key={service.id}
                  className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-[#e2e7f1] p-3 hover:bg-[#f7f9fd]"
                >
                  <input
                    type="checkbox"
                    checked={selected.includes(idOf(service))}
                    onChange={() => toggle(idOf(service))}
                    className="size-4 accent-[#20365F]"
                  />
                  <span className="font-medium">{service.name}</span>
                </label>
              ))}
              {!visibleServices.length && (
                <p className="p-5 text-center text-sm text-[#526481] sm:col-span-2">
                  No services found. Try another keyword.
                </p>
              )}
            </div>
            <p
              role={errors.services ? 'alert' : undefined}
              className="min-h-4 pt-1 text-xs font-medium text-[#b93643]"
            >
              {errors.services ?? ''}
            </p>
            <div className="mt-3 rounded-2xl bg-[#f4f6fa] p-4">
              <h5 className="font-bold">Selected Services ({selected.length})</h5>
              {selectedServices.length ? (
                <div className="mt-2 flex flex-wrap gap-2">
                  {selectedServices.map((service) => (
                    <span key={service.id} className="rounded-full bg-white px-3 py-1 text-sm">
                      {service.name}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="mt-2 text-sm text-[#526481]">No services selected yet.</p>
              )}
              {legacyIds.length > 0 && (
                <p className="mt-2 text-xs text-[#8a5b18]">
                  {legacyIds.length} inactive or legacy assignment
                  {legacyIds.length === 1 ? ' is' : 's are'} preserved for history and cannot be
                  newly selected.
                </p>
              )}
            </div>
          </div>
        </section>
        <div className="flex flex-wrap justify-end gap-3 border-t border-[#edf0f5] pt-5">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={saver.busy}>
            {saver.busy ? 'Saving…' : dentist ? 'Save Changes' : 'Add Dentist'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}

export function DentistArchiveView({
  data,
  run,
  onBack,
}: {
  data: ClinicData
  run: RunAction
  onBack: () => void
}) {
  const photos = useDentistPhotos()
  const archived = data.dentists.filter((dentist) => dentist.archived)
  const [deleting, setDeleting] = useState<Dentist | null>(null)
  const action = useRunner(run)
  const historyFor = (id: string) => data.appointments.filter((a) => idOf(a.dentist) === id).length
  return (
    <>
      <PageTitle
        title="Dentist Archive"
        description="Dentists removed from Manage Dentists. Their appointment history is kept."
        action={
          <Button variant="secondary" onClick={onBack}>
            Back to Manage Dentists
          </Button>
        }
      />
      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {archived.map((dentist) => (
          <Card key={dentist.id} className="flex flex-col p-5">
            <div className="flex items-center gap-4">
              <DentistAvatar
                name={dentist.fullName}
                photo={
                  photos[dentist.id] ??
                  (typeof dentist.profileImage === 'object' ? dentist.profileImage?.url : null)
                }
              />
              <div className="min-w-0">
                <h2 className="break-words font-bold">{dentist.fullName}</h2>
                <p className="text-sm text-[#526481]">{dentist.specialization}</p>
              </div>
            </div>
            <dl className="mt-5 flex-1 space-y-2 break-words text-sm text-[#526481]">
              <div>
                <dt className="inline font-semibold">Email: </dt>
                <dd className="inline">{dentist.email}</dd>
              </div>
              <div>
                <dt className="inline font-semibold">Contact: </dt>
                <dd className="inline">{formatPhilippineMobileNumber(dentist.contactNumber)}</dd>
              </div>
              <div>
                <dt className="inline font-semibold">Archived: </dt>
                <dd className="inline">
                  {dentist.archivedAt ? prettyDate(dentist.archivedAt) : 'Date not recorded'}
                </dd>
              </div>
              <div>
                <dt className="inline font-semibold">Appointment history: </dt>
                <dd className="inline">
                  {historyFor(dentist.id)} record{historyFor(dentist.id) === 1 ? '' : 's'}
                </dd>
              </div>
            </dl>
            <div className="mt-5 flex flex-wrap justify-end gap-2 border-t border-[#edf0f5] pt-4">
              <Button
                variant="secondary"
                disabled={action.busy}
                onClick={() => action.exec({ operation: 'restore-dentist', id: dentist.id })}
              >
                Restore Dentist
              </Button>
              <Button
                variant="danger"
                onClick={() => {
                  action.setError('')
                  setDeleting(dentist)
                }}
              >
                Delete Permanently
              </Button>
            </div>
          </Card>
        ))}
      </div>
      {!archived.length && (
        <p className="rounded-xl bg-white p-8 text-center text-[#526481]">
          The Dentist Archive is empty.
        </p>
      )}
      {action.error && !deleting && (
        <p role="alert" className="mt-4 rounded-xl bg-[#fff0f1] p-3 text-sm text-[#a5283b]">
          {action.error}
        </p>
      )}
      {deleting && (
        <ConfirmDialog
          title="Permanently delete dentist?"
          confirmLabel="Delete Permanently"
          busy={action.busy}
          error={action.error}
          onClose={() => setDeleting(null)}
          onConfirm={async () => {
            if ((await action.exec({ operation: 'delete-dentist-permanent', id: deleting.id })).ok)
              setDeleting(null)
          }}
        >
          <p>
            This permanently removes <strong>{deleting.fullName}</strong> and cannot be undone.{' '}
            {historyFor(deleting.id)
              ? `This dentist has ${historyFor(deleting.id)} appointment record(s), so the system will keep the record in the archive.`
              : 'No appointment history is linked to this dentist.'}
          </p>
        </ConfirmDialog>
      )}
    </>
  )
}