'use client';

import { useEffect, useState, type ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { useUserStore } from '@/stores/userStore';
import { AccountAvatar, Icon } from '@/components/ui';
import type { CreateGame } from '@/hooks/useCreateGame';

const MODE_ICON = { local: 'users', online: 'globe', private: 'lock' } as const;

/** Who plays whom, and on what terms. */
export function CreateDuel({ form, playerName }: { form: CreateGame; playerName: string }): ReactElement {
  const { t } = useTranslation();
  const userId = useUserStore((s) => s.session?.userId ?? null);
  const loadRating = useUserStore((s) => s.loadRating);
  const [rating, setRating] = useState<number | null>(null);
  const { mode, rated } = form;
  const rival = mode === 'local' ? t('game.player2') : t(mode === 'online' ? 'create.anyRival' : 'create.yourGuest');
  const terms = t(mode === 'online' ? 'create.modeLabels.onlineRated' : mode === 'private' ? (rated ? 'create.modeLabels.privateRated' : 'create.modeLabels.privateCasual') : 'create.modeLabels.local');

  useEffect(() => {
    let cancelled = false;
    setRating(null);
    void loadRating().then((value) => { if (!cancelled) setRating(value); });
    return () => { cancelled = true; };
  }, [userId, loadRating]);

  return (
    <div className={`card create-duel ${mode}`}>
      <div className="create-side">
        <AccountAvatar name={playerName} userId={userId} size={64} />
        <div><b title={playerName}>{playerName}</b>{rating !== null && <span className="t-cap">{t('friends.elo', { rating })}</span>}</div>
      </div>
      <span className="create-vs">{t('create.versus')}</span>
      <div className="create-side rival">
        <span className={`mode-icon large ${mode}`}><Icon name={MODE_ICON[mode]} size={28} /></span>
        <div><b title={rival}>{rival}</b><span className="t-cap">{terms}</span></div>
      </div>
    </div>
  );
}
