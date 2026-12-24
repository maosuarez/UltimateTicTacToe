import { useEffect, useState, type ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon, Kbd } from '@/components/ui';
import type { CreateGame } from '@/hooks/useCreateGame';
import type { OnlineIdentity } from '@/hooks/useOnlineIdentity';
import { AI_AGENTS } from '@/config/aiAgents';
import { isMacPlatform } from '@/utils/platform';
import { ProfileNameNotice } from './ProfileNameNotice';

interface CreateActionsProps {
  form: CreateGame;
  identity: OnlineIdentity;
  disabled: boolean;
  /** Looking for a rival is possible. */
  canSearch: boolean;
}

/** The keys that press the main button. */
function CreateKeys(): ReactElement {
  // Resolved after mount so server and first client render agree (web SSR).
  const [isMac, setIsMac] = useState(false);
  useEffect(() => setIsMac(isMacPlatform()), []);
  return <span className="create-keys" aria-hidden="true"><Kbd>{isMac ? '⌘' : 'Ctrl'}</Kbd><Kbd>Enter</Kbd></span>;
}

/** The way to start. Online there are two: finding a rival or opening a room. */
export function CreateActions({ form, identity, disabled, canSearch }: CreateActionsProps): ReactElement {
  const { t } = useTranslation();
  const { mode, level, searching, start } = form;
  const createLabel = mode === 'online' ? t('create.createPublicRoom') : mode === 'private' ? t('create.createPrivateRoom') : mode === 'ai' ? t('create.playAgainst', { name: AI_AGENTS[level].name }) : t('create.startLocalGame');
  const search = mode === 'online' && canSearch;

  return (
    <div className="create-actions">
      <div className="create-buttons">
        {search && (
          <button type="button" className="btn primary lg" onClick={() => void start(true)} disabled={disabled}>
            <Icon name="search" size={15} />{t(searching ? 'create.searching' : 'create.findRival')}<CreateKeys />
          </button>
        )}
        <button type="button" className={`btn lg${search ? '' : ' primary'}`} onClick={() => void start()} disabled={disabled}>
          <Icon name={search ? 'plus' : 'play'} size={14} />{createLabel}{!search && <CreateKeys />}
        </button>
      </div>
      {search && <p className="t-cap">{t('create.findRivalHint')}</p>}
      {(mode === 'online' || mode === 'private') && <ProfileNameNotice identity={identity} />}
    </div>
  );
}
