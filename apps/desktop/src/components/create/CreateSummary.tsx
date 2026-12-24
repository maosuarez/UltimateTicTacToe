import type { ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { formatTimeControl } from '@ultimate-tricki/game-core';
import { AccountAvatar, Avatar, Icon } from '../ui';
import { AI_AGENTS } from '@/config/aiAgents';
import type { CreateGame } from '@/hooks/useCreateGame';
import type { OnlineIdentity } from '@/hooks/useOnlineIdentity';
import { useUserStore } from '@/stores/userStore';
import { SECOND_PLAYER_NAME } from '@/utils/playerName';
import { usePlayerName } from '@/hooks/usePlayerName';
import { ProfileNameNotice } from './ProfileNameNotice';

interface CreateSummaryProps {
  form: CreateGame;
  playerName: string;
  identity: OnlineIdentity;
  disabled: boolean;
  /** Looking for a rival is possible. */
  canSearch: boolean;
}

const MODE_ICON = { local: 'users', ai: 'cpu', online: 'globe', private: 'lock' } as const;

/** Who plays whom, on what terms, and the way to start. */
export function CreateSummary({ form, playerName, identity, disabled, canSearch }: CreateSummaryProps): ReactElement {
  const { t } = useTranslation();
  const displayName = usePlayerName();
  const userId = useUserStore((s) => s.session?.userId ?? null);
  const { mode, level, rated, timeControl, searching, start } = form;
  const online = mode === 'online' || mode === 'private';
  const bot = AI_AGENTS[level];
  const rival = mode === 'ai' ? bot.name : mode === 'local' ? displayName(SECOND_PLAYER_NAME) : t(mode === 'online' ? 'create.anyRival' : 'create.yourGuest');
  const modeLabel = t(mode === 'online' ? 'create.modeLabels.onlineRated' : mode === 'private' ? (rated ? 'create.modeLabels.privateRated' : 'create.modeLabels.privateCasual') : `create.modeLabels.${mode}`);
  const impact = mode === 'online' || (mode === 'private' && rated) ? t('create.yesRatingImpact') : mode === 'private' ? t('create.noRatingImpact') : t('common.no');
  const facts: Array<[string, string]> = [
    [t('create.summaryMode'), modeLabel],
    ...(mode === 'ai' ? [[t('create.summaryDifficulty'), t(`create.diff.${level}`)] as [string, string]] : []),
    [t('create.summaryTime'), timeControl.unlimited ? t('create.noLimit') : formatTimeControl(timeControl)],
    [t('create.summaryRatingImpact'), impact],
  ];
  const createLabel = mode === 'online' ? t('create.createPublicRoom') : mode === 'private' ? t('create.createPrivateRoom') : mode === 'ai' ? t('create.playAgainst', { name: bot.name }) : t('create.startLocalGame');
  const search = mode === 'online' && canSearch;

  return (
    <div className="card create-summary">
      <div className="create-duel">
        <div><AccountAvatar name={playerName} userId={userId} size={64} /><b title={playerName}>{playerName}</b></div>
        <span className="create-vs">{t('create.versus')}</span>
        <div>
          {mode === 'ai' ? <Avatar name={bot.name} botTier={level} size={64} /> : <span className={`mode-icon large ${mode}`}><Icon name={MODE_ICON[mode]} size={28} /></span>}
          <b title={rival}>{rival}</b>
        </div>
      </div>
      <dl className="create-facts">
        {facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
      </dl>
      {search && (
        <button type="button" className="btn primary lg" onClick={() => void start(true)} disabled={disabled}>
          <Icon name="search" size={15} />{t(searching ? 'create.searching' : 'create.findRival')}
        </button>
      )}
      <button type="button" className={`btn lg${search ? '' : ' primary'}`} onClick={() => void start()} disabled={disabled}>
        <Icon name={search ? 'plus' : 'play'} size={14} />{createLabel}
      </button>
      {search && <p className="t-cap">{t('create.findRivalHint')}</p>}
      {online && <ProfileNameNotice identity={identity} />}
    </div>
  );
}
