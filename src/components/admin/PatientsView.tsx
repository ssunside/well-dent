'use client'

import { useState } from 'react'
import { Button, Card, Icon, PageTitle, inputClass } from '@/components/ui/ui'
import { idOf } from '@/lib/clinic/format'
import { formatPhilippineMobileNumber } from '@/lib/clinic/contact'
import type { ClinicData, RunAction, User } from '@/lib/clinic/types'
import { PatientModal } from '@/components/admin/PatientModal'

export function PatientsView({ data, run }: { data: ClinicData; run: RunAction }) {
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState<User | null>(null)
  const patientCode = (patient: User) =>
  `PT-${String(patient.id).slice(-6).toUpperCase()}`
  const query = search.toLowerCase().trim().replace(/\s+/g, ' ')
  const patients = data.patients.filter((p) =>
    [patientCode(p), p.id, `${p.firstName} ${p.lastName}`, p.email].some((value) =>
      value.toLowerCase().replace(/\s+/g, ' ').includes(query),
    ),
  )
  return (
    <>
      <PageTitle
        title="Manage Patients"
        description="Review patient profiles and appointment histories without exposing passwords."
      />
      <Card className="overflow-hidden">
        <div className="relative border-b border-[#e5eaf3] p-4">
          <Icon name="search" className="absolute left-7 top-7 size-4 text-[#526481]" />
          <input
            type="search"
            aria-label="Search by patient ID, name, or email"
            className={`${inputClass} max-w-md pl-9`}
            placeholder="Search by patient ID, name, or email"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[850px] text-left text-sm">
            <thead className="bg-[#f7f9fd] text-[#657594]">
              <tr>
                {[
                  'Patient ID',
                  'Full Name',
                  'Email',
                  'Contact Number',
                  'Registration Date',
                  'Appointments',
                  'Actions',
                ].map((h) => (
                  <th key={h} className="px-5 py-3">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#edf0f5]">
              {patients.map((p) => (
                <tr key={p.id}>
                  <td className="px-5 py-4 font-semibold text-[#315C9B]">{patientCode(p)}</td>
                  <td className="px-5 py-4 font-semibold text-[#172B52]">
                    {p.firstName} {p.lastName}
                  </td>
                  <td className="px-5 py-4">{p.email}</td>
                  <td className="px-5 py-4">{formatPhilippineMobileNumber(p.contactNumber)}</td>
                  <td className="px-5 py-4">{new Date(p.createdAt).toLocaleDateString()}</td>
                  <td className="px-5 py-4">
                    {data.appointments.filter(
                    (a) => idOf(a.patient) === String(p.id)
                  ).length}
                  </td>
                  <td className="px-5 py-4">
                    <Button variant="ghost" onClick={() => setSelected(p)}>
                      View / Edit
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {patients.length === 0 && (
          <p role="status" className="p-8 text-center text-sm text-[#526481]">
            No patients found
          </p>
        )}
      </Card>
      {selected && (
        <PatientModal patient={selected} data={data} run={run} onClose={() => setSelected(null)} />
      )}
    </>
  )
}
