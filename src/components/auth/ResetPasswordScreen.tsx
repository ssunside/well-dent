'use client'

import Link from 'next/link'
import { useState, useTransition, type FormEvent } from 'react'
import { resetPatientPasswordAction, type ActionResult } from '@/app/(frontend)/actions'
import { Button, Field, Icon, inputClass, invalidInputClass } from '@/components/ui/ui'

export function ResetPasswordScreen({ token }: { token: string }) {
  const [pending, startTransition] = useTransition()
  const [result, setResult] = useState<ActionResult | null>(null)
  const [showPassword, setShowPassword] = useState(false)

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = event.currentTarget
    const values = Object.fromEntries(new FormData(form))

    startTransition(async () => {
      const response = await resetPatientPasswordAction({
        token,
        password: String(values.password ?? ''),
        confirmPassword: String(values.confirmPassword ?? ''),
      })
      setResult(response)
      if (response.ok) form.reset()
    })
  }

  const fieldError = (name: string) => result?.fieldErrors?.[name]

  return (
    <main className="grid min-h-screen place-items-center bg-[#F5F7FD] p-5">
      <section className="w-full max-w-md rounded-2xl bg-white p-7 shadow-sm sm:p-9">
        <div className="mb-6 flex items-center gap-3 text-[#20365F]">
          <span className="grid size-12 place-items-center rounded-xl bg-[#20365F] text-white">
            <Icon name="tooth" className="size-7" />
          </span>
          <div>
            <h1 className="text-xl font-bold">WellDent Dental Care</h1>
            <p className="text-sm text-[#657594]">Create a new password</p>
          </div>
        </div>

        <p className="mb-2 text-xs font-semibold uppercase tracking-[.18em] text-[#315C9B]">Patient account · Password recovery</p>
        <h2 className="text-3xl font-bold tracking-tight text-[#172B52]">Reset Password</h2>
        <p className="mt-2 text-sm leading-6 text-[#657594]">
          Create a new password to securely regain access to your patient account.
        </p>

        {!token ? (
          <p className="mt-6 rounded-xl bg-[#fff0f1] p-3 text-sm text-[#b93643]">
            This reset link is missing its token. Please request a new password reset link.
          </p>
        ) : result?.ok ? (
          <div className="mt-6 grid gap-4">
            <p role="status" className="rounded-xl bg-[#e8f6f0] p-3 text-sm text-[#246d52]">
              {result.message}
            </p>
            <Link href="/" className="text-center text-sm font-bold text-[#315C9B]">
              Return to Patient Login
            </Link>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-6 grid gap-5" noValidate>
            <Field label="New Password" error={fieldError('password')}>
              <div className="relative">
                <input
                  className={`${inputClass} pr-20 ${fieldError('password') ? invalidInputClass : ''}`}
                  type={showPassword ? 'text' : 'password'}
                  id="reset-password"
                  name="password"
                  placeholder="Enter your new password"
                  minLength={8}
                  required
                  autoComplete="new-password"
                  aria-invalid={Boolean(fieldError('password'))}
                />
                <button
                  type="button"
                  aria-label={showPassword ? 'Hide passwords' : 'Show passwords'}
                  aria-pressed={showPassword}
                  onClick={() => setShowPassword((value) => !value)}
                  className="absolute inset-y-0 right-3 text-xs font-semibold text-[#315C9B]"
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>
            </Field>

            <div className="rounded-xl border border-[#dfe5f2] bg-[#F5F7FD] p-3 text-sm text-[#526481]">
              <p className="font-semibold text-[#172B52]">Password requirements</p>
              <p className="mt-1">At least 8 characters, one uppercase letter, one lowercase letter, and one number.</p>
            </div>

            <Field label="Confirm New Password" error={fieldError('confirmPassword')}>
              <input
                className={`${inputClass} ${fieldError('confirmPassword') ? invalidInputClass : ''}`}
                type={showPassword ? 'text' : 'password'}
                id="reset-confirm-password"
                name="confirmPassword"
                placeholder="Re-enter your new password"
                minLength={8}
                required
                autoComplete="new-password"
                aria-invalid={Boolean(fieldError('confirmPassword'))}
              />
            </Field>

            {result && !result.ok && !result.fieldErrors && (
              <p role="alert" className="rounded-xl bg-[#fff0f1] p-3 text-sm text-[#b93643]">
                {result.message}
              </p>
            )}

            <Button type="submit" disabled={pending} className="w-full py-3">
              {pending ? 'Please wait…' : 'Reset password'}
            </Button>
          </form>
        )}

        {!result?.ok && (
          <div className="mt-6 text-center">
            <Link href="/" className="text-sm font-semibold text-[#315C9B]">
              Back to Patient Login
            </Link>
          </div>
        )}
      </section>
    </main>
  )
}
