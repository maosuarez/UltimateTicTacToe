import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { View, Text, Pressable, ScrollView, StyleSheet } from 'react-native';
import { colors, radii } from '@ultimate-tricki/ui';
import { supabaseService } from '../services/supabase.service';
import { useUserStore } from '../stores/userStore';
import { useAsyncData } from '../hooks/useAsyncData';
import { Avatar } from '../components/ui/Avatar';
import { StatTile } from '../components/ui/StatTile';
import { ScreenHeader } from '../components/ui/ScreenHeader';
import { LoadFailed } from '../components/ui/LoadFailed';
import { touchBox } from '../theme/touch';
import { Icon, type IconName } from '../components/ui/Icon';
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
      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 16, gap: 14 }}>
        <View style={styles.hero}>
          <Avatar name={name} size={72} />
          <Text style={styles.name}>{name}</Text>
          <Text style={styles.meta}>{session ? session.email : t('profile.playingAsGuest')}</Text>
          {profile.data ? <Text style={styles.rating}>{t('profile.rating', { rating: profile.data.rating })}</Text> : null}
        </View>

        {failed ? <LoadFailed compact message={t(failed)} onRetry={retryFailed} retrying={profile.loading || stats.loading} /> : null}

        <View style={styles.tiles}>
          <StatTile label={t('profile.played')} value={stat(s?.totalMatches)} />
          <StatTile label={t('profile.wins')} value={stat(s?.wins)} accent={colors.green} />
          <StatTile label={t('profile.losses')} value={stat(s?.losses)} accent={colors.redHi} />
          <StatTile label={t('profile.streak')} value={stat(s?.bestWinStreak)} accent={colors.amber} />
        </View>

        {LINKS.map((l) => (
          <Pressable key={l.screen} style={styles.link} onPress={() => onNavigate(l.screen)} accessibilityRole="button" accessibilityLabel={t(l.labelKey)}>
            <Icon name={l.icon} color={colors.blueHi} />
            <Text style={styles.linkText}>{t(l.labelKey)}</Text>
            <Icon name="chev-r" color={colors.text3} />
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.bg },
  hero: { alignItems: 'center', gap: 6, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: radii.lg, padding: 20 },
  name: { color: colors.text, fontSize: 22, fontWeight: '700', marginTop: 6 },
  meta: { color: colors.text2, fontSize: 13 },
  rating: { color: colors.blueHi, fontWeight: '700' },
  tiles: { flexDirection: 'row', gap: 8 },
  link: { ...touchBox, flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: radii.md, padding: 16 },
  linkText: { color: colors.text, flex: 1, fontSize: 15, fontWeight: '500' },
});
