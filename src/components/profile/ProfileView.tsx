
'use client'

import { useRef, useState, type FormEvent } from 'react'
import {
  Button,
  Card,
  Field,
  PageTitle,
  Status,
  inputClass,
  invalidInputClass,
} from '@/components/ui/ui'
import { Modal } from '@/components/ui/Modal'
import { DentistAvatar, PhotoField } from '@/components/ui/DentistPhotos'
import type { RunAction, User } from '@/lib/clinic/types'
import { formatPhilippineMobileNumber, isValidPhilippineMobileNumber } from '@/lib/clinic/contact'
import { ContactNumberInput } from '@/components/ui/ContactNumberInput'
import { personNameError } from '@/lib/clinic/name'

type Fields = { firstName: string; lastName: string; contactNumber: string }
const PASSWORD_RULE = 'Use at least 8 characters with uppercase, lowercase, and a number.'

function PasswordDialog({
  run,
  onClose,
  onDone,
}: {
  run: RunAction
  onClose: () => void
  onDone: () => void
}) {
  const formRef = useRef<HTMLFormElement>(null)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState('')
  const [busy, setBusy] = useState(false)
  const [show, setShow] = useState(false)

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)

    const values = {
      currentPassword: String(form.get('currentPassword') ?? ''),
      newPassword: String(form.get('newPassword') ?? ''),
      confirmPassword: String(form.get('confirmPassword') ?? ''),
    }

    const found: Record<string, string> = {}

    if (!values.currentPassword) found.currentPassword = 'Current password is required.'

    if (!values.newPassword) found.newPassword = 'New password is required.'
    else if (
      values.newPassword.length < 8 ||
      !/[a-z]/.test(values.newPassword) ||
      !/[A-Z]/.test(values.newPassword) ||
      !/\d/.test(values.newPassword)
    )
      found.newPassword = PASSWORD_RULE
    else if (values.newPassword === values.currentPassword)
      found.newPassword = 'New password must be different from your current password.'

    if (!values.confirmPassword) found.confirmPassword = 'Confirm your new password.'
    else if (values.confirmPassword !== values.newPassword)
      found.confirmPassword = 'Passwords do not match.'

    setErrors(found)
    setFormError('')

    if (Object.keys(found).length) {
      requestAnimationFrame(() =>
        formRef.current
          ?.querySelector<HTMLElement>(`[name="${Object.keys(found)[0]}"]`)
          ?.focus(),
      )
      return
    }

    setBusy(true)
    const result = await run({ operation: 'change-password', data: values })
    setBusy(false)

    if (result.ok) return onDone()

    if (result.fieldErrors) setErrors(result.fieldErrors)
    else setFormError(result.message)
  }

  const type = show ? 'text' : 'password'

  const field = (name: keyof typeof errors & string, label: string, autoComplete: string) => (
    <Field label={label} error={errors[name]} reserveError>
      <input
        name={name}
        type={type}
        autoComplete={autoComplete}
        placeholder={`Enter your ${label.toLowerCase()}`}
        className={`${inputClass} ${errors[name] ? invalidInputClass : ''}`}
        aria-invalid={Boolean(errors[name])}
        onChange={(event) => {
          if (event.target.value) setErrors((current) => ({ ...current, [name]: '' }))
        }}
      />
    </Field>
  )

  return (
    <Modal title="Change Password" onClose={onClose}>
      <form ref={formRef} onSubmit={submit} noValidate className="grid grid-cols-1 gap-4">
        {field('currentPassword', 'Current Password', 'current-password')}
        {field('newPassword', 'New Password', 'new-password')}
        <p className="-mt-2 text-sm text-[#526481]">{PASSWORD_RULE}</p>
        {field('confirmPassword', 'Confirm New Password', 'new-password')}

        <label className="flex min-h-11 items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={show}
            onChange={(event) => setShow(event.target.checked)}
            className="size-4 accent-[#20365F]"
          />{' '}
          Show passwords
        </label>

        <div className="relative min-h-5">
          {formError && (
            <p
              role="alert"
              className="break-words text-sm font-medium text-[#a5283b]"
            >
              {formError}
            </p>
          )}
        </div>

        <div className="flex flex-wrap gap-3 [&>button]:flex-1 sm:justify-end sm:[&>button]:flex-none">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={busy}>
            {busy ? 'Saving…' : 'Save New Password'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}

export function ProfileView({
  user,
  admin,
  run,
  photo,
  onPhoto,
}: {
  user: User
  admin: boolean
  run: RunAction
  photo: string | null
  onPhoto: (photo: string | null) => void
}) {
  const [saved, setSaved] = useState<Fields | null>(null)

  const current: Fields = saved ?? {
    firstName: user.firstName,
    lastName: user.lastName,
    contactNumber: formatPhilippineMobileNumber(user.contactNumber),
  }

  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState<Fields>(current)
  const [draftPhoto, setDraftPhoto] = useState(photo)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [formError, setFormError] = useState('')
  const [passwordOpen, setPasswordOpen] = useState(false)

  const startEditing = () => {
    setDraft(current)
    setDraftPhoto(photo)
    setErrors({})
    setFormError('')
    setNotice('')
    setEditing(true)
  }

  const cancel = () => {
    setDraft(current)
    setDraftPhoto(photo)
    setErrors({})
    setFormError('')
    setEditing(false)
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()

    const found: Record<string, string> = {}

    const firstNameError = personNameError('First name', draft.firstName)
    const lastNameError = personNameError('Last name', draft.lastName)

    if (firstNameError) found.firstName = firstNameError
    if (lastNameError) found.lastName = lastNameError

    if (!draft.contactNumber.trim()) found.contactNumber = 'Contact number is required.'
    else if (!isValidPhilippineMobileNumber(draft.contactNumber))
      found.contactNumber = 'Use the format +63 9XXXXXXXXX.'

    setErrors(found)
    setFormError('')

    if (Object.keys(found).length) return

    setBusy(true)

    const next = {
      firstName: draft.firstName.trim(),
      lastName: draft.lastName.trim(),
      contactNumber: formatPhilippineMobileNumber(draft.contactNumber),
    }

    const result = await run({
      operation: 'update-profile',
      data: {
        ...next,
        ...(admin
          ? {
              photoChanged: draftPhoto !== photo,
              photo: draftPhoto ?? '',
            }
          : {}),
      },
    })
    setBusy(false)

    if (!result.ok) {
      if (result.fieldErrors) setErrors(result.fieldErrors)
      else setFormError(result.message)
      return
    }

    setSaved(next)

    if (admin) onPhoto(draftPhoto)

    setEditing(false)

    setNotice(
      admin ? 'Your profile and profile photo were saved.' : 'Your profile changes were saved.',
    )
  }

  const input = (name: keyof Fields, label: string) => (
    <Field label={label} error={errors[name]} reserveError>
      {name === 'contactNumber' ? <ContactNumberInput value={editing ? draft.contactNumber : current.contactNumber} readOnly={!editing} error={errors[name]} onChange={(value) => { setDraft((previous) => ({ ...previous, contactNumber: value })); setErrors((previous) => ({ ...previous, contactNumber: '' })) }} /> : <input
        name={name}
        className={`${inputClass} ${errors[name] ? invalidInputClass : ''}`}
        value={editing ? draft[name] : current[name]}
        readOnly={!editing}
        aria-invalid={Boolean(errors[name])}
        type={'text'}
        inputMode={undefined}
        autoComplete={undefined}
        maxLength={undefined}
        placeholder={`Enter your ${label.toLowerCase()}`}
        onChange={(event) => {
          const value =
            event.target.value

          setDraft((previous) => ({ ...previous, [name]: value }))

          if (name === 'firstName' || name === 'lastName') {
            setErrors((previous) => ({
              ...previous,
              [name]: personNameError(
                name === 'firstName' ? 'First name' : 'Last name',
                value,
              ),
            }))
          } else if (value.trim()) {
            setErrors((previous) => {
              const { [name]: _removed, ...rest } = previous
              return rest
            })
          }
        }}
      />}
    </Field>
  )

  return (
    <>
      <PageTitle
        title={admin ? 'Admin Profile' : 'My Profile'}
        description="Manage your personal information and account details."
      />

      {admin && editing && (
        <Card className="mb-6 p-5 sm:p-6">
          <PhotoField
            name={`${current.firstName} ${current.lastName}`}
            value={draftPhoto}
            onChange={setDraftPhoto}
            sessionOnly
          />
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-[300px_minmax(0,1fr)]">
        <Card className="border-t-4 border-t-[#315C9B] p-6 text-center">
          <DentistAvatar
            name={`${current.firstName} ${current.lastName}`}
            photo={admin ? (editing ? draftPhoto : photo) : null}
            className="mx-auto size-24 text-3xl"
          />

          <h2 className="mt-4 break-words text-xl font-bold text-[#172B52]">
            {current.firstName} {current.lastName}
          </h2>

          <p className="break-words text-sm text-[#657594]">{user.email}</p>

          <span className="mt-4 inline-block">
            <Status value={user.role} />
          </span>
        </Card>

        <Card className="border-t-4 border-t-[#315C9B] p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl font-bold text-[#172B52]">Personal Information</h2>

            {!editing && (
              <div className="flex flex-wrap gap-2">
                <Button variant="secondary" onClick={startEditing}>
                  Edit Profile
                </Button>

                <Button
                  variant="secondary"
                  onClick={() => {
                    setNotice('')
                    setPasswordOpen(true)
                  }}
                >
                  Change Password
                </Button>
              </div>
            )}
          </div>

          {notice && (
            <p role="status" className="mt-4 rounded-xl bg-[#e8f6f0] p-3 text-sm text-[#246d52]">
              {notice}
            </p>
          )}

          <form onSubmit={submit} noValidate className="mt-5 grid gap-5 sm:grid-cols-2">
            {input('firstName', 'First Name')}
            {input('lastName', 'Last Name')}

            <Field label="Email Address" reserveError>
              <input className={inputClass} value={user.email} disabled />
            </Field>

            {input('contactNumber', 'Contact Number')}

            <div className="relative min-h-5 sm:col-span-2">
              {formError && (
                <p
                  role="alert"
                  className="break-words text-sm font-medium text-[#a5283b]"
                >
                  {formError}
                </p>
              )}
            </div>

            {editing && (
              <div className="flex flex-wrap gap-3 [&>button]:flex-1 sm:justify-end sm:[&>button]:flex-none sm:col-span-2">
                <Button type="button" variant="secondary" onClick={cancel}>
                  Cancel
                </Button>

                <Button type="submit" disabled={busy}>
                  {busy ? 'Saving…' : 'Save'}
                </Button>
              </div>
            )}
          </form>
        </Card>
      </div>

      {passwordOpen && (
        <PasswordDialog
          run={run}
          onClose={() => setPasswordOpen(false)}
          onDone={() => {
            setPasswordOpen(false)
            setNotice('Your password was updated.')
          }}
        />
      )}
    </>
  )
}
