import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { Dialog, Icon } from '@/components/ui';
import type { ScreenName } from '@ultimate-tricki/types';

interface ActiveMatchBlockedModalProps {
  isOpen: boolean;
  onClose: () => void;
  navigate: (screen: ScreenName) => void;
}

/**
 * Shown when a user attempts to access /create or /join while a match
 * is already in progress. Prevents simultaneous active matches.
 */
export const ActiveMatchBlockedModal: FC<ActiveMatchBlockedModalProps> = ({
  isOpen,
  onClose,
  navigate,
}) => {
  const { t } = useTranslation();
  if (!isOpen) return null;

  function handleGoToActiveMatch(): void {
    navigate('game');
    onClose();
  }

  return (
    <Dialog labelledBy="active-match-title" describedBy="active-match-body" onClose={onClose} width="380px" style={{ alignItems: 'center', textAlign: 'center' }}>
      <div aria-hidden="true" style={{ width: 56, height: 56, borderRadius: '50%', background: 'rgba(59,130,246,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--blue-text)' }}>
        <Icon name="play" size={24} />
      </div>
      <div>
        <h2 id="active-match-title" style={{ margin: 0, fontWeight: 700, fontSize: 16 }}>{t('blocked.title')}</h2>
        <div id="active-match-body" className="t-cap" style={{ marginTop: 6, maxWidth: 280, lineHeight: 1.4 }}>
          {t('blocked.body')}
        </div>
      </div>
      <div style={{ display: 'flex', gap: 8, width: '100%' }}>
        <button className="btn ghost" style={{ flex: 1 }} onClick={onClose}>{t('common.cancel')}</button>
        <button className="btn primary" style={{ flex: 1 }} onClick={handleGoToActiveMatch}>{t('blocked.return')}</button>
      </div>
    </Dialog>
  );
};
