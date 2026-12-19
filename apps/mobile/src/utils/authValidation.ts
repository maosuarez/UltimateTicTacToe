// Field checks shared by sign-in, sign-up and reset. Same rules as web and desktop;
// the text lives here until translate-mobile-app moves it to the language files.

const USERNAME_SHAPE = /^[a-zA-Z][a-zA-Z0-9_]*$/;

export const AUTH_TEXT = {
  identifier: 'Enter a valid email address or username',
  email: 'Invalid email address',
  resetEmail: 'Enter the email address of your account',
  usernameLength: 'Username must be between 3 and 20 characters',
  usernameShape: 'Username can only contain letters, numbers, and underscores, and must start with a letter',
  password: 'Password must be at least 6 characters',
  newPassword: 'Password must be at least 8 characters',
} as const;

/** The answer to a name someone else has; `errorMessageOf` shows its text as is. */
export const USERNAME_TAKEN = { code: 'username_taken', message: 'Username is already taken' } as const;

export function isEmail(value: string): boolean {
  return value.includes('@') && value.includes('.');
}

/** Sign-in accepts an email or a username; an '@' decides which one it is. */
export function validateIdentifier(value: string): string | null {
  const id = value.trim();
  return (id.includes('@') ? id.includes('.') : id.length >= 3) ? null : AUTH_TEXT.identifier;
}

export function validateUsername(name: string): string | null {
  if (name.length < 3 || name.length > 20) return AUTH_TEXT.usernameLength;
  return USERNAME_SHAPE.test(name) ? null : AUTH_TEXT.usernameShape;
}

/** Sign-in: older accounts may have a 6-character password. */
export function validatePassword(password: string): string | null {
  return password.length >= 6 ? null : AUTH_TEXT.password;
}

/** Sign-up: the same minimum as web and desktop. */
export function validateNewPassword(password: string): string | null {
  return password.length >= 8 ? null : AUTH_TEXT.newPassword;
}
