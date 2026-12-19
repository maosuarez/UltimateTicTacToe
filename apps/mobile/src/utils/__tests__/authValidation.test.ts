import { validateIdentifier, validateUsername } from '../authValidation';

describe('validateIdentifier', () => {
  it.each(['ann@example.com', 'ann', 'ann_01'])('accepts %s', (v) => expect(validateIdentifier(v)).toBeNull());
  it.each(['', 'an', 'ann@example', '  '])('rejects %j', (v) => expect(validateIdentifier(v)).not.toBeNull());
});

describe('validateUsername', () => {
  it.each(['ann', 'Ann_01', 'a'.repeat(20)])('accepts %s', (v) => expect(validateUsername(v)).toBeNull());
  it.each(['an', 'a'.repeat(21), '1ann', 'ann smith', 'ann-x', 'ñandu'])('rejects %j', (v) => expect(validateUsername(v)).not.toBeNull());
});
