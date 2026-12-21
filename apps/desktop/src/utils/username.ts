// username.ts — Pure validation for profile usernames. Mirrors the rules the
// sign-up form enforces: 3–20 chars, starts with a letter, then letters,
// digits, or underscores. Never contains '@', which is what lets sign-in tell
// a username apart from an email.

const USERNAME_PATTERN = /^[a-zA-Z][a-zA-Z0-9_]*$/;

/** Returns the error key, or `null` when `username` is valid. */
export function validateUsername(username: string): 'errors.username.length' | 'errors.username.chars' | null {
  if (username.length < 3 || username.length > 20) {
    return 'errors.username.length';
  }
  if (!USERNAME_PATTERN.test(username)) {
    return 'errors.username.chars';
  }
  return null;
}

/** True when a SupabaseError-shaped value is Postgres' unique_violation. */
export function isUniqueViolation(err: unknown): boolean {
  return err !== null && typeof err === 'object' && 'code' in err && (err as { code: unknown }).code === '23505';
}
