import type { FC } from 'react';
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
import type { Screen } from '../types/navigation.types';

interface ProfileScreenProps { onNavigate: (screen: Screen) => void }

const LINKS: Array<{ screen: Screen; label: string; glyph: string }> = [
  { screen: 'achievements', label: 'Achievements', glyph: '★' },
  { screen: 'account', label: 'Account & sign-in', glyph: '⚿' },
  { screen: 'settings', label: 'Settings', glyph: '⚙' },
];

export const ProfileScreen: FC<ProfileScreenProps> = ({ onNavigate }) => {
  const { session, guestName } = useUserStore();
  const uid = session?.userId ?? '';
  const profile = useAsyncData(() => supabaseService.profile.getProfile(uid), !!session, [uid]);
  const stats = useAsyncData(() => supabaseService.stats.getUserStats(uid), !!session, [uid]);
  // A signed-in player is never shown as a guest: until the profile arrives the account's email stands in.
  const name = profile.data?.displayName || profile.data?.username || (session ? session.email : guestName || 'Guest');
  const s = stats.data;
  // Stats of an account that did not load show a dash, not zeros; a guest has none, so zeros are true.
  const stat = (v: number | undefined): string | number => (session && v === undefined ? '—' : v ?? 0);
  const failed = profile.error ?? stats.error;
  const retryFailed = (): void => { if (profile.error) profile.retry(); if (stats.error) stats.retry(); };

  return (
    <View style={styles.page}>
      <ScreenHeader title="Profile" />
      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 16, gap: 14 }}>
        <View style={styles.hero}>
          <Avatar name={name} size={72} />
          <Text style={styles.name}>{name}</Text>
          <Text style={styles.meta}>{session ? session.email : 'Playing as guest'}</Text>
          {profile.data ? <Text style={styles.rating}>Rating {profile.data.rating}</Text> : null}
        </View>

        {failed ? <LoadFailed compact message={failed} onRetry={retryFailed} retrying={profile.loading || stats.loading} /> : null}

        <View style={styles.tiles}>
          <StatTile label="Played" value={stat(s?.totalMatches)} />
          <StatTile label="Wins" value={stat(s?.wins)} accent={colors.green} />
          <StatTile label="Losses" value={stat(s?.losses)} accent={colors.redHi} />
          <StatTile label="Streak" value={stat(s?.bestWinStreak)} accent={colors.amber} />
        </View>

        {LINKS.map((l) => (
          <Pressable key={l.screen} style={styles.link} onPress={() => onNavigate(l.screen)} accessibilityRole="button" accessibilityLabel={l.label}>
            <Text style={styles.glyph}>{l.glyph}</Text>
            <Text style={styles.linkText}>{l.label}</Text>
            <Text style={styles.chev}>›</Text>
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
  glyph: { color: colors.blueHi, fontSize: 18, width: 24, textAlign: 'center' },
  linkText: { color: colors.text, flex: 1, fontSize: 15, fontWeight: '500' },
  chev: { color: colors.text3, fontSize: 20 },
});
