/** Must match server/utils/authRules.js */
export const SCHOOL_EMAIL_DOMAIN = '@school.edu'

export function isValidUsername(localPart) {
  return /^[a-z][a-z0-9_-]{0,62}$/i.test(String(localPart).trim())
}

/** @param {string} username — local part only, no @ */
export function buildSchoolEmail(username) {
  const u = String(username).trim().toLowerCase()
  if (!isValidUsername(u)) {
    throw new Error(
      'Username must start with a letter and use only letters, numbers, underscores, or hyphens (max 63 characters).',
    )
  }
  return `${u}${SCHOOL_EMAIL_DOMAIN}`
}

export function isValidSchoolPassword(p) {
  const s = String(p).trim()
  if (s.length < 6) return false
  if ((s.match(/\d/g) || []).length !== 1) return false
  return /^[A-Za-z]*\d[A-Za-z]*$/.test(s)
}

export function schoolPasswordHint() {
  return 'At least 6 characters: letters only, with exactly one digit (example: Welcome1).'
}
