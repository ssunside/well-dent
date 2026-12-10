export const DENTAL_SPECIALIZATIONS = [
  'General Dentistry',
  'Orthodontics',
  'Oral Surgery',
  'Endodontics',
  'Periodontics',
  'Prosthodontics',
  'Pediatric Dentistry',
] as const

export type DentalSpecialization = (typeof DENTAL_SPECIALIZATIONS)[number]

export const isDentalSpecialization = (value: string): value is DentalSpecialization =>
  DENTAL_SPECIALIZATIONS.includes(value as DentalSpecialization)
