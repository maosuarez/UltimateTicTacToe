import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from '@ultimate-tricki/ui';
import { GUTTER } from '../../theme/layout';
import { touchBox } from '../../theme/touch';
import { Avatar } from '../ui/Avatar';
import { Icon } from '../ui/Icon';

interface Props {
  onAccount: () => void;
  accountHint?: string;
  /** The player's picture; without it the button shows a generic person. */
  avatarUrl?: string | null;
  userId?: string;
}

/** The app's icon and name, as on web and desktop, and the way to the account. */
export const BrandHeader: FC<Props> = ({ onAccount, accountHint, avatarUrl = null, userId }) => {
  const { t } = useTranslation();
  return (
    <View style={styles.header}>
      <Image source={require('../../../assets/brand.png')} style={styles.logo} accessible={false} />
      <View style={styles.name} accessible accessibilityRole="header" accessibilityLabel="Ultimate Tic Tac Toe">
        <Text style={styles.title} maxFontSizeMultiplier={1.4}>Ultimate</Text>
        <Text style={styles.sub} maxFontSizeMultiplier={1.4}>Tic Tac Toe</Text>
      </View>
      <Pressable
        style={({ pressed }) => [styles.account, pressed && { backgroundColor: colors.cardHi }]}
        onPress={onAccount}
        accessibilityRole="button"
        accessibilityLabel={t('home.account.title')}
        accessibilityHint={accountHint}
      >
        {avatarUrl !== null ? <Avatar name="" userId={userId} avatarUrl={avatarUrl} size={46} /> : <Icon name="user" size={20} />}
      </Pressable>
    </View>
  );
};

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: GUTTER, paddingTop: 12, paddingBottom: 8 },
  logo: { width: 44, height: 44, borderRadius: 11 },
  name: { flex: 1 },
  title: { color: colors.text, fontSize: 26, lineHeight: 29, fontWeight: '800', letterSpacing: -0.6 },
  sub: { color: colors.text2, fontSize: 14, lineHeight: 18, fontWeight: '500' },
  account: { ...touchBox, alignItems: 'center', overflow: 'hidden', borderRadius: 24, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.borderHi },
});
