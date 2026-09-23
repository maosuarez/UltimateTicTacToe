import { useEffect, useState } from 'react';
import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { Kbd, ProgressBar } from '@/components/ui';
import { NAV_SHORTCUTS } from '@/hooks/useGlobalShortcuts';

export const SHORTCUTS_GUIDE_TIMEOUT_MS = 10_000;
const TICK_MS = 100;

export interface ShortcutsGuideOverlayProps {
  onClose: () => void;
}

const digitOf = (code: string): string => code.replace('Digit', '');

/** Floating cheat-sheet of navigation hotkeys; auto-dismisses after 10 s, on Escape or outside click. */
export const ShortcutsGuideOverlay: FC<ShortcutsGuideOverlayProps> = ({ onClose }) => {
  const { t } = useTranslation();
  const [remaining, setRemaining] = useState(SHORTCUTS_GUIDE_TIMEOUT_MS);

  useEffect(() => {
    const startedAt = Date.now();
    const dismiss = window.setTimeout(onClose, SHORTCUTS_GUIDE_TIMEOUT_MS);
    const tick = window.setInterval(() => setRemaining(Math.max(0, SHORTCUTS_GUIDE_TIMEOUT_MS - (Date.now() - startedAt))), TICK_MS);
    // Capture phase so page-level Escape handlers (e.g. CreatePage → home) don't also fire.
    const onKey = (e: KeyboardEvent): void => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      onClose();
    };
    window.addEventListener('keydown', onKey, true);
    return () => {
      window.clearTimeout(dismiss);
      window.clearInterval(tick);
      window.removeEventListener('keydown', onKey, true);
    };
  }, [onClose]);

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 250 }} onClick={onClose} data-testid="shortcuts-guide-backdrop">
      <div
        role="dialog"
        aria-labelledby="shortcuts-guide-title"
        onClick={(e) => e.stopPropagation()}
        style={{
          position: 'absolute', right: 14, bottom: 36, width: 300,
          background: 'var(--surface)', border: '1px solid var(--border-hi)', borderRadius: 14,
          boxShadow: 'var(--shadow-lg)', padding: 16, display: 'flex', flexDirection: 'column', gap: 10,
        }}
      >
        <div id="shortcuts-guide-title" className="t-h3">{t('shortcuts.title', { defaultValue: 'Keyboard shortcuts' })}</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {NAV_SHORTCUTS.map((b) => (
            <div key={b.screen} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span className="t-body" style={{ flex: 1 }}>{t(b.labelKey)}</span>
              <Kbd>{b.key.toUpperCase()}</Kbd>
              <span className="t-cap">{t('shortcuts.or', { defaultValue: 'or' })}</span>
              <Kbd>{b.altCode ? `Alt+${digitOf(b.altCode)}` : 'Ctrl+,'}</Kbd>
            </div>
          ))}
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span className="t-body" style={{ flex: 1 }}>{t('shortcuts.toggleGuide', { defaultValue: 'Show / hide this guide' })}</span>
            <Kbd>?</Kbd>
          </div>
        </div>
        <div className="t-cap">
          {t('shortcuts.autoClose', { defaultValue: 'Closes in {{seconds}}s · Esc to close', seconds: Math.ceil(remaining / 1000) })}
        </div>
        <ProgressBar value={remaining} max={SHORTCUTS_GUIDE_TIMEOUT_MS} height={3} />
      </div>
    </div>
  );
};
