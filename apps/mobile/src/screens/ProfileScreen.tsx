import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { View, ScrollView, StyleSheet } from 'react-native';
import { colors } from '@ultimate-tricki/ui';
import { supabaseService } from '../services/supabase.service';
import { useUserStore } from '../stores/userStore';
import { useAsyncData } from '../hooks/useAsyncData';
import { PlayerHero } from '../components/account/PlayerHero';
import { StatTile } from '../components/ui/StatTile';
import { ScreenHeader } from '../components/ui/ScreenHeader';
import { LoadFailed } from '../components/ui/LoadFailed';
import { ListGroup, ListRow } from '../components/ui/ListGroup';
import { GUTTER } from '../theme/layout';
import type { IconName } from '../components/ui/Icon';
import type { Screen } from '../types/navigation.types';

interface ProfileScreenProps { onNavigate: (screen: Screen) => void }

const LINKS: Array<{ screen: Screen; labelKey: string; icon: IconName }> = [
  { screen: 'achievements', labelKey: 'profile.achievements', icon: 'star' },
  { screen: 'account', labelKey: 'profile.accountLink', icon: 'shield' },
  { screen: 'settings', labelKey: 'profile.settings', icon: 'settings' },
];

export const ProfileScreen: FC<ProfileScreenProps> = ({ onNavigate }) => {
  const { t } = useTranslation();
  const { session, guestName } = useUserStore();
  const uid = session?.userId ?? '';
  const profile = useAsyncData(() => supabaseService.profile.getProfile(uid), !!session, [uid]);
  const stats = useAsyncData(() => supabaseService.stats.getUserStats(uid), !!session, [uid]);
  // A signed-in player is never shown as a guest: until the profile arrives the account's email stands in.
  const name = profile.data?.displayName || profile.data?.username || (session ? session.email : guestName || t('profile.guest'));
  const s = stats.data;
  // Stats of an account that did not load show a dash, not zeros; a guest has none, so zeros are true.
  const stat = (v: number | undefined): string | number => (session && v === undefined ? '—' : v ?? 0);
  const failed = profile.error ?? stats.error;
  const retryFailed = (): void => { if (profile.error) profile.retry(); if (stats.error) stats.retry(); };

  return (
    <View style={styles.page}>
      <ScreenHeader title={t('profile.title')} />
      <ScrollView contentContainerStyle={styles.content} alwaysBounceVertical={false}>
        <PlayerHero name={name} meta={session ? session.email : t('profile.playingAsGuest')} rating={profile.data?.rating} loading={!!session && profile.loading && !profile.data} />

        {failed ? <LoadFailed compact message={t(failed)} onRetry={retryFailed} retrying={profile.loading || stats.loading} /> : null}

        <View style={styles.tiles}>
          <StatTile label={t('profile.played')} value={stat(s?.totalMatches)} />
          <StatTile label={t('profile.wins')} value={stat(s?.wins)} accent={colors.green} />
          <StatTile label={t('profile.losses')} value={stat(s?.losses)} accent={colors.redHi} />
          <StatTile label={t('profile.streak')} value={stat(s?.bestWinStreak)} accent={colors.amber} />
        </View>

        <ListGroup>
          {LINKS.map((l) => <ListRow key={l.screen} icon={l.icon} label={t(l.labelKey)} onPress={() => onNavigate(l.screen)} opens />)}
        </ListGroup>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.bg },
  tiles: { flexDirection: 'row', gap: 8 },
  content: { flexGrow: 1, paddingHorizontal: GUTTER, paddingBottom: 16, gap: 14 },
});
