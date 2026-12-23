import { useState, type FC } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { colors, fillTone } from '@ultimate-tricki/ui';
import { AVATAR_PRESETS, accountAvatarUrl, parsePresetAvatarId } from '@ultimate-tricki/ui/avatars';

interface AvatarProps {
  name: string;
  size?: number;
  /** Account the picture belongs to; without a saved avatar it gets its own figure. */
  userId?: string | null;
  /** The saved avatar of the account. */
  avatarUrl?: string | null;
}

// Initials are white, so each tone is darkened until it reaches AA behind them.
const TONES = [colors.blue, colors.red, colors.violet, colors.green].map(fillTone);

/** The avatar of an account, or the initial of a name without one, always in the same color. */
export const Avatar: FC<AvatarProps> = ({ name, size = 40, userId = null, avatarUrl = null }) => {
  const [failed, setFailed] = useState<string | null>(null);
  const picture = accountAvatarUrl(failed === avatarUrl ? null : avatarUrl, userId);
  const preset = parsePresetAvatarId(picture);
  const hash = [...name].reduce((a, c) => a + c.charCodeAt(0), 0);
  const box = { width: size, height: size, borderRadius: size * 0.29 };
  if (preset !== null) return <View style={[styles.box, box]}><SvgXml xml={AVATAR_PRESETS[preset]} width={size} height={size} /></View>;
  if (picture !== null) return <View style={[styles.box, box]}><Image source={{ uri: picture }} style={{ width: size, height: size }} onError={() => setFailed(picture)} accessible={false} /></View>;
  return (
    <View style={[styles.box, box, { backgroundColor: TONES[hash % TONES.length] }]}>
      <Text style={{ color: '#fff', fontWeight: '700', fontSize: size * 0.4 }}>{(name.trim()[0] ?? '?').toUpperCase()}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  box: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
});
