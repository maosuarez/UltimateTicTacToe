import { describe, expect, it } from 'vitest';
import { isUniqueViolation, validateUsername } from '../username';

describe('validateUsername', () => {
  it.each(['mao', 'maosuarez', 'Mao_2026', 'a'.repeat(20)])('accepts %s', (name) => {
    expect(validateUsername(name)).toBeNull();
  });

  it.each(['ab', 'a'.repeat(21), '1mao', '_mao', 'mao suarez', 'mao@x.com', 'mão'])('rejects %s', (name) => {
    expect(validateUsername(name)).not.toBeNull();
  });
});

describe('isUniqueViolation', () => {
  it('matches only Postgres code 23505', () => {
    expect(isUniqueViolation({ code: '23505', message: 'duplicate key' })).toBe(true);
    expect(isUniqueViolation({ code: 'P0001', message: 'x' })).toBe(false);
    expect(isUniqueViolation(null)).toBe(false);
    expect(isUniqueViolation('23505')).toBe(false);
  });
});
