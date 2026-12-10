'use client'

import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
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
import { WeekdayDateField } from '@/components/ui/WeekdayDateField'
import { idOf, itemOf, prettyDate, prettyTime, weekdayDate, clinicDate } from '@/lib/clinic/format'
import { WEEKEND_MESSAGE, isWeekend, validWorkingHours } from '@/lib/clinic/availability'
import type { ClinicData, RunAction, UnavailableDate, Schedule } from '@/lib/clinic/types'
import { useRunner, ConfirmDialog, FormError } from '@/components/admin/AdminShared'

const datesOf = (schedule: Schedule | null): UnavailableDate[] =>
  (schedule?.unavailableDates ?? [])
    .map(({ date, reason }) => ({ date: date.slice(0, 10), reason }))
    .sort((a, b) => a.date.localeCompare(b.date))
const dayNames: Record<string, string> = {
  '1': 'Mon',
  '2': 'Tue',
  '3': 'Wed',
  '4': 'Thu',
  '5': 'Fri',
}
const reasonChips = ['Leave', 'Absence', 'Training', 'Conference']
const DAY_MS = 86_400_000

export function SchedulesView({ data, run }: { data: ClinicData; run: RunAction }) {
  const [edit, setEdit] = useState<Schedule | null | 'new'>(null)
  const [removing, setRemoving] = useState<Schedule | null>(null)
  const [filter, setFilter] = useState('')
  const [editing, setEditing] = useState<{
    schedule: Schedule
    date: string
    reason: string
  } | null>(null)
  const [deleting, setDeleting] = useState<{ schedule: Schedule; date: string } | null>(null)
  const [scheduleOverrides, setScheduleOverrides] = useState<Record<string, Schedule>>({})
  const [newSchedules, setNewSchedules] = useState<Schedule[]>([])
  const remover = useRunner(run)

  // Keep the schedule card and the unavailable-date table synchronized immediately
  // after a successful save, while router.refresh() reloads the persisted records.
  useEffect(() => {
    setScheduleOverrides({})
    setNewSchedules([])
  }, [data.schedules])

  const saveScheduleLocally = (updated: Schedule) => {
    if (data.schedules.some((item) => item.id === updated.id)) {
      setScheduleOverrides((current) => ({ ...current, [updated.id]: updated }))
      return
    }
    setNewSchedules((current) => [
      ...current.filter((item) => item.id !== updated.id),
      updated,
    ])
  }

  const schedules = [
    ...data.schedules.map((schedule) => scheduleOverrides[schedule.id] ?? schedule),
    ...newSchedules.filter((added) => !data.schedules.some((item) => item.id === added.id)),
  ].filter((schedule) => !itemOf(schedule.dentist, data.dentists)?.archived)
  const rows = schedules
    .filter((schedule) => !filter || idOf(schedule.dentist) === filter)
    .flatMap((schedule) => datesOf(schedule).map((item) => ({ schedule, ...item })))
    .sort((a, b) => a.date.localeCompare(b.date))
  return (
    <>
      <PageTitle
        title="Manage Schedules"
        description="Working hours and unavailable dates are enforced by the booking validator."
        action={
          <Button onClick={() => setEdit('new')}>
            <Icon name="plus" />
            Add Schedule
          </Button>
        }
      />
      <div className="grid gap-5 lg:grid-cols-2">
        {schedules.map((s) => (
          <Card key={s.id} className="p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold">{itemOf(s.dentist, data.dentists)?.fullName}</h2>
                <p className="text-sm text-[#526481]">{s.label}</p>
              </div>
              <Status value={s.active ? 'active' : 'inactive'} />
            </div>
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              {[
                ['Working Days', s.workingDays.map((day) => dayNames[day]).join(', ')],
                ['Working Hours', `${prettyTime(s.startTime)} – ${prettyTime(s.endTime)}`],
                ['Slot Duration', `${s.slotMinutes} minutes`],
                ['Unavailable Dates', String(s.unavailableDates?.length ?? 0)],
              ].map(([label, value]) => (
                <div key={label} className="rounded-xl bg-[#f7f9fd] p-3">
                  <span className="text-sm text-[#526481]">{label}</span>
                  <strong className="mt-1 block text-sm">{value}</strong>
                </div>
              ))}
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button variant="secondary" onClick={() => setEdit(s)}>
                Edit Schedule
              </Button>
              <Button
                variant="danger"
                onClick={() => {
                  remover.setError('')
                  setRemoving(s)
                }}
              >
                Delete Schedule
              </Button>
            </div>
          </Card>
        ))}
      </div>
      {!schedules.length && (
        <p className="rounded-xl bg-white p-8 text-center text-[#526481]">No schedules yet.</p>
      )}

      <Card className="mt-8 overflow-hidden">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#e5eaf3] p-5">
          <div>
            <h2 className="text-xl font-bold">Dentist Unavailable Dates</h2>
            <p className="mt-1 text-sm text-[#526481]">
              Dates when a dentist can’t be booked. Each dentist is managed separately.
            </p>
          </div>
          <Field label="Dentist">
            <select
              className={`${inputClass} min-w-56`}
              value={filter}
              onChange={(event) => setFilter(event.target.value)}
            >
              <option value="">All dentists</option>
              {schedules.map((schedule) => (
                <option key={schedule.id} value={idOf(schedule.dentist)}>
                  {itemOf(schedule.dentist, data.dentists)?.fullName}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="bg-[#f7f9fd] text-[#526481]">
              <tr>
                {['Dentist', 'Date', 'Day', 'Reason', 'Actions'].map((h) => (
                  <th key={h} className="px-5 py-3 font-semibold">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#edf0f5]">
              {rows.map((row) => (
                <tr key={`${row.schedule.id}-${row.date}`}>
                  <td className="px-5 py-4 font-semibold">
                    {itemOf(row.schedule.dentist, data.dentists)?.fullName}
                  </td>
                  <td className="px-5 py-4">{prettyDate(row.date)}</td>
                  <td className="px-5 py-4">
                    {new Intl.DateTimeFormat('en-US', { weekday: 'long', timeZone: 'UTC' }).format(
                      new Date(`${row.date}T00:00:00Z`),
                    )}
                  </td>
                  <td className="px-5 py-4">{row.reason || '—'}</td>
                  <td className="px-5 py-4">
                    <div className="flex gap-2">
                      <Button
                        variant="ghost"
                        onClick={() =>
                          setEditing({ schedule: row.schedule, date: row.date, reason: row.reason })
                        }
                      >
                        Edit
                      </Button>
                      <Button
                        variant="danger"
                        onClick={() => {
                          remover.setError('')
                          setDeleting({ schedule: row.schedule, date: row.date })
                        }}
                      >
                        Remove
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!rows.length && (
            <p className="p-8 text-center text-[#526481]">
              No unavailable dates{filter ? ' for this dentist' : ''}.
            </p>
          )}
        </div>
      </Card>

      {edit && (
        <ScheduleModal
          schedule={edit === 'new' ? null : edit}
          data={data}
          run={run}
          onSaved={saveScheduleLocally}
          onClose={() => setEdit(null)}
        />
      )}
      {removing && (
        <ConfirmDialog
          title="Delete schedule?"
          confirmLabel="Delete Schedule"
          busy={remover.busy}
          error={remover.error}
          onClose={() => setRemoving(null)}
          onConfirm={async () => {
            if ((await remover.exec({ operation: 'delete-schedule', id: removing.id })).ok)
              setRemoving(null)
          }}
        >
          <p>
            Delete <strong>{removing.label}</strong> for{' '}
            {itemOf(removing.dentist, data.dentists)?.fullName}? Patients won’t be able to book this
            dentist until a schedule is added again. Existing appointments are not affected, and
            other dentists’ schedules stay unchanged.
          </p>
        </ConfirmDialog>
      )}
      {deleting && (
        <ConfirmDialog
          title="Remove unavailable date?"
          confirmLabel="Remove Date"
          busy={remover.busy}
          error={remover.error}
          onClose={() => setDeleting(null)}
          onConfirm={async () => {
            const unavailableDates = datesOf(deleting.schedule).filter(
              (item) => item.date !== deleting.date,
            )
            if (
              (
                await remover.exec({
                  operation: 'update-unavailable-dates',
                  id: deleting.schedule.id,
                  data: { unavailableDates },
                })
              ).ok
            ) {
              saveScheduleLocally({ ...deleting.schedule, unavailableDates })
              setDeleting(null)
            }
          }}
        >
          <p>
            {itemOf(deleting.schedule.dentist, data.dentists)?.fullName} will become available on{' '}
            <strong>{weekdayDate(deleting.date)}</strong>, and patients can book that date when time
            slots are open. Other unavailable dates are kept.
          </p>
        </ConfirmDialog>
      )}
      {editing && (
        <DateEditDialog
          target={editing}
          data={data}
          run={run}
          onSaved={(unavailableDates) =>
            saveScheduleLocally({ ...editing.schedule, unavailableDates })
          }
          onClose={() => setEditing(null)}
        />
      )}
    </>
  )
}

function DateEditDialog({
  target,
  data,
  run,
  onSaved,
  onClose,
}: {
  target: { schedule: Schedule; date: string; reason: string }
  data: ClinicData
  run: RunAction
  onSaved: (unavailableDates: UnavailableDate[]) => void
  onClose: () => void
}) {
  const [date, setDate] = useState(target.date)
  const [reason, setReason] = useState(target.reason)
  const [problem, setProblem] = useState('')
  const saver = useRunner(run)
  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (!date) return setProblem('Choose a date.')
    if (isWeekend(date)) return setProblem(WEEKEND_MESSAGE)
    const others = datesOf(target.schedule).filter((item) => item.date !== target.date)
    if (others.some((item) => item.date === date))
      return setProblem('That date is already marked unavailable for this dentist.')
    setProblem('')
    const unavailableDates = [...others, { date, reason }]
    if (
      (
        await saver.exec({
          operation: 'update-unavailable-dates',
          id: target.schedule.id,
          data: { unavailableDates },
        })
      ).ok
    ) {
      onSaved(unavailableDates)
      onClose()
    }
  }
  return (
    <Modal title="Edit Unavailable Date" onClose={onClose}>
      <form onSubmit={submit} noValidate className="grid gap-4">
        <p className="text-sm text-[#526481]">
          {itemOf(target.schedule.dentist, data.dentists)?.fullName}
        </p>
        <WeekdayDateField
          label="Date"
          date={date}
          onDate={(value) => {
            setDate(value)
            setProblem('')
          }}
        />
        <FormError message={isWeekend(date) ? '' : problem} />
        <Field label="Reason">
          <input
            className={inputClass}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder="Reason (leave, absence)"
          />
        </Field>
        <FormError message={saver.error} />
        <div className="flex flex-wrap justify-end gap-3">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={saver.busy}>
            {saver.busy ? 'Saving…' : 'Save Changes'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}

function ScheduleModal({
  schedule,
  data,
  run,
  onSaved,
  onClose,
}: {
  schedule: Schedule | null
  data: ClinicData
  run: RunAction
  onSaved: (schedule: Schedule) => void
  onClose: () => void
}) {
  const formId = useId()
  const formRef = useRef<HTMLFormElement>(null)
  const [dates, setDates] = useState<UnavailableDate[]>(datesOf(schedule))
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [reason, setReason] = useState('')
  const [editingDate, setEditingDate] = useState<string | null>(null)
  const [removeDate, setRemoveDate] = useState<string | null>(null)
  const [dateError, setDateError] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [active, setActive] = useState(schedule?.active ?? true)
  const saver = useRunner(run)

  const addDates = () => {
    if (!from) return setDateError('Choose a From date.')
    const end = to || from
    if (isWeekend(from) || isWeekend(end)) return setDateError(WEEKEND_MESSAGE)
    if (end < from) return setDateError('The To date can’t be earlier than the From date.')
    const count =
      Math.round((Date.parse(`${end}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS) + 1
    if (count > 366) return setDateError('Choose a range of 366 days or fewer.')
    const next = new Map(
      dates.filter((item) => item.date !== editingDate).map((item) => [item.date, item.reason]),
    )
    for (let index = 0; index < count; index += 1) {
      const day = new Date(Date.parse(`${from}T00:00:00Z`) + index * DAY_MS)
        .toISOString()
        .slice(0, 10)
      if (!isWeekend(day)) next.set(day, reason.trim() || 'Unavailable')
    }
    setDates(
      [...next]
        .map(([date, text]) => ({ date, reason: text }))
        .sort((a, b) => a.date.localeCompare(b.date)),
    )
    setFrom('')
    setTo('')
    setReason('')
    setEditingDate(null)
    setDateError('')
  }
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    if (isWeekend(from) || isWeekend(to)) return setDateError(WEEKEND_MESSAGE)
    const values: Schedule = {
      id: schedule?.id ?? '',
      label: String(form.get('label')),
      dentist: String(form.get('dentist')),
      workingDays: form.getAll('workingDays').map(String),
      startTime: String(form.get('startTime')),
      endTime: String(form.get('endTime')),
      slotMinutes: Number(form.get('slotMinutes')),
      active,
      unavailableDates: dates,
    }
    const found = {
      label: values.label.trim() ? '' : 'Schedule label is required.',
      dentist: values.dentist ? '' : 'Choose a dentist.',
      workingDays: values.workingDays.length ? '' : 'Choose at least one weekday.',
      hours: validWorkingHours(values) ? '' : 'Choose hours and a slot duration that fit.',
    }
    setErrors(found)
    const first = ['label', 'dentist', 'workingDays', 'hours'].find(
      (key) => found[key as keyof typeof found],
    )
    if (first) {
      requestAnimationFrame(() => {
        const selector =
          first === 'workingDays'
            ? '[name="workingDays"]'
            : first === 'hours'
              ? '[name="startTime"]'
              : `[name="${first}"]`
        formRef.current?.querySelector<HTMLElement>(selector)?.focus()
      })
      return
    }
    const { id, ...fields } = values
    const result = await saver.exec({
      operation: 'save-schedule',
      id: id || undefined,
      data: fields,
    })
    if (result.ok) {
      onSaved({ ...values, id: result.id ?? id })
      onClose()
    }
  }
  return (
    <Modal
      title={schedule ? 'Edit Schedule' : 'Add Schedule'}
      onClose={onClose}
      size="schedule"
      footer={
        <>
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form={formId} disabled={saver.busy}>
            {saver.busy ? 'Saving…' : 'Save Schedule'}
          </Button>
        </>
      }
    >
      <form
        id={formId}
        ref={formRef}
        onSubmit={submit}
        noValidate
        className="grid w-full min-w-0 grid-cols-1 gap-5"
        style={{ display: 'flex', flexDirection: 'column', gap: 20, width: '100%', minWidth: 0 }}
      >
        <div
          className="grid items-start gap-4 sm:grid-cols-2"
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
            gap: 16,
            width: '100%',
            minWidth: 0,
          }}
        >
          <Field
            label="Schedule Label"
            error={errors.label}
            style={{ display: 'grid', gap: 4, minWidth: 0 }}
          >
            <input
              name="label"
              style={{ width: '100%', minWidth: 0, minHeight: 44 }}
              className={`${inputClass} ${errors.label ? invalidInputClass : ''}`}
              defaultValue={schedule?.label}
              aria-invalid={Boolean(errors.label)}
              onChange={() => setErrors((current) => ({ ...current, label: '' }))}
            />
          </Field>
          <Field
            label="Dentist"
            error={errors.dentist}
            style={{ display: 'grid', gap: 4, minWidth: 0 }}
          >
            <select
              name="dentist"
              style={{ width: '100%', minWidth: 0, minHeight: 44 }}
              className={`${inputClass} ${errors.dentist ? invalidInputClass : ''}`}
              defaultValue={idOf(schedule?.dentist)}
              aria-invalid={Boolean(errors.dentist)}
              onChange={() => setErrors((current) => ({ ...current, dentist: '' }))}
            >
              <option value="">Select dentist</option>
              {data.dentists
                .filter((d) => !d.archived || d.id === idOf(schedule?.dentist))
                .map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.fullName}
                  </option>
                ))}
            </select>
          </Field>
        </div>
        <fieldset
          style={{ width: '100%', minWidth: 0, margin: 0 }}
          className={errors.workingDays ? 'rounded-xl outline-1 outline-[#d94a55]' : ''}
        >
          <legend className="mb-2 text-sm font-medium text-[#34496d]">Working Days</legend>
          <div
            className="flex flex-wrap gap-x-5 gap-y-1"
            style={{ display: 'flex', flexWrap: 'wrap', columnGap: 20, rowGap: 4, width: '100%' }}
          >
            {[...Object.entries(dayNames), ['6', 'Sat'], ['0', 'Sun']].map(([value, label]) => {
              const blocked = value === '6' || value === '0'
              return (
                <label
                  key={value}
                  className={`flex min-h-9 items-center gap-2 text-sm ${blocked ? 'text-[#526481] line-through' : ''}`}
                >
                  <input
                    name="workingDays"
                    type="checkbox"
                    value={value}
                    disabled={blocked}
                    defaultChecked={!blocked && (schedule?.workingDays.includes(value) ?? true)}
                    onChange={() => setErrors((current) => ({ ...current, workingDays: '' }))}
                    className="size-4 accent-[#20365F]"
                  />
                  {label}
                </label>
              )
            })}
          </div>
          <p className="text-sm leading-5 text-[#526481]">{WEEKEND_MESSAGE}</p>
          {errors.workingDays && (
            <p role="alert" className="text-xs font-medium text-[#b93643]">
              {errors.workingDays}
            </p>
          )}
        </fieldset>
        <div
          className="grid grid-cols-1 gap-4 sm:grid-cols-3"
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
            gap: 16,
            width: '100%',
            minWidth: 0,
          }}
        >
          <Field
            label="Start Time"
            error={errors.hours}
            style={{ display: 'grid', gap: 4, minWidth: 0 }}
          >
            <input
              type="time"
              name="startTime"
              style={{ width: '100%', minWidth: 0, minHeight: 44 }}
              className={`${inputClass} ${errors.hours ? invalidInputClass : ''}`}
              defaultValue={schedule?.startTime ?? '09:00'}
              aria-invalid={Boolean(errors.hours)}
              onChange={() => setErrors((current) => ({ ...current, hours: '' }))}
            />
          </Field>
          <Field label="End Time" style={{ display: 'grid', gap: 4, minWidth: 0 }}>
            <input
              type="time"
              name="endTime"
              style={{ width: '100%', minWidth: 0, minHeight: 44 }}
              className={`${inputClass} ${errors.hours ? invalidInputClass : ''}`}
              defaultValue={schedule?.endTime ?? '17:00'}
              aria-invalid={Boolean(errors.hours)}
              onChange={() => setErrors((current) => ({ ...current, hours: '' }))}
            />
          </Field>
          <Field label="Slot Minutes" style={{ display: 'grid', gap: 4, minWidth: 0 }}>
            <input
              type="number"
              name="slotMinutes"
              style={{ width: '100%', minWidth: 0, minHeight: 44 }}
              className={`${inputClass} ${errors.hours ? invalidInputClass : ''}`}
              min="15"
              step="15"
              defaultValue={schedule?.slotMinutes ?? 30}
              aria-invalid={Boolean(errors.hours)}
              onChange={() => setErrors((current) => ({ ...current, hours: '' }))}
            />
          </Field>
        </div>

        <section
          className="rounded-2xl bg-[#f7f9fd] p-4"
          style={{ width: '100%', minWidth: 0 }}
          aria-labelledby="unavailable-heading"
        >
          <h3 id="unavailable-heading" className="mb-2 flex items-center gap-2 text-sm font-bold">
            Unavailable Dates{' '}
            <span className="rounded-full bg-[#dfe8fb] px-2 text-xs">{dates.length}</span>
          </h3>
          <ul className="grid gap-3">
            {dates.map((item) => {
              const parts = new Intl.DateTimeFormat('en-US', {
                month: 'short',
                day: 'numeric',
                timeZone: 'UTC',
              }).formatToParts(new Date(`${item.date}T00:00:00Z`))
              return (
                <li
                  key={item.date}
                  className="flex items-center gap-3 rounded-xl border border-[#e0e6f1] bg-white p-3"
                >
                  <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-[#fff0f1] text-center text-[#a5283b]">
                    <span className="block text-[10px] font-bold uppercase leading-none">
                      {parts.find((p) => p.type === 'month')?.value}
                    </span>
                    <span className="block text-lg font-bold leading-none">
                      {parts.find((p) => p.type === 'day')?.value}
                    </span>
                  </span>
                  <span className="min-w-0 flex-1">
                    <strong className="block text-sm">{weekdayDate(item.date)}</strong>
                    <span className="block break-words text-sm text-[#526481]">{item.reason}</span>
                  </span>
                  <button
                    type="button"
                    aria-label={`Edit ${item.date}`}
                    onClick={() => {
                      setEditingDate(item.date)
                      setFrom(item.date)
                      setTo('')
                      setReason(item.reason)
                      setDateError('')
                    }}
                    className="grid size-11 place-items-center rounded-xl border border-[#d6deed] text-[#34496d] hover:bg-[#EAF0FF]"
                  >
                    <Icon name="edit" className="size-4" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Remove ${item.date}`}
                    onClick={() => setRemoveDate(item.date)}
                    className="grid size-11 place-items-center rounded-xl border border-[#efbbc0] text-[#b93643] hover:bg-[#fff2f3]"
                  >
                    <Icon name="trash" className="size-4" />
                  </button>
                </li>
              )
            })}
          </ul>
          {!dates.length && <p className="text-sm text-[#526481]">No unavailable dates.</p>}
          <div
            className="mt-4 grid gap-4 rounded-xl border border-dashed border-[#cdd7ec] p-4"
            style={{ display: 'grid', gap: 16, width: '100%', minWidth: 0 }}
          >
            <p className="text-sm font-bold">
              {editingDate ? `Editing ${weekdayDate(editingDate)}` : 'Add unavailable date'}
            </p>
            <div
              className="grid gap-3 sm:grid-cols-2"
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                gap: 16,
                width: '100%',
                minWidth: 0,
              }}
            >
              <WeekdayDateField
                label="From"
                date={from}
                min={editingDate ? undefined : clinicDate()}
                style={{ display: 'grid', gap: 4, minWidth: 0 }}
                inputStyle={{ width: '100%', minWidth: 0, minHeight: 44 }}
                onDate={(value) => {
                  setFrom(value)
                  setDateError('')
                }}
              />
              <WeekdayDateField
                label="To (optional, for a range)"
                date={to}
                min={from || undefined}
                style={{ display: 'grid', gap: 4, minWidth: 0 }}
                inputStyle={{ width: '100%', minWidth: 0, minHeight: 44 }}
                onDate={(value) => {
                  setTo(value)
                  setDateError('')
                }}
              />
            </div>
            <Field label="Reason" style={{ display: 'grid', gap: 4, minWidth: 0 }}>
              <input
                className={inputClass}
                style={{ width: '100%', minWidth: 0, minHeight: 44 }}
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                placeholder="Reason (leave, absence)"
              />
            </Field>
            <div
              className="flex flex-wrap gap-2"
              style={{ display: 'flex', flexWrap: 'wrap', gap: 8, width: '100%' }}
            >
              {reasonChips.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  aria-pressed={reason === chip}
                  onClick={() => setReason(chip)}
                  className={`min-h-10 rounded-full border px-4 text-sm ${reason === chip ? 'border-[#315C9B] bg-[#EAF0FF] font-semibold' : 'border-[#d6deed] bg-white'}`}
                >
                  {chip}
                </button>
              ))}
            </div>
            {dateError && (
              <p role="alert" className="text-sm font-medium text-[#b93643]">
                {dateError}
              </p>
            )}
            <div
              className="grid gap-2"
              style={{ display: 'grid', gap: 8, width: '100%', minWidth: 0 }}
            >
              <Button type="button" className="w-full" style={{ width: '100%' }} onClick={addDates}>
                {editingDate ? 'Update date' : '+ Add to list'}
              </Button>
              {editingDate && (
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => {
                    setEditingDate(null)
                    setFrom('')
                    setTo('')
                    setReason('')
                    setDateError('')
                  }}
                >
                  Cancel edit
                </Button>
              )}
            </div>
          </div>
        </section>

        <label
          className="flex min-h-9 w-fit items-center gap-2 text-sm font-medium"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            whiteSpace: 'nowrap',
            width: 'fit-content',
          }}
        >
          <input
            name="active"
            type="checkbox"
            checked={active}
            onChange={(event) => setActive(event.target.checked)}
            className="size-4 accent-[#20365F]"
          />{' '}
          Active schedule
        </label>
        <FormError message={saver.error} />
        {removeDate && (
          <ConfirmDialog
            title="Remove unavailable date?"
            confirmLabel="Remove Date"
            onClose={() => setRemoveDate(null)}
            onConfirm={() => {
              setDates((previous) => previous.filter((item) => item.date !== removeDate))
              setRemoveDate(null)
            }}
          >
            <p>
              Remove <strong>{weekdayDate(removeDate)}</strong> from the list? The dentist becomes
              available that day once you save the schedule.
            </p>
          </ConfirmDialog>
        )}
      </form>
    </Modal>
  )
}