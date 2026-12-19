import type { FC } from 'react';
import { DialogFrame } from '@/components/ui';
import { useTranslation } from 'react-i18next';

interface PythonTrustDialogProps {
  /** What the user is about to do with the agent code. */
  action: 'run' | 'import';
  onAccept: () => void;
  onDecline: () => void;
}

/** Python agents are not sandboxed: the user must know before running or adding one. */
export const PythonTrustDialog: FC<PythonTrustDialogProps> = ({ action, onAccept, onDecline }) => {
  const { t } = useTranslation();

  return (
    <div
      style={{
        position: 'fixed', inset: 0, zIndex: 50, display: 'flex', alignItems: 'center', justifyContent: 'center',
        background: 'var(--overlay)', backdropFilter: 'blur(8px)',
      }}
      onClick={onDecline}
    >
      <DialogFrame
        alert
        focusSelf
        labelledBy="python-trust-title"
        describedBy="python-trust-body"
        onClose={onDecline}
        style={{
          width: 'min(90vw, 460px)', background: 'var(--surface)', border: '1px solid var(--border)',
          boxShadow: 'var(--shadow-lg)', borderRadius: 16, padding: 28,
        }}
      >
        <div id="python-trust-title" className="t-h2">{t('pythonTrust.title')}</div>
        <p id="python-trust-body" style={{ fontSize: 13.5, lineHeight: 1.6, margin: '12px 0 20px' }}>
          {t('pythonTrust.body')}
        </p>
        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
          <button className="btn ghost" onClick={onDecline}>{t('common.cancel')}</button>
          <button className="btn primary" onClick={onAccept}>{t(`pythonTrust.accept.${action}`)}</button>
        </div>
      </DialogFrame>
    </div>
  );
};
