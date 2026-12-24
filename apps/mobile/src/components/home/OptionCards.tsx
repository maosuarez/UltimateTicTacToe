import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { colors, radii } from '@ultimate-tricki/ui';
import { touchBox } from '../../theme/touch';
import { Icon } from '../ui/Icon';

interface CardFace {
  /** Icon or number the option is recognised by. */
  lead: ReactNode;
  title: string;
  /** Read out always, drawn only in rows. */
  body: string;
  tag?: { text: string; color: string };
}

export interface CardOption<T extends string> extends CardFace {
  value: T;
}

interface Props<T extends string> {
  options: ReadonlyArray<CardOption<T>>;
  value: T;
  onChange: (value: T) => void;
  /** Spoken name of the group. */
  label: string;
  /** One full-width row each, with its description, where the screen is tall enough. */
  rows: boolean;
  /** Last card, which opens another screen instead of being chosen. */
  link?: CardFace & { onPress: () => void };
}

/** One choice out of a few: rows with a description on tall screens, cards side by side on short ones. */
export function OptionCards<T extends string>({ options, value, onChange, label, rows, link }: Props<T>) {
  // Equal rows, unless the text is large enough to need more height in some of them.
  const even = useWindowDimensions().fontScale <= 1.1;
  const card = (pressed: boolean) => [styles.option, rows ? styles.row : styles.card, rows && even && styles.even, pressed && styles.pressed];
  const spoken = (o: CardFace): string => [o.title, o.tag?.text, o.body].filter(Boolean).join('. ');
  const face = (o: CardFace) => (
    <>
      <View style={rows && styles.lead}>{o.lead}</View>
      <View style={rows && styles.text}>
        <Text style={[styles.title, rows && styles.rowTitle]} numberOfLines={1} maxFontSizeMultiplier={rows ? undefined : 1.3}>{o.title}</Text>
        {rows ? <Text style={styles.body}>{o.body}</Text> : null}
      </View>
      {o.tag ? <Text style={[styles.tag, { color: o.tag.color }]} numberOfLines={1} maxFontSizeMultiplier={1.3}>{o.tag.text}</Text> : null}
    </>
  );
  return (
    <View style={[styles.group, !rows && styles.side]} accessibilityRole="radiogroup" accessibilityLabel={label}>
      {options.map((o) => (
        <Pressable
          key={o.value}
          style={({ pressed }) => [card(pressed), o.value === value && styles.chosen]}
          onPress={() => onChange(o.value)}
          accessibilityRole="radio"
          accessibilityState={{ checked: o.value === value }}
          accessibilityLabel={spoken(o)}
        >
          {face(o)}
        </Pressable>
      ))}
      {link ? (
        <Pressable style={({ pressed }) => card(pressed)} onPress={link.onPress} accessibilityRole="button" accessibilityLabel={spoken(link)}>
          {face(link)}
          <Icon name="chev-r" size={rows ? 20 : 16} color={colors.text2} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  group: { flexGrow: 1, gap: 10 },
  side: { flexDirection: 'row' },
  option: { ...touchBox, flexGrow: 1, alignItems: 'center', backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: radii.lg },
  row: { flexDirection: 'row', justifyContent: 'flex-start', gap: 14, minHeight: 72, paddingVertical: 8, paddingHorizontal: 16 },
  even: { flexBasis: 0, minHeight: 74 },
  card: { flexBasis: 0, gap: 4, paddingVertical: 10, paddingHorizontal: 4 },
  pressed: { backgroundColor: colors.cardHi },
  chosen: { backgroundColor: colors.blueDim, borderColor: colors.blue },
  lead: { width: 44, alignItems: 'center' },
  text: { flex: 1 },
  title: { color: colors.text, fontSize: 14, fontWeight: '600' },
  rowTitle: { fontSize: 16 },
  body: { color: colors.text2, fontSize: 13, lineHeight: 17, marginTop: 1 },
  tag: { fontSize: 12, fontWeight: '700' },
});
