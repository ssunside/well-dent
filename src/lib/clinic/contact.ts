
export function formatPhilippineMobileNumber(value: string): string {
  let digits = value.replace(/\D/g, '')

  if (digits.startsWith('63')) {
    digits = digits.slice(2)
  }

  if (digits.startsWith('0')) {
    digits = digits.slice(1)
  }

  digits = digits.slice(0, 10)

  return digits ? `+63 ${digits}` : ''
}

export function isValidPhilippineMobileNumber(value: string): boolean {
  return /^\+63 9\d{9}$/.test(value.trim())
}

export function normalizePhilippineMobileNumber(value: string): string {
  return formatPhilippineMobileNumber(value.trim())
}
