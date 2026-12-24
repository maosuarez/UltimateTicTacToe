'use client';

import type { ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { formatTimeControl } from '@ultimate-tricki/game-core';
import { AccountAvatar, Icon } from '@/components/ui';
import type { CreateGame } from '@/hooks/useCreateGame';
import type { PlayerIdentity } from '@/hooks/usePlayerName';
import { useUserStore } from '@/stores/userStore';
import { ProfileNameNotice } from './ProfileNameNotice';

interface CreateSummaryProps {
  form: CreateGame;
  identity: PlayerIdentity;
  disabled: boolean;
}

const MODE_ICON = { local: 'users', online: 'globe', private: 'lock' } as const;

/** Who plays whom, on what terms, and the way to start. */
export function CreateSummary({ form, identity, disabled }: CreateSummaryProps): ReactElement {
  const { t } = useTranslation();
  const userId = useUserStore((s) => s.session?.userId ?? null);
  const playerName = identity.name;
  const { mode, rated, timeControl, searching, start } = form;
  const rival = mode === 'local' ? t('game.player2') : t(mode === 'online' ? 'create.anyRival' : 'create.yourGuest');
  const modeLabel = t(mode === 'online' ? 'create.modeLabels.onlineRated' : mode === 'private' ? (rated ? 'create.modeLabels.privateRated' : 'create.modeLabels.privateCasual') : 'create.modeLabels.local');
  const impact = mode === 'online' || (mode === 'private' && rated) ? t('create.yesRatingImpact') : mode === 'private' ? t('create.noRatingImpact') : t('common.no');
  const facts: Array<[string, string]> = [
    [t('create.summaryMode'), modeLabel],
    [t('create.summaryTime'), timeControl.unlimited ? t('create.noLimit') : formatTimeControl(timeControl)],
    [t('create.summaryRatingImpact'), impact],
  ];
  const createLabel = mode === 'online' ? t('create.createPublicRoom') : mode === 'private' ? t('create.createPrivateRoom') : t('create.startLocalGame');
  const search = mode === 'online';

  return (
    <div className="card create-summary">
      <div className="create-duel">
        <div><AccountAvatar name={playerName} userId={userId} size={64} /><b title={playerName}>{playerName}</b></div>
        <span className="create-vs">{t('create.versus')}</span>
        <div>
          <span className={`mode-icon large ${mode}`}><Icon name={MODE_ICON[mode]} size={28} /></span>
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
      {mode !== 'local' && <ProfileNameNotice status={identity.status} onRetry={identity.retry} />}
    </div>
  );
}
