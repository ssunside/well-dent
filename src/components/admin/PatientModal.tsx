
'use client'

import { useRef, useState, type FormEvent } from 'react'
import { Button, Field, Status, inputClass, invalidInputClass } from '@/components/ui/ui'
import { Modal } from '@/components/ui/Modal'
import { idOf, prettyDate } from '@/lib/clinic/format'
import type { ClinicData, RunAction, User } from '@/lib/clinic/types'
import { useRunner, FormError } from '@/components/admin/AdminShared'
import { formatPhilippineMobileNumber, isValidPhilippineMobileNumber } from '@/lib/clinic/contact'
import { personNameError } from '@/lib/clinic/name'

export function PatientModal({
  patient,
  data,
  run,
  onClose,
}: {
  patient: User
  data: ClinicData
  run: RunAction
  onClose: () => void
}) {
  const formRef = useRef<HTMLFormElement>(null)

  const history = data.appointments.filter(
  (a) => idOf(a.patient) === String(patient.id),
)

  const [values, setValues] = useState({
    firstName: patient.firstName,
    lastName: patient.lastName,
    contactNumber: formatPhilippineMobileNumber(patient.contactNumber),
  })

  const [errors, setErrors] = useState<Record<string, string>>({})
  const saver = useRunner(run)

  const messages = {
    firstName: 'First Name is required.',
    lastName: 'Last Name is required.',
    contactNumber: 'Contact Number is required.',
  }

  const change = (key: keyof typeof values, value: string) => {
    setValues((previous) => ({ ...previous, [key]: value }))

    if (key === 'firstName' || key === 'lastName') {
      setErrors((previous) => ({
        ...previous,
        [key]: personNameError(
          key === 'firstName' ? 'First name' : 'Last name',
          value,
        ),
      }))
    } else if (value.trim()) {
      setErrors((previous) => {
        const { [key]: _removed, ...rest } = previous
        return rest
      })
    }
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()

    const found: Record<string, string> = {}

    ;(Object.keys(messages) as (keyof typeof messages)[]).forEach((key) => {
      if (key === 'firstName' || key === 'lastName') {
        const message = personNameError(
          key === 'firstName' ? 'First name' : 'Last name',
          values[key],
        )

        if (message) found[key] = message
      } else if (!values[key].trim()) {
        found[key] = messages[key]
      }
    })

    if (values.contactNumber.trim() && !isValidPhilippineMobileNumber(values.contactNumber)) {
      found.contactNumber = 'Use the format +63 9XXXXXXXXX.'
    }

    setErrors(found)

    if (Object.keys(found).length) {
      requestAnimationFrame(() =>
        formRef.current
          ?.querySelector<HTMLElement>(`[name="${Object.keys(found)[0]}"]`)
          ?.focus(),
      )
      return
    }

    const result = await saver.exec({
      operation: 'update-patient',
      id: patient.id,
      data: values,
    })

    if (result.ok) onClose()
    else if (result.fieldErrors) setErrors(result.fieldErrors)
  }

  const input = (key: keyof typeof values, label: string) => (
    <Field label={label} error={errors[key]} reserveError>
      <input
        name={key}
        type={key === 'contactNumber' ? 'tel' : 'text'}
        inputMode={key === 'contactNumber' ? 'tel' : undefined}
        autoComplete={key === 'contactNumber' ? 'tel' : undefined}
        maxLength={key === 'contactNumber' ? 14 : undefined}
        placeholder={key === 'contactNumber' ? '+63 9XXXXXXXXX' : undefined}
        className={`${inputClass} ${errors[key] ? invalidInputClass : ''}`}
        value={values[key]}
        aria-invalid={Boolean(errors[key])}
        onChange={(event) =>
          change(
            key,
            key === 'contactNumber'
              ? formatPhilippineMobileNumber(event.target.value)
              : event.target.value,
          )
        }
      />
    </Field>
  )

  return (
    <Modal title="Patient Details" onClose={onClose}>
      <form ref={formRef} onSubmit={submit} noValidate className="grid gap-4 sm:grid-cols-2">
        {input('firstName', 'First Name')}
        {input('lastName', 'Last Name')}

        <Field label="Email" reserveError>
          <input className={inputClass} value={patient.email} disabled />
        </Field>

        {input('contactNumber', 'Contact Number')}

        <div className="sm:col-span-2">
          <h3 className="mb-2 font-bold">Appointment History ({history.length})</h3>

          <div className="max-h-40 space-y-2 overflow-auto">
            {history.map((a) => (
              <div
                key={a.id}
                className="flex flex-wrap justify-between gap-2 rounded-xl bg-[#f7f9fd] p-3 text-sm"
              >
                <span>
                  {a.appointmentCode} · {prettyDate(a.date)}
                </span>
                <Status value={a.status} />
              </div>
            ))}
          </div>
        </div>

        <FormError
          message={saver.error && !saver.error.startsWith('Please correct') ? saver.error : ''}
        />

        <div className="flex justify-end gap-3 sm:col-span-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>

          <Button type="submit" disabled={saver.busy}>
            {saver.busy ? 'Saving…' : 'Save Patient'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
