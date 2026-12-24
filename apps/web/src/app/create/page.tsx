'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { CreateOptions } from '@/components/create/CreateOptions';
import { CreateShortcutsCard } from '@/components/create/CreateShortcutsCard';
import { CreateSummary } from '@/components/create/CreateSummary';
import { PageHeader } from '@/components/ui';
import { ActiveMatchBlockedModal } from '@/components/ui/ActiveMatchBlockedModal';
import { useActiveMatchGuard } from '@/hooks/useActiveMatchGuard';
import { useCreateGame } from '@/hooks/useCreateGame';
import { useCreateShortcuts } from '@/hooks/useCreateShortcuts';
import { usePlayerIdentity } from '@/hooks/usePlayerName';

// Saved templates were removed; drop what earlier versions left behind.
const LEGACY_TEMPLATE_KEYS = ['tricki_templates', 'tricki_web_templates'];

export default function CreatePage(): React.ReactElement {
  const { t } = useTranslation();
  const router = useRouter();
  const { isBlocked, closeBlockedModal } = useActiveMatchGuard();
  const identity = usePlayerIdentity();
  const form = useCreateGame(identity.name);
  // Online rooms carry the username to strangers, so they wait for the profile.
  const disabled = form.searching || (form.mode !== 'local' && identity.status !== 'ready');

  useEffect(() => {
    try {
      for (const key of LEGACY_TEMPLATE_KEYS) localStorage.removeItem(key);
    } catch {
      // Storage unavailable — nothing to clean up.
    }
  }, []);

  const create = (): void => void form.start(true);
  const cancel = (): void => router.push('/');
  useCreateShortcuts({ onCreate: create, onCancel: cancel, createDisabled: disabled, blocked: isBlocked });

  return (
    <div className="fade-in page">
      <ActiveMatchBlockedModal isOpen={isBlocked} onClose={closeBlockedModal} />
      <div className="page-body">
        <PageHeader title={t('create.title')} subtitle={t('create.subtitle')} onBack={cancel} />
        <div className="create-grid">
          <CreateOptions form={form} />
          <div className="create-side">
            <CreateSummary form={form} identity={identity} disabled={disabled} />
            <CreateShortcutsCard onCreate={create} onCancel={cancel} createDisabled={disabled} />
          </div>
        </div>
      </div>
    </div>
  );
}
