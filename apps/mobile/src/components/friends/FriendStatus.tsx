import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';
import { colors } from '@ultimate-tricki/ui';
import type { FriendOnlineStatus } from '../../types/friends.types';

const TONE = { online: colors.green, away: colors.amber, offline: colors.text2 } as const;

/** Online, away or offline, with a dot while they are connected. */
export const FriendStatus: FC<{ status: FriendOnlineStatus | null }> = ({ status }) => {
  const { t } = useTranslation();
  const shown = status ?? 'offline';
  return (
    <View style={styles.line}>
      {shown === 'offline' ? null : <View style={[styles.dot, { backgroundColor: TONE[shown] }]} />}
      <Text style={[styles.text, { color: TONE[shown] }]}>{t(`friends.status.${shown}`)}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  line: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  text: { fontSize: 14 },
});
