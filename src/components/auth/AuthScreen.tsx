
'use client'

import Link from 'next/link'
import { useState, useTransition, type FormEvent } from 'react'
import { Button, Field, Icon, inputClass, invalidInputClass } from '@/components/ui/ui'
import type { User } from '@/lib/clinic/types'
import { forgotPasswordAction, loginAction, registerAction, type ActionResult } from '@/app/(frontend)/actions'
import { useRouter } from 'next/navigation'
import { formatPhilippineMobileNumber } from '@/lib/clinic/contact'
import { personNameError } from '@/lib/clinic/name'

export function AuthScreen({ portal = 'patient' }: { portal?: User['role'] }) {
  const router = useRouter()
  const [mode, setMode] = useState<'login' | 'register' | 'forgot'>('login')
  const [showPassword, setShowPassword] = useState(false)
  const [pending, startTransition] = useTransition()
  const [result, setResult] = useState<ActionResult | null>(null)
  const fieldError = (name: string) => result?.fieldErrors?.[name]

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = event.currentTarget
    const values = Object.fromEntries(new FormData(form))

    startTransition(async () => {
      const response =
        mode === 'forgot'
          ? await forgotPasswordAction({ email: String(values.email) })
          : mode === 'login'
          ? await loginAction({
              email: String(values.email),
              password: String(values.password),
              remember: values.remember === 'on',
              expectedRole: portal,
            })
          : await registerAction({
              firstName: String(values.firstName),
              lastName: String(values.lastName),
              email: String(values.email),
              contactNumber: String(values.contactNumber),
              password: String(values.password),
              confirmPassword: String(values.confirmPassword),
            })

      setResult(response)

      if (!response.ok) return

      if (mode === 'register') {
        form.reset()
        setShowPassword(false)
        setMode('login')
        return
      }

      if (mode === 'forgot') {
        form.reset()
        return
      }

      router.replace('/')
      router.refresh()
    })
  }

  return (
    <main className="grid min-h-screen bg-[#F5F7FD] lg:grid-cols-[44%_56%]">
      <section className="relative hidden overflow-hidden bg-[#20365F] p-14 text-white lg:flex lg:flex-col">
        <div className="absolute -bottom-36 -left-28 size-96 rounded-full bg-[#6d8fcd]/25" />
        <div className="absolute -bottom-44 left-36 size-96 rounded-full bg-[#9ab3e5]/20" />

        <div className="relative flex items-center gap-4">
          <span className="grid size-14 place-items-center rounded-2xl bg-white/10">
            <Icon name="tooth" className="size-9" />
          </span>
          <div>
            <h1 className="text-3xl font-bold">WellDent</h1>
            <p className="text-blue-100">Dental Care</p>
          </div>
        </div>

        <div className="relative my-auto max-w-lg">
          <p className="mb-4 text-sm font-semibold uppercase tracking-[.2em] text-[#a9c6ff]">
            Complete dental care
          </p>
          <h2 className="text-5xl font-bold leading-[1.08]">
            Healthy smiles start with thoughtful care.
          </h2>
          <p className="mt-6 max-w-md text-lg leading-8 text-blue-100">
            Book appointments, connect with trusted dentists, and keep your care history in one
            secure place.
          </p>
          <div className="mt-10 flex gap-8 text-sm text-blue-100">
            <span className="flex items-center gap-2">
              <Icon name="check" />
              Automatic confirmation
            </span>
            <span className="flex items-center gap-2">
              <Icon name="shield" />
              Secure records
            </span>
          </div>
        </div>

        <p className="relative text-sm text-blue-200">
          WellDent Dental Care · Your smile is our priority.
        </p>
      </section>

      <section className="flex items-center justify-center p-5 sm:p-10">
        <div className="w-full max-w-lg">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <span className="grid size-11 place-items-center rounded-xl bg-[#20365F] text-white">
              <Icon name="tooth" className="size-7" />
            </span>
            <strong className="text-xl text-[#20365F]">WellDent Dental Care</strong>
          </div>

          {mode === 'register' && (
            <p className="text-sm font-semibold uppercase tracking-[.18em] text-[#315C9B]">
              Join WellDent
            </p>
          )}

          <h2
            className={`${mode === 'register' ? 'mt-2' : ''} text-4xl font-bold tracking-tight text-[#172B52]`}
          >
            {mode === 'forgot'
              ? 'Reset your password'
              : mode === 'register'
              ? 'Create a patient account'
              : portal === 'admin'
                ? 'Admin sign in'
                : 'Patient sign in'}
          </h2>

          <p className="mt-3 text-[#657594]">
            {mode === 'forgot'
              ? 'Enter the email address linked to your patient account. We will send you a password reset link.'
              : mode === 'register'
              ? 'Enter your details to create your patient account.'
              : portal === 'admin'
                ? 'Securely manage appointments, patients, dentists, schedules, and clinic reports.'
                : 'Enter your email address and password to access your account.'}
          </p>

          <form onSubmit={submit} noValidate className="mt-8 grid gap-5">
            {mode === 'register' && (
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="First Name" error={fieldError('firstName')}>
                  <input
                    className={`${inputClass} ${fieldError('firstName') ? invalidInputClass : ''}`}
                    name="firstName"
                    placeholder="Enter your first name"
                    autoComplete="given-name"
                    required
                    aria-invalid={Boolean(fieldError('firstName'))}
                    onChange={(event) => {
                      const message = personNameError('First name', event.target.value)
                      setResult((current) => ({
                        ok: false,
                        message: current?.message ?? '',
                        fieldErrors: {
                          ...current?.fieldErrors,
                          firstName: message,
                        },
                      }))
                    }}
                  />
                </Field>

                <Field label="Last Name" error={fieldError('lastName')}>
                  <input
                    className={`${inputClass} ${fieldError('lastName') ? invalidInputClass : ''}`}
                    name="lastName"
                    placeholder="Enter your last name"
                    autoComplete="family-name"
                    required
                    aria-invalid={Boolean(fieldError('lastName'))}
                    onChange={(event) => {
                      const message = personNameError('Last name', event.target.value)
                      setResult((current) => ({
                        ok: false,
                        message: current?.message ?? '',
                        fieldErrors: {
                          ...current?.fieldErrors,
                          lastName: message,
                        },
                      }))
                    }}
                  />
                </Field>
              </div>
            )}

            <Field label="Email Address" error={fieldError('email')}>
              <input
                className={`${inputClass} ${fieldError('email') ? invalidInputClass : ''}`}
                type="email"
                name="email"
                placeholder="Enter your email address"
                required
                autoComplete="email"
                aria-invalid={Boolean(fieldError('email'))}
              />
            </Field>

            {mode === 'register' && (
              <Field label="Contact Number" error={fieldError('contactNumber')}>
                <input
                  className={`${inputClass} ${fieldError('contactNumber') ? invalidInputClass : ''}`}
                  name="contactNumber"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  maxLength={14}
                  placeholder="+63 9XXXXXXXXX"
                  required
                  aria-invalid={Boolean(fieldError('contactNumber'))}
                  onChange={(event) => {
                    event.currentTarget.value = formatPhilippineMobileNumber(
                      event.currentTarget.value,
                    )
                  }}
                />
              </Field>
            )}

            {mode !== 'forgot' && (
            <Field label="Password" error={fieldError('password')}>
              <div className="relative">
                <input
                  className={`${inputClass} pr-20 ${fieldError('password') ? invalidInputClass : ''}`}
                  type={showPassword ? 'text' : 'password'}
                  name="password"
                  placeholder={mode === 'register' ? 'Create a password' : 'Enter your password'}
                  minLength={8}
                  required
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  aria-invalid={Boolean(fieldError('password'))}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-3 text-xs font-semibold text-[#315C9B]"
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>

              {mode === 'register' && !fieldError('password') && (
                <span className="text-xs font-normal text-[#657594]">
                  At least 8 characters with uppercase, lowercase, and a number.
                </span>
              )}
            </Field>
            )}

            {mode === 'register' && (
              <Field label="Confirm Password" error={fieldError('confirmPassword')}>
                <input
                  className={`${inputClass} ${fieldError('confirmPassword') ? invalidInputClass : ''}`}
                  type={showPassword ? 'text' : 'password'}
                  name="confirmPassword"
                  placeholder="Re-enter your password"
                  minLength={8}
                  required
                  autoComplete="new-password"
                  aria-invalid={Boolean(fieldError('confirmPassword'))}
                />
              </Field>
            )}

            {mode === 'login' && (
              <div className="flex items-center justify-between text-sm">
                <label className="flex items-center gap-2 text-[#657594]">
                  <input type="checkbox" name="remember" className="accent-[#20365F]" />
                  Remember me
                </label>

                {portal === 'patient' && (
                  <button
                    type="button"
                    onClick={() => { setMode('forgot'); setResult(null); setShowPassword(false) }}
                    className="font-semibold text-[#315C9B]"
                  >
                    Forgot Password?
                  </button>
                )}
              </div>
            )}

            {result && (!result.fieldErrors || result.ok) && (
              <p
                role="status"
                className={`rounded-xl p-3 text-sm ${result.ok ? 'bg-[#e8f6f0] text-[#246d52]' : 'bg-[#fff0f1] text-[#b93643]'}`}
              >
                {result.message}
              </p>
            )}

            <Button type="submit" disabled={pending} className="mt-1 w-full py-3">
              {pending
                ? 'Please wait…'
                : mode === 'forgot'
                  ? 'Send Reset Link'
                  : mode === 'login'
                  ? portal === 'admin'
                    ? 'Sign in as administrator'
                    : 'Sign in as patient'
                  : 'Create Account'}
            </Button>
          </form>

          {portal === 'patient' && (
            <p className="mt-7 text-center text-sm text-[#657594]">
              {mode === 'login' ? 'New to WellDent?' : mode === 'register' ? 'Already have an account?' : 'Remembered your password?'}{' '}
              <button
                type="button"
                onClick={() => {
                  setMode(mode === 'login' ? 'register' : 'login')
                  setShowPassword(false)
                  setResult(null)
                }}
                className="font-bold text-[#315C9B]"
              >
                {mode === 'login' ? 'Create an account' : 'Back to sign in'}
              </button>
            </p>
          )}

          <div className="mt-9 flex justify-end">
            {portal === 'patient' ? (
              <Link
                href="/admin-login"
                className="text-xs font-semibold text-[#657594] transition hover:text-[#315C9B]"
              >
                Admin Portal
              </Link>
            ) : (
              <Link
                href="/"
                className="text-xs font-semibold text-[#657594] transition hover:text-[#315C9B]"
              >
                Back to Patient Login
              </Link>
            )}
          </div>
        </div>
      </section>
    </main>
  )
}
