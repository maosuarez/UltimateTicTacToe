import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { colors, radii } from '@ultimate-tricki/ui';
import { supabaseService, type AuthSession } from '../../services/supabase.service';
import { useAsyncData } from '../../hooks/useAsyncData';
import { useSignOutConfirm } from '../../hooks/useSignOutConfirm';
import { touchBox } from '../../theme/touch';
import type { Screen } from '../../types/navigation.types';
import { LoadFailed } from '../ui/LoadFailed';
import { Reveal } from '../ui/Reveal';
import { PlayerHero } from './PlayerHero';
import { RecentMatches } from './RecentMatches';

interface Props {
  session: AuthSession;
  onNavigate: (screen: Screen) => void;
}

/** The account of a signed-in player, coming in from top to bottom. */
export const SignedInAccount: FC<Props> = ({ session, onNavigate }) => {
  const { t } = useTranslation();
  const signOut = useSignOutConfirm();
  const profile = useAsyncData(() => supabaseService.profile.getProfile(session.userId), true, [session.userId]);
  const name = profile.data?.displayName || profile.data?.username || session.email;
  return (
    <View style={styles.page}>
      <Reveal>
        <PlayerHero name={name} meta={session.email} rating={profile.data?.rating} loading={profile.loading && !profile.data} />
      </Reveal>
      {profile.error ? <LoadFailed compact message={t(profile.error)} onRetry={profile.retry} retrying={profile.loading} /> : null}
      <Reveal order={1}><RecentMatches onNavigate={onNavigate} /></Reveal>
      <Reveal order={2}>
        <Pressable style={({ pressed }) => [styles.signOut, pressed && styles.pressed]} onPress={signOut.ask} accessibilityRole="button">
          <Text style={styles.signOutText}>{t('settings.signOut')}</Text>
        </Pressable>
      </Reveal>
      {signOut.dialog}
    </View>
  );
};

const styles = StyleSheet.create({
  page: { gap: 14 },
  signOut: { ...touchBox, alignItems: 'center', backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: radii.md, padding: 14 },
  pressed: { backgroundColor: colors.cardHi },
  signOutText: { color: colors.redHi, fontSize: 15, fontWeight: '500' },
});
