// Everything about the player in one place: who they are, how they are doing and how they like the app.
import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';
import { colors } from '@ultimate-tricki/ui';
import { AccountProfile } from '../components/profile/AccountProfile';
import { AccountSettings } from '../components/profile/AccountSettings';
import { AppSettings } from '../components/profile/AppSettings';
import { GuestSession, GuestSignIn } from '../components/profile/GuestProfile';
import { MatchSettings } from '../components/profile/MatchSettings';
import { FormScreen } from '../components/ui/FormScreen';
import { PrivacyLink } from '../components/ui/PrivacyLink';
import { ScreenHeader } from '../components/ui/ScreenHeader';
import { useUserStore } from '../stores/userStore';
import { GUTTER } from '../theme/layout';
import type { Screen } from '../types/navigation.types';
import { APP_VERSION } from '../utils/appVersion';

interface Props { onNavigate: (screen: Screen) => void }

export const ProfileScreen: FC<Props> = ({ onNavigate }) => {
  const { t } = useTranslation();
  const { session, isGuest, guestName } = useUserStore();
  const account = session && !session.isAnonymous && !isGuest ? session : null;
  return (
    <FormScreen header={<ScreenHeader title={t('profile.title')} />} contentStyle={styles.content}>
      {account ? <AccountProfile key={account.userId} session={account} onOpenAchievements={() => onNavigate('achievements')} /> : <GuestSignIn name={guestName || t('profile.guest')} />}
      <MatchSettings />
      <AppSettings />
      {account ? <AccountSettings userId={account.userId} /> : <GuestSession />}
      <View>
        <PrivacyLink />
        <Text style={styles.version}>{t('settings.version', { version: APP_VERSION })}</Text>
      </View>
    </FormScreen>
  );
};

const styles = StyleSheet.create({
  content: { paddingHorizontal: GUTTER, paddingBottom: 20, gap: 18 },
  version: { color: colors.text2, fontSize: 13, textAlign: 'center' },
});
