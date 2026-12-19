import type { FC } from 'react';
import { View, Text, Pressable } from 'react-native';
import { colors } from '@ultimate-tricki/ui';
import { onlineStyles as s } from './styles';

interface Props {
  failed: boolean;
  onRetry: () => void;
  onBack: () => void;
}

/** Shown instead of the online menu until the username is known: creating or joining needs it. */
export const ProfileGate: FC<Props> = ({ failed, onRetry, onBack }) => (
  <View style={s.page}>
    <Text style={s.h1}>Online Multiplayer</Text>
    <View style={s.card}>
      <Text style={[s.body, failed && { color: colors.redHi }]} accessibilityRole={failed ? 'alert' : undefined}>
        {failed ? 'Could not load your username. Online games need it.' : 'Loading your username…'}
      </Text>
      {failed && (
        <Pressable style={s.btn} onPress={onRetry} accessibilityRole="button">
          <Text style={s.btnText}>Retry</Text>
        </Pressable>
      )}
    </View>
    <Pressable style={s.link} onPress={onBack} accessibilityRole="button">
      <Text style={s.linkText}>&larr; Home</Text>
    </Pressable>
  </View>
);
