import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text } from 'react-native';
import { colors } from '@ultimate-tricki/ui';
import type { FriendEntry, FriendOnlineStatus } from '../../types/friends.types';
import { FriendRow } from './FriendRows';

interface Props {
  friends: FriendEntry[];
  presence: Record<string, FriendOnlineStatus>;
  onOpen: (friend: FriendEntry) => void;
}

/** Friends that can be challenged now, then the rest. */
export const FriendList: FC<Props> = ({ friends, presence, onOpen }) => {
  const { t } = useTranslation();
  const online = friends.filter((f) => presence[f.profile.id] === 'online');
  const groups = [
    { key: 'online', friends: online },
    { key: 'offline', friends: friends.filter((f) => !online.includes(f)) },
  ] as const;
  return groups.map((g) => (g.friends.length === 0 ? null : [
    <Text key={g.key} style={styles.section} accessibilityRole="header">{t(`friends.sections.${g.key}`)}</Text>,
    ...g.friends.map((f) => <FriendRow key={f.friendship.id} friend={f} status={presence[f.profile.id] ?? null} onOpen={() => onOpen(f)} />),
  ]));
};

const styles = StyleSheet.create({
  section: { color: colors.text2, fontSize: 13, fontWeight: '600', marginTop: 4 },
});
