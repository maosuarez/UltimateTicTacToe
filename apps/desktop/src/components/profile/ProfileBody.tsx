import type { ReactNode } from 'react';
import { useUserStore } from '@/stores/userStore';
import type { UserProfile, UserStats } from '@/types/user.types';
import { BackButton } from '@/components/ui';
import { useProfileInsights } from '@/hooks/useProfileInsights';
import type { ErrorKey } from '@/utils/errorMessage';
import { HeadToHeadCard } from './HeadToHeadCard';
import { PlaystyleCard } from './PlaystyleCard';
import { ProfileHeader } from './ProfileHeader';
import { ProfileStats } from './ProfileStats';
import { RatingCard } from './RatingCard';

interface ProfileBodyProps {
  profile: UserProfile;
  stats: UserStats | null;
  statsError: ErrorKey | null;
  onRetryStats: () => void;
  onBack: () => void;
  backLabel: string;
  blueColor: string;
  redColor: string;
  /** Buttons of the header: edit for oneself, friendship and challenge for the others. */
  actions: ReactNode;
  /** Only on one's own profile. */
  onEditAvatar?: () => void;
}

export function ProfileBody({ profile, stats, statsError, onRetryStats, onBack, backLabel, blueColor, redColor, actions, onEditAvatar }: ProfileBodyProps): React.ReactElement {
  const { rank, history, style, loading, error, retry } = useProfileInsights(profile);
  const myId = useUserStore((s) => (s.isGuest ? null : s.session?.userId ?? null));
  return (
    <div className="fade-in page">
      <div className="page-body">
        <BackButton onBack={onBack} label={backLabel} />
        <ProfileHeader profile={profile} actions={actions} onEditAvatar={onEditAvatar} />
        <div className="profile-grid">
          <div className="profile-column">
            <ProfileStats profile={profile} stats={stats} statsError={statsError} onRetryStats={onRetryStats} blueColor={blueColor} />
            <RatingCard rating={profile.rating} rank={rank} history={history} loading={loading} error={error} onRetry={retry} />
          </div>
          <div className="profile-column">
            {myId !== null && myId !== profile.id && <HeadToHeadCard myId={myId} rivalId={profile.id} rivalName={profile.username} />}
            <PlaystyleCard style={style} moveTimeMs={stats?.averageMoveTimeMs ?? null} loading={loading} error={error} onRetry={retry} blueColor={blueColor} redColor={redColor} />
          </div>
        </div>
      </div>
    </div>
  );
}
