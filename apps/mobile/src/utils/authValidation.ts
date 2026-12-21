// Field checks shared by sign-in, sign-up and reset. Same rules as web and desktop; a failed
// check answers with the i18n key of its message.
import type { ErrorKey } from './errorMessage';

const USERNAME_SHAPE = /^[a-zA-Z][a-zA-Z0-9_]*$/;

export const AUTH_ERROR = {
  identifier: 'errors.auth.identifierInvalid',
  email: 'errors.auth.emailInvalid',
  resetEmail: 'errors.auth.resetEmail',
  usernameLength: 'errors.username.length',
  usernameShape: 'errors.username.chars',
  password: 'errors.auth.passwordShort6',
  newPassword: 'errors.auth.passwordShort8',
} as const satisfies Record<string, ErrorKey>;

/** The answer to a name someone else has; its code maps to the "already taken" message. */
export const USERNAME_TAKEN = { code: 'username_taken', message: 'Username is already taken' } as const;

export function isEmail(value: string): boolean {
  return value.includes('@') && value.includes('.');
}

/** Sign-in accepts an email or a username; an '@' decides which one it is. */
export function validateIdentifier(value: string): ErrorKey | null {
  const id = value.trim();
  return (id.includes('@') ? id.includes('.') : id.length >= 3) ? null : AUTH_ERROR.identifier;
}

export function validateUsername(name: string): ErrorKey | null {
  if (name.length < 3 || name.length > 20) return AUTH_ERROR.usernameLength;
  return USERNAME_SHAPE.test(name) ? null : AUTH_ERROR.usernameShape;
}

/** Sign-in: older accounts may have a 6-character password. */
export function validatePassword(password: string): ErrorKey | null {
  return password.length >= 6 ? null : AUTH_ERROR.password;
}

/** Sign-up: the same minimum as web and desktop. */
export function validateNewPassword(password: string): ErrorKey | null {
  return password.length >= 8 ? null : AUTH_ERROR.newPassword;
}
