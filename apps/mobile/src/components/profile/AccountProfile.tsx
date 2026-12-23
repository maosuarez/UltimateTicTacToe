import { useMemo, useState, type FC } from 'react';
import { useTranslation } from 'react-i18next';
import { supabaseService, type AuthSession } from '../../services/supabase.service';
import { useAsyncData } from '../../hooks/useAsyncData';
import { ratingHistory } from '../../utils/ratingHistory';
import { LoadFailed } from '../ui/LoadFailed';
import { AchievementCarousel } from './AchievementCarousel';
import { EditProfileSheet } from './EditProfileSheet';
import { ProfileHeader } from './ProfileHeader';
import { RatingCard } from './RatingCard';

interface Props {
  session: AuthSession;
  onOpenAchievements: () => void;
}

/** The signed-in player: who they are, their rating and their achievements. */
export const AccountProfile: FC<Props> = ({ session, onOpenAchievements }) => {
  const { t } = useTranslation();
  const uid = session.userId;
  const entry = useAsyncData(() => supabaseService.stats.getRankingEntry(uid), true, [uid]);
  const matches = useAsyncData(() => supabaseService.matches.getUserMatches(uid, { mode: 'online' }), true, [uid]);
  const achievements = useAsyncData(() => supabaseService.achievements.getAll(uid), true, [uid]);
  const [editing, setEditing] = useState(false);

  const profile = entry.data?.profile;
  const rating = profile?.rating ?? null;
  const history = useMemo(() => (matches.data && rating !== null ? ratingHistory(matches.data, uid, rating) : undefined), [matches.data, rating, uid]);
  const parts = [entry, matches, achievements];
  const failed = parts.find((p) => p.error !== null)?.error;

  return (
    <>
      {/* A signed-in player is never shown as a guest: without the profile the account's email stands in. */}
      <ProfileHeader name={profile?.username ?? session.email} meta={session.email} userId={uid} avatarUrl={profile?.avatarUrl} loading={!profile && entry.loading} onEdit={profile ? () => setEditing(true) : undefined} />
      {failed ? <LoadFailed compact message={t(failed)} onRetry={() => parts.forEach((p) => { if (p.error) p.retry(); })} retrying={parts.some((p) => p.loading)} /> : null}
      <RatingCard rating={rating} rank={entry.data?.rank ?? null} history={history} loading={entry.loading || matches.loading} />
      {achievements.data && achievements.data.length > 0 ? <AchievementCarousel items={achievements.data} stats={entry.data?.stats ?? null} rating={rating} onOpenAll={onOpenAchievements} /> : null}
      {profile ? <EditProfileSheet visible={editing} userId={uid} username={profile.username} avatarUrl={profile.avatarUrl} onClose={() => setEditing(false)} onSaved={entry.reload} /> : null}
    </>
  );
};
