import type { FC } from 'react';
import { View, Text, ActivityIndicator, Pressable, StyleSheet } from 'react-native';
import { colors, radii } from '@ultimate-tricki/ui';
import { touchBox } from '../../theme/touch';
import { EmptyIllustration, type EmptyKind } from './EmptyIllustration';

export interface EmptyAction {
  label: string;
  onPress: () => void;
  primary?: boolean;
}

interface EmptyStateProps {
  title: string;
  body?: string;
  loading?: boolean;
  /** With a kind, the board illustration is drawn above the text. */
  kind?: EmptyKind;
  actions?: EmptyAction[];
  /** Smaller picture, for cards. */
  compact?: boolean;
  /** Result of the last action (e.g. "Shared"), announced to screen readers. */
  note?: string;
}

export const EmptyState: FC<EmptyStateProps> = ({ title, body, loading, kind, actions = [], compact = false, note }) => (
  <View style={[styles.box, compact && styles.compact]}>
    {loading ? <ActivityIndicator color={colors.blue} /> : null}
    {kind ? <EmptyIllustration kind={kind} width={compact ? 120 : 216} /> : null}
    <Text style={styles.title} accessibilityRole={kind ? 'header' : undefined}>{title}</Text>
    {body ? <Text style={styles.body}>{body}</Text> : null}
    {actions.length > 0 ? (
      <View style={styles.actions}>
        {actions.map((a) => (
          <Pressable key={a.label} style={[styles.btn, a.primary && styles.primary]} onPress={a.onPress} accessibilityRole="button">
            <Text style={[styles.btnText, a.primary && styles.primaryText]}>{a.label}</Text>
          </Pressable>
        ))}
      </View>
    ) : null}
    {note ? <Text style={styles.note} accessibilityLiveRegion="polite">{note}</Text> : null}
  </View>
);

const styles = StyleSheet.create({
  box: { alignItems: 'center', gap: 8, padding: 32 },
  compact: { padding: 12 },
  title: { color: colors.text, fontSize: 16, fontWeight: '600', textAlign: 'center' },
  body: { color: colors.text2, fontSize: 13, textAlign: 'center' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 10, marginTop: 8 },
  btn: { ...touchBox, alignItems: 'center', paddingHorizontal: 18, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: radii.md },
  primary: { backgroundColor: colors.blueFill, borderColor: 'transparent' },
  btnText: { color: colors.text, fontSize: 13.5, fontWeight: '600' },
  primaryText: { color: '#fff' },
  note: { color: colors.text2, fontSize: 12, textAlign: 'center' },
});
