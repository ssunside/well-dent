export type User = {
  id: string
  firstName: string
  lastName: string
  email: string
  contactNumber: string
  role: 'patient' | 'admin'
  status: 'active' | 'inactive'
  createdAt: string
}
export type Service = {
  id: string
  name: string
  description: string
  price: number
  durationMinutes: number
  icon: string
  active: boolean
  archived?: boolean | null
}
export type Dentist = {
  id: string
  fullName: string
  email: string
  contactNumber: string
  specialization: string
  services?: (Service | string)[] | null
  profileImage?: { id: string; url?: string | null } | string | null
  active: boolean
  archived?: boolean | null
  archivedAt?: string | null
}
export type UnavailableDate = { id?: string; date: string; reason: string }
export type Schedule = {
  id: string
  label: string
  dentist: Dentist | string
  workingDays: string[]
  startTime: string
  endTime: string
  slotMinutes: number
  unavailableDates?: UnavailableDate[]
  active: boolean
}
export type Appointment = {
  id: string
  appointmentCode: string
  patient: User | string
  dentist: Dentist | string
  service: Service | string
  date: string
  time: string
  status: 'confirmed' | 'completed' | 'cancelled'
  priceSnapshot: number
  durationSnapshot: number
  completedAt?: string
  createdAt: string
}
export type Review = {
  id: string
  appointment: Appointment | string
  patient: User | string
  dentist: Dentist | string
  service: Service | string
  rating: number
  feedback: string
  moderationStatus: 'visible' | 'hidden'
  createdAt: string
}
export type Notification = {
  id: string
  title: string
  message: string
  type: string
  read: boolean
  target: string
  recipient?: User | string
  appointment?: Appointment | string | null
  createdAt: string
}
export type Activity = {
  id: string
  title: string
  description: string
  actor: string
  createdAt: string
  target?: string
  appointment?: Appointment | string | null
}
export type ClinicData = {
  services: Service[]
  dentists: Dentist[]
  schedules: Schedule[]
  appointments: Appointment[]
  reviews: Review[]
  notifications: Notification[]
  patients: User[]
  activities: Activity[]
}
export type RunAction = (input: {
  operation: string
  id?: string
  data?: Record<string, unknown>
}) => Promise<import('@/app/(frontend)/actions').ActionResult>
