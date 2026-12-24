import type { FC } from 'react';
import { View, Text, ActivityIndicator, StyleSheet } from 'react-native';
import { colors, radii } from '@ultimate-tricki/ui';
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
  /** A card with the picture beside the text, where the height is shared with something else. */
  row?: boolean;
  /** Result of the last action (e.g. "Shared"), announced to screen readers. */
  note?: string;
}

export const EmptyState: FC<EmptyStateProps> = ({ title, body, loading, kind, actions = [], compact = false, row = false, note }) => {
  const text = (
    <>
      <Text style={[styles.title, row && styles.left]} accessibilityRole={kind ? 'header' : undefined}>{title}</Text>
      {body ? <Text style={[styles.body, row && styles.left]}>{body}</Text> : null}
    </>
  );
  return (
    <View style={[styles.box, compact && styles.compact, row && styles.card]}>
      {loading ? <ActivityIndicator color={colors.blue} /> : null}
      {row ? (
        <View style={styles.side}>
          {kind ? <EmptyIllustration kind={kind} width={112} /> : null}
          <View style={styles.beside}>{text}</View>
        </View>
      ) : (
        <>
          {kind ? <EmptyIllustration kind={kind} width={compact ? 120 : 216} /> : null}
          {text}
        </>
      )}
      {actions.length > 0 ? (
        <View style={[styles.actions, row && styles.wide]}>
          {actions.map((a) => (
            <Button key={a.label} label={a.label} onPress={a.onPress} kind={a.primary ? 'primary' : 'secondary'} style={[styles.btn, row && styles.grow]} />
          ))}
        </View>
      ) : null}
      {note ? <Text style={styles.note} accessibilityLiveRegion="polite">{note}</Text> : null}
    </View>
  );
};

const styles = StyleSheet.create({
  // Alone on a screen it sits in the middle of it.
  box: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: 10, padding: 24 },
  compact: { flexGrow: 0, padding: 12 },
  card: { flexGrow: 0, padding: 16, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: radii.lg },
  side: { flexDirection: 'row', alignItems: 'center', gap: 16, alignSelf: 'stretch' },
  beside: { flex: 1, gap: 4 },
  left: { textAlign: 'left' },
  wide: { alignSelf: 'stretch' },
  grow: { flexGrow: 1 },
  title: { color: colors.text, fontSize: 18, fontWeight: '600', textAlign: 'center' },
  body: { color: colors.text2, fontSize: 15, lineHeight: 22, textAlign: 'center', maxWidth: 340 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 10, marginTop: 8 },
  btn: { minHeight: MIN_TOUCH },
  note: { color: colors.text2, fontSize: 13, textAlign: 'center' },
});
