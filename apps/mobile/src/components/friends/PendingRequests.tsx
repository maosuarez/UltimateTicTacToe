import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text } from 'react-native';
import { colors } from '@ultimate-tricki/ui';
import type { FriendRequest } from '../../types/friends.types';
import { RequestRow, SentRow } from './FriendRows';

interface Props {
  received: FriendRequest[];
  sent: FriendRequest[];
  onAccept: (friendshipId: string) => void;
  onDecline: (friendshipId: string) => void;
  onCancel: (friendshipId: string) => void;
}

/** Friend requests nobody has answered yet, in both directions. */
export const PendingRequests: FC<Props> = ({ received, sent, onAccept, onDecline, onCancel }) => {
  const { t } = useTranslation();
  return (
    <>
      {received.length > 0 && <Text style={styles.section} accessibilityRole="header">{t('friends.requests')}</Text>}
      {received.map((r) => <RequestRow key={r.friendship.id} request={r} onAccept={() => onAccept(r.friendship.id)} onDecline={() => onDecline(r.friendship.id)} />)}
      {sent.length > 0 && <Text style={styles.section} accessibilityRole="header">{t('friends.sent')}</Text>}
      {sent.map((r) => <SentRow key={r.friendship.id} request={r} onCancel={() => onCancel(r.friendship.id)} />)}
    </>
  );
};

const styles = StyleSheet.create({
  section: { color: colors.text2, fontSize: 13, fontWeight: '600', marginTop: 4 },
});
