import React from 'react';
import { useTranslation } from 'react-i18next';
import type { ScreenName } from '@ultimate-tricki/types';
import { PageHeader } from '../components/ui';
import { ActiveMatchBlockedModal } from '@/components/ui/ActiveMatchBlockedModal';
import { CreateOptions } from '@/components/create/CreateOptions';
import { CreateShortcutsCard } from '@/components/create/CreateShortcutsCard';
import { CreateSummary } from '@/components/create/CreateSummary';
import { useActiveMatchGuard } from '@/hooks/useActiveMatchGuard';
import { useCreateGame, type CreateGameOptions } from '@/hooks/useCreateGame';
import { useCreateShortcuts } from '@/hooks/useCreateShortcuts';
import { useOnlineIdentity } from '@/hooks/useOnlineIdentity';
import { DEFAULT_PLAYER_NAME } from '@/utils/playerName';

interface ViewCreateProps extends Omit<CreateGameOptions, 'playerName'> {
  navigate: (screen: ScreenName) => void;
  playerName?: string;
}

// Saved templates were removed; drop what earlier versions left behind.
const LEGACY_TEMPLATE_KEYS = ['tricki_templates', 'tricki_web_templates'];

export function ViewCreate({ navigate, playerName = DEFAULT_PLAYER_NAME, onCreateRoom, onQuickMatch }: ViewCreateProps): React.ReactElement {
  const { t } = useTranslation();
  const { isBlocked, closeBlockedModal } = useActiveMatchGuard('create');
  const identity = useOnlineIdentity();
  const form = useCreateGame({ navigate, playerName, onCreateRoom, onQuickMatch });
  const online = form.mode === 'online' || form.mode === 'private';
  // Online rooms carry the username to strangers, so they wait for the profile.
  const disabled = form.searching || (online && (!onCreateRoom || !identity.ready));

  React.useEffect(() => {
    try {
      for (const key of LEGACY_TEMPLATE_KEYS) localStorage.removeItem(key);
    } catch {
      // Storage unavailable — nothing to clean up.
    }
  }, []);

  const create = (): void => void form.start(true);
  const cancel = (): void => navigate('home');
  useCreateShortcuts({ onCreate: create, onCancel: cancel, createDisabled: disabled, blocked: isBlocked });

  return (
    <div className="fade-in page">
      <ActiveMatchBlockedModal isOpen={isBlocked} onClose={closeBlockedModal} navigate={navigate} />
      <div className="page-body">
        <PageHeader title={t('create.title')} subtitle={t('create.subtitle')} onBack={cancel} />
        <div className="create-grid">
          <CreateOptions form={form} />
          <div className="create-side">
            <CreateSummary form={form} playerName={playerName} identity={identity} disabled={disabled} canSearch={onQuickMatch !== undefined} />
            <CreateShortcutsCard onCreate={create} onCancel={cancel} createDisabled={disabled} />
          </div>
        </div>
      </div>
    </div>
  );
}
