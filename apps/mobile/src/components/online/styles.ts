// Shared RN styles for the online-multiplayer subcomponents.
import { StyleSheet } from 'react-native';
import { colors, radii } from '@ultimate-tricki/ui';
import { touchBox, touchField, touchLink } from '../../theme/touch';

export const onlineStyles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.bg, padding: 16, gap: 14 },
  scroll: { flex: 1, backgroundColor: colors.bg },
  game: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 6, paddingVertical: 12, gap: 10 },
  center: { alignItems: 'center', justifyContent: 'center' },
  h1: { color: colors.text, fontSize: 24, fontWeight: '700' },
  h2: { color: colors.text, fontSize: 18, fontWeight: '600' },
  body: { color: colors.text, fontSize: 14 },
  label: { color: colors.text3, fontSize: 12, textTransform: 'uppercase' },
  caption: { color: colors.text3, fontSize: 12 },
  card: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: radii.lg, padding: 14, gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  input: {
    backgroundColor: colors.surface2,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.sm,
    color: colors.text,
    padding: 10,
    // A field in a row may shrink below its default width instead of pushing the button out.
    minWidth: 0,
    ...touchField,
  },
  btn: { ...touchBox, backgroundColor: colors.blueFill, borderRadius: radii.sm, paddingVertical: 12, paddingHorizontal: 20, alignItems: 'center' },
  btnText: { color: '#fff', fontWeight: '600' },
  btnDanger: { ...touchBox, backgroundColor: colors.error, borderRadius: radii.sm, paddingVertical: 12, paddingHorizontal: 20, alignItems: 'center' },
  btnSecondary: {
    ...touchBox,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.sm,
    paddingVertical: 12,
    paddingHorizontal: 20,
    alignItems: 'center',
  },
  btnSecondaryText: { color: colors.text },
  link: touchLink,
  linkText: { color: colors.text2, textAlign: 'center' },
  disabled: { opacity: 0.5 },
});

export function formatClock(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}
