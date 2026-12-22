import type { FC } from 'react';
import { View, Text, ActivityIndicator, StyleSheet } from 'react-native';
import { colors } from '@ultimate-tricki/ui';
import { MIN_TOUCH } from '../../theme/touch';
import { Button } from './Button';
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
          <Button key={a.label} label={a.label} onPress={a.onPress} kind={a.primary ? 'primary' : 'secondary'} style={styles.btn} />
        ))}
      </View>
    ) : null}
    {note ? <Text style={styles.note} accessibilityLiveRegion="polite">{note}</Text> : null}
  </View>
);

const styles = StyleSheet.create({
  // Alone on a screen it sits in the middle of it.
  box: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: 10, padding: 24 },
  compact: { flexGrow: 0, padding: 12 },
  title: { color: colors.text, fontSize: 18, fontWeight: '600', textAlign: 'center' },
  body: { color: colors.text2, fontSize: 15, lineHeight: 22, textAlign: 'center', maxWidth: 340 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 10, marginTop: 8 },
  btn: { minHeight: MIN_TOUCH },
  note: { color: colors.text2, fontSize: 13, textAlign: 'center' },
});
