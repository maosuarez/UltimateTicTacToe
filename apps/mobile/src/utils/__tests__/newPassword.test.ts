import { AUTH_TEXT, validateNewPassword, validatePassword } from '../authValidation';

describe('password length', () => {
  it('asks for 8 characters in a new password but accepts 6 at sign-in', () => {
    expect(validateNewPassword('1234567')).toBe(AUTH_TEXT.newPassword);
    expect(validateNewPassword('12345678')).toBeNull();
    expect(validatePassword('12345')).toBe(AUTH_TEXT.password);
    expect(validatePassword('123456')).toBeNull();
  });
});
