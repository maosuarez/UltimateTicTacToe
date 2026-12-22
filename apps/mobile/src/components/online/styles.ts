// Shared RN styles for the game, lobby and result views.
import { StyleSheet } from 'react-native';
import { colors, radii } from '@ultimate-tricki/ui';
import { GUTTER } from '../../theme/layout';

export const onlineStyles = StyleSheet.create({
  /** Content of a screen with a fixed header. */
  content: { gap: 14, paddingHorizontal: GUTTER, paddingBottom: 16 },
  /** The board, in the middle of the space between the header and the actions. */
  game: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 6, gap: 8 },
  center: { alignItems: 'center', justifyContent: 'center' },
  h2: { color: colors.text, fontSize: 18, fontWeight: '600' },
  body: { color: colors.text, fontSize: 16 },
  label: { color: colors.text2, fontSize: 13, fontWeight: '500' },
  caption: { color: colors.text2, fontSize: 13, lineHeight: 18 },
  card: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: radii.lg, padding: 14, gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  /** Two actions side by side, the same width. */
  half: { flex: 1 },
});

export function formatClock(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}
