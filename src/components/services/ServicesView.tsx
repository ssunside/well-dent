'use client'

import { useId, useRef, useState, type FormEvent } from 'react'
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
import { money } from '@/lib/clinic/format'
import type { ClinicData, RunAction, Service } from '@/lib/clinic/types'
import { useRunner, ConfirmDialog, FormError } from '@/components/admin/AdminShared'

export function ServicesView({
  data,
  admin,
  run,
}: {
  data: ClinicData
  admin: boolean
  run: RunAction
}) {
  const [search, setSearch] = useState('')
  const [edit, setEdit] = useState<Service | null | 'new'>(null)
  const [removing, setRemoving] = useState<Service | null>(null)
  const remover = useRunner(run)
  const services = data.services.filter(
    (service) =>
      !service.archived &&
      (admin || service.active) &&
      service.name.toLowerCase().includes(search.toLowerCase()),
  )
  return (
    <>
      <PageTitle
        title={admin ? 'Manage Dental Services' : 'Dental Services'}
        description={
          admin
            ? 'Maintain service details, pricing, duration, and booking availability.'
            : 'Explore professional dental care tailored to your smile.'
        }
        action={
          admin && (
            <Button onClick={() => setEdit('new')}>
              <Icon name="plus" />
              Add Service
            </Button>
          )
        }
      />
      {admin && (
        <div className="mb-5 max-w-md">
          <input
            aria-label="Search services"
            className={inputClass}
            placeholder="Search services"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      )}
      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {services.map((service) => (
          <Card key={service.id} className="flex flex-col p-5">
            <div className="flex items-start justify-between">
              <span className="grid size-14 place-items-center rounded-2xl bg-[#EAF0FF] text-[#20365F]">
                <Icon name={service.icon} className="size-8" />
              </span>
              {admin && <Status value={service.active ? 'available' : 'unavailable'} />}
            </div>
            <h2 className="mt-5 text-xl font-bold">{service.name}</h2>
            <p className="mb-5 mt-2 flex-1 text-sm leading-6 text-[#526481]">
              {service.description}
            </p>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#edf0f5] pt-4">
              <div>
                <strong className="text-lg">{money(service.price)}</strong>
                <span className="ml-2 text-sm text-[#526481]">{service.durationMinutes} min</span>
              </div>
              {admin && (
                <div className="flex gap-2">
                  <Button variant="ghost" onClick={() => setEdit(service)}>
                    Edit
                  </Button>
                  <Button
                    variant="danger"
                    onClick={() => {
                      remover.setError('')
                      setRemoving(service)
                    }}
                  >
                    Delete
                  </Button>
                </div>
              )}
            </div>
          </Card>
        ))}
      </div>
      {!services.length && (
        <p className="rounded-xl bg-white p-8 text-center text-[#526481]">No services to show.</p>
      )}
      {edit && (
        <ServiceModal
          service={edit === 'new' ? null : edit}
          run={run}
          onClose={() => setEdit(null)}
        />
      )}
      {removing && (
        <ConfirmDialog
          title="Delete service?"
          confirmLabel="Delete Service"
          busy={remover.busy}
          error={remover.error}
          onClose={() => setRemoving(null)}
          onConfirm={async () => {
            if ((await remover.exec({ operation: 'archive-service', id: removing.id })).ok)
              setRemoving(null)
          }}
        >
          <p>
            <strong>{removing.name}</strong> will be removed from the active service list and from
            patient booking. It is archived rather than erased, so existing appointments and reports
            keep their service and recorded price.
          </p>
        </ConfirmDialog>
      )}
    </>
  )
}

