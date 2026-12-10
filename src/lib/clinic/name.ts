const PERSON_NAME_PATTERN = /^[\p{L}\p{M}][\p{L}\p{M} .'-]*$/u

export const isValidPersonName = (value: string) =>
  PERSON_NAME_PATTERN.test(value.trim())

export const personNameError = (label: string, value: string) => {
  if (!value.trim()) return `${label} is required.`

  if (!isValidPersonName(value))
    return `${label} must contain letters only (no numbers).`

  return ''
}