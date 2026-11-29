import type { FC } from 'react';
import { View, Text } from 'react-native';
import { colors } from '@ultimate-tricki/ui';

interface AvatarProps {
  name: string;
  size?: number;
  tone?: 'blue' | 'red' | 'violet' | 'green';
}

const TONES = { blue: colors.blue, red: colors.red, violet: colors.violet, green: colors.green } as const;

/** Initials avatar; tone derives from the name so a player keeps one color. */
export const Avatar: FC<AvatarProps> = ({ name, size = 40, tone }) => {
  const keys = Object.keys(TONES) as Array<keyof typeof TONES>;
  const hash = [...name].reduce((a, c) => a + c.charCodeAt(0), 0);
  const bg = TONES[tone ?? keys[hash % keys.length]];
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: '#fff', fontWeight: '700', fontSize: size * 0.4 }}>{(name.trim()[0] ?? '?').toUpperCase()}</Text>
    </View>
  );
};