function ServiceModal({
  service,
  run,
  onClose,
}: {
  service: Service | null
  run: RunAction
  onClose: () => void
}) {
  const formId = useId()
  const formRef = useRef<HTMLFormElement>(null)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const saver = useRunner(run)
  const [description, setDescription] = useState(service?.description ?? '')
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const values = Object.fromEntries(new FormData(event.currentTarget))
    const found = {
      name: String(values.name ?? '').trim() ? '' : 'Service name is required.',
      description: !String(values.description ?? '').trim() ? 'Description is required.' : String(values.description ?? '').length > 150 ? 'Description must not exceed 150 characters.' : '',
      price: Number(values.price) >= 0 && String(values.price ?? '') ? '' : 'Enter a valid price.',
      durationMinutes: Number(values.durationMinutes) >= 15 ? '' : 'Use at least 15 minutes.',
    }
    setErrors(found)
    const first = Object.keys(found).find((key) => found[key as keyof typeof found])
    if (first) {
      requestAnimationFrame(() =>
        formRef.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus(),
      )
      return
    }
    const result = await saver.exec({
      operation: 'save-service',
      id: service?.id,
      data: { ...values, active: values.active === 'on' },
    })
    if (result.ok) onClose()
    else if (result.fieldErrors) setErrors(result.fieldErrors)
  }
  const clear = (key: string) => setErrors((current) => ({ ...current, [key]: '' }))
  return (
    <Modal
      title={service ? 'Edit Dental Service' : 'Add Dental Service'}
      onClose={onClose}
      footer={
        <>
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form={formId} disabled={saver.busy}>
            {saver.busy ? 'Saving…' : 'Save Service'}
          </Button>
        </>
      }
    >
      <form
        id={formId}
        ref={formRef}
        onSubmit={submit}
        noValidate
        className="grid w-full min-w-0 grid-cols-1 gap-4"
      >
        <Field label="Service Name" error={errors.name} reserveError>
          <input
            className={`${inputClass} ${errors.name ? invalidInputClass : ''}`}
            name="name"
            placeholder="Enter service name"
            defaultValue={service?.name}
            aria-invalid={Boolean(errors.name)}
            onChange={() => clear('name')}
          />
        </Field>
        <Field label="Description" error={errors.description} reserveError>
          <textarea
            rows={4}
            className={`min-h-28 resize-y rounded-xl border p-3 text-sm outline-none focus:border-[#315C9B] ${errors.description ? 'border-[#d94a55]' : 'border-[#d6deed]'}`}
            name="description"
            placeholder="Describe the dental service"
            value={description}
            maxLength={150}
            aria-describedby={`${formId}-description-count`}
            aria-invalid={Boolean(errors.description)}
            onChange={(e) => { setDescription(e.target.value); clear('description') }}
          />
          <span id={`${formId}-description-count`} className={`block text-right text-xs ${description.length > 150 ? 'text-[#d94a55]' : 'text-[#526481]'}`}>{description.length}/150 characters</span>
        </Field>
        <div className="grid items-start gap-4 sm:grid-cols-2">
          <Field label="Price (PHP)" error={errors.price} reserveError>
            <input
              className={`${inputClass} ${errors.price ? invalidInputClass : ''}`}
              type="number"
              min="0"
              name="price"
              placeholder="Enter price in PHP"
              defaultValue={service?.price}
              aria-invalid={Boolean(errors.price)}
              onChange={() => clear('price')}
            />
          </Field>
          <Field label="Duration (minutes)" error={errors.durationMinutes} reserveError>
            <input
              className={`${inputClass} ${errors.durationMinutes ? invalidInputClass : ''}`}
              type="number"
              min="15"
              step="15"
              name="durationMinutes"
              placeholder="Enter duration in minutes"
              defaultValue={service?.durationMinutes ?? 30}
              aria-invalid={Boolean(errors.durationMinutes)}
              onChange={() => clear('durationMinutes')}
            />
          </Field>
        </div>
        <label className="flex min-h-11 w-fit items-center gap-3 rounded-xl px-1 text-sm font-medium text-[#34496d]">
          <input
            type="checkbox"
            name="active"
            defaultChecked={service?.active ?? true}
            className="size-4 accent-[#20365F]"
          />{' '}
          Available
        </label>
        <FormError
          message={saver.error && !saver.error.startsWith('Please correct') ? saver.error : ''}
        />
      </form>
    </Modal>
  )
}
