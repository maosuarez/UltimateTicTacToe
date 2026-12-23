import { useState, type FC } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import type { Player } from '@ultimate-tricki/types';
import { colors } from '@ultimate-tricki/ui';
import { AVATAR_PRESETS, BOT_AVATAR_IDS, parsePresetAvatarId } from '@ultimate-tricki/ui/avatars';
import type { BotLevel } from '../../services/ai/bots';
import { usePlayerTones } from '../../theme/playerTones';

const BOT_TIER = { easy: 'easy', medium: 'med', hard: 'hard' } as const;

interface Props {
  name: string;
  side: Player;
  size: number;
  /** Already resolved with `accountAvatarUrl`. */
  avatarUrl?: string | null;
  bot?: BotLevel | null;
}

/** The player's picture, the bot's face, or the first letter of the name in the color of the mark. */
export const PlayerAvatar: FC<Props> = ({ name, side, size, avatarUrl = null, bot = null }) => {
  const [failed, setFailed] = useState<string | null>(null);
  const color = usePlayerTones()[side].text;
  const preset = parsePresetAvatarId(avatarUrl);
  const box = { width: size, height: size, borderRadius: size * 0.29 };
  if (bot !== null) {
    return <View style={[styles.box, box]}><SvgXml xml={AVATAR_PRESETS[BOT_AVATAR_IDS[BOT_TIER[bot]]]} width={size * 0.62} height={size * 0.62} color={color} /></View>;
  }
  if (preset !== null) return <View style={[styles.box, box]}><SvgXml xml={AVATAR_PRESETS[preset]} width={size} height={size} color={color} /></View>;
  if (avatarUrl !== null && failed !== avatarUrl) {
    return <View style={[styles.box, box]}><Image source={{ uri: avatarUrl }} style={{ width: size, height: size }} onError={() => setFailed(avatarUrl)} accessible={false} /></View>;
  }
  return <View style={[styles.box, box]}><Text style={{ color, fontSize: size * 0.46, fontWeight: '700' }} maxFontSizeMultiplier={1}>{(name.trim()[0] ?? '?').toUpperCase()}</Text></View>;
};

const styles = StyleSheet.create({
  box: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden', backgroundColor: colors.card },
});
