import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';
import { colors } from '@ultimate-tricki/ui';
import { Avatar } from '../ui/Avatar';
import { Button } from '../ui/Button';
import { Skeleton } from '../ui/Skeleton';

interface Props {
  name: string;
  meta: string;
  userId?: string;
  avatarUrl?: string | null;
  /** The name is not known yet: its place is kept so nothing jumps when it arrives. */
  loading?: boolean;
  /** Without it there is nothing to change: a guest, or an account still loading. */
  onEdit?: () => void;
}

/** Who is playing. */
export const ProfileHeader: FC<Props> = ({ name, meta, userId, avatarUrl, loading = false, onEdit }) => {
  const { t } = useTranslation();
  return (
    <View style={styles.row} accessibilityState={{ busy: loading }}>
      {loading ? <Skeleton width={60} height={60} radius={17} /> : <Avatar name={name} userId={userId} avatarUrl={avatarUrl} size={60} />}
      <View style={styles.who}>
        {loading ? <Skeleton width={130} height={22} /> : <Text style={styles.name} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>{name}</Text>}
        <Text style={styles.meta} numberOfLines={1}>{meta}</Text>
      </View>
      {onEdit ? <Button kind="secondary" icon="edit" label={t('profile.edit')} accessibilityLabel={t('profile.editTitle')} onPress={onEdit} /> : null}
    </View>
  );
};

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 13 },
  who: { flex: 1, gap: 3 },
  name: { color: colors.text, fontSize: 21, fontWeight: '700' },
  meta: { color: colors.text2, fontSize: 14 },
});
