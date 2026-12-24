'use client';

import { useParams, useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { OwnProfile } from '@/components/profile/OwnProfile';
import { PublicProfile } from '@/components/profile/PublicProfile';
import { useAuthSession } from '@/hooks/useAuthSession';

export default function PublicProfilePage(): React.ReactElement {
  const { t } = useTranslation();
  const router = useRouter();
  const { userId } = useParams<{ userId: string }>();
  const { session } = useAuthSession();
  // Back to the ranking or the friends it was opened from; a shared link has nothing behind it.
  const back = { onBack: () => (window.history.length > 1 ? router.back() : router.push('/')), backLabel: t('common.back') };
  return userId === session?.userId ? <OwnProfile {...back} /> : <PublicProfile key={userId} userId={userId} {...back} />;
}
