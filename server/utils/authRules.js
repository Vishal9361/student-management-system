/** Login emails must be {username}@school.edu */
export const SCHOOL_EMAIL_DOMAIN = '@school.edu'

/** Letters only, with exactly one digit (e.g. Welcome1). Minimum 6 characters. */
export function isValidSchoolPassword(plain) {
  const s = String(plain).trim()
  if (s.length < 6) return false
  const digitCount = (s.match(/\d/g) || []).length
  if (digitCount !== 1) return false
  return /^[A-Za-z\d]+$/.test(s) && /^[A-Za-z]*\d[A-Za-z]*$/.test(s)
}

export function assertValidSchoolPassword(plain) {
  if (!isValidSchoolPassword(plain)) {
    throw new Error(
      'Password must be at least 6 characters, use only letters and digits, and include exactly one digit (e.g. Welcome1).',
    )
  }
}

/** username part only: starts with a letter; letters, digits, underscore, hyphen */
export function isValidUsername(localPart) {
  return /^[a-z][a-z0-9_-]{0,62}$/i.test(String(localPart).trim())
}

export function toSchoolEmail(usernameOrEmail) {
  const raw = String(usernameOrEmail).trim().toLowerCase()
  if (raw.includes('@')) {
    if (!raw.endsWith(SCHOOL_EMAIL_DOMAIN)) {
      throw new Error(`Login email must end with ${SCHOOL_EMAIL_DOMAIN}`)
    }
    const local = raw.slice(0, -SCHOOL_EMAIL_DOMAIN.length)
    if (!isValidUsername(local)) {
      throw new Error('Invalid username before @school.edu')
    }
    return raw
  }
  if (!isValidUsername(raw)) {
    throw new Error('Username must start with a letter and use letters, numbers, underscores, or hyphens only.')
  }
  return `${raw}${SCHOOL_EMAIL_DOMAIN}`
}
