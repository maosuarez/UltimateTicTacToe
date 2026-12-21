import { wireTime } from '../format';

it('writes a short clock time that older apps can show as it is', () => {
  expect(wireTime(new Date(2026, 11, 1, 9, 5))).toBe('09:05');
  expect(wireTime(new Date(2026, 11, 1, 23, 40))).toBe('23:40');
});
