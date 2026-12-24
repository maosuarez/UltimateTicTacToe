import type { ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { useUserStore } from '@/stores/userStore';
import { AccountAvatar, Avatar, Icon } from '../ui';
import { AI_AGENTS } from '@/config/aiAgents';
import type { CreateGame } from '@/hooks/useCreateGame';
import { usePlayerName } from '@/hooks/usePlayerName';
import { SECOND_PLAYER_NAME } from '@/utils/playerName';

const MODE_ICON = { local: 'users', ai: 'cpu', online: 'globe', private: 'lock' } as const;

/** Who plays whom, and on what terms. */
export function CreateDuel({ form, playerName }: { form: CreateGame; playerName: string }): ReactElement {
  const { t } = useTranslation();
  const displayName = usePlayerName();
  const userId = useUserStore((s) => s.session?.userId ?? null);
  const rating = useUserStore((s) => (s.isGuest ? null : s.profile?.rating ?? null));
  const { mode, level, rated } = form;
  const bot = AI_AGENTS[level];
  const rival = mode === 'ai' ? bot.name : mode === 'local' ? displayName(SECOND_PLAYER_NAME) : t(mode === 'online' ? 'create.anyRival' : 'create.yourGuest');
  const terms = mode === 'ai' ? t(`create.diff.${level}`)
    : t(mode === 'online' ? 'create.modeLabels.onlineRated' : mode === 'private' ? (rated ? 'create.modeLabels.privateRated' : 'create.modeLabels.privateCasual') : 'create.modeLabels.local');

  return (
    <div className={`card create-duel ${mode}`}>
      <div className="create-side">
        <AccountAvatar name={playerName} userId={userId} size={64} />
        <div><b title={playerName}>{playerName}</b>{rating !== null && <span className="t-cap">{t('friends.elo', { rating })}</span>}</div>
      </div>
      <span className="create-vs">{t('create.versus')}</span>
      <div className="create-side rival">
        {mode === 'ai' ? <Avatar name={bot.name} botTier={level} size={64} /> : <span className={`mode-icon large ${mode}`}><Icon name={MODE_ICON[mode]} size={28} /></span>}
        <div><b title={rival}>{rival}</b><span className="t-cap">{terms}</span></div>
      </div>
    </div>
  );
}
