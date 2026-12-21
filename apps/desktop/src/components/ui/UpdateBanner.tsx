import { useState, type FC } from 'react';
import { useTranslation } from 'react-i18next';
import { useUpdaterStore } from '@/stores/updaterStore';
import Icon from './Icon';
import ProgressBar from './ProgressBar';

const SUMMARY_MAX = 150;

/** Pure: a one-line summary of release notes plus whether more detail exists. */
export function summarizeNotes(notes: string | null): { summary: string | null; hasMore: boolean } {
  const lines = (notes ?? '')
    .split('\n')
    .map((l) => l.replace(/^\s*(#+|[-*+])\s*/, '').trim())
    .filter((l) => l.length > 0);
  if (lines.length === 0) return { summary: null, hasMore: false };
  const first = lines[0];
  const truncated = first.length > SUMMARY_MAX ? `${first.slice(0, SUMMARY_MAX - 1)}…` : first;
  return { summary: truncated, hasMore: lines.length > 1 || first.length > SUMMARY_MAX };
}

const VISIBLE_STATUSES = new Set(['available', 'downloading', 'ready', 'error']);

/** Non-modal banner shown at the top of the main view when a desktop update is available. */
export const UpdateBanner: FC = () => {
  const { t } = useTranslation();
  const { status, latestVersion, notes, progress, error, bannerDismissed, installUpdate, dismissBanner } =
    useUpdaterStore();
  const [expanded, setExpanded] = useState(false);

  if (bannerDismissed || latestVersion === null || !VISIBLE_STATUSES.has(status)) return null;

  const { summary, hasMore } = summarizeNotes(notes);
  const busy = status === 'downloading' || status === 'ready';

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="update-banner"
      style={{
        margin: '10px 14px 0', padding: '12px 14px', borderRadius: 12,
        background: 'var(--surface)', backgroundImage: 'linear-gradient(90deg, rgba(59,130,246,0.14), transparent 60%)',
        border: '1px solid var(--border)', boxShadow: 'var(--shadow-sm)',
        display: 'flex', flexDirection: 'column', gap: 8,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <Icon name="download" size={16} style={{ color: 'var(--blue)', flexShrink: 0 }} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, fontSize: 13.5 }}>
            {t('updateBanner.title')}
            <span className="chip blue">{t('updateBanner.version', { version: latestVersion })}</span>
          </div>
          <div className="t-cap" style={{ marginTop: 2 }}>
            {status === 'error' ? t('updateBanner.failed', { error: t(error ?? 'errors.generic') }) : t('updateBanner.cta')}
          </div>
        </div>
        {!busy && (
          <button className="btn sm primary" onClick={() => void installUpdate()}>
            <Icon name="download" size={13} />
            {status === 'error' ? t('updateBanner.retry') : t('updateBanner.updateNow')}
          </button>
        )}
        {!busy && (
          <button className="btn sm ghost" onClick={dismissBanner}>{t('updateBanner.later')}</button>
        )}
        {!busy && (
          <button className="btn icon ghost sm" aria-label={t('updateBanner.dismiss')} onClick={dismissBanner}>
            <Icon name="x" size={13} />
          </button>
        )}
      </div>

      {busy && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{ flex: 1 }} data-testid="update-progress">
            <ProgressBar value={progress ?? 0} height={6} />
          </div>
          <span className="t-cap t-mono">
            {status === 'ready'
              ? t('updateBanner.restarting')
              : `${t('updateBanner.downloading')} ${progress !== null ? `${progress}%` : ''}`}
          </span>
        </div>
      )}

      {summary && !busy && (
        <div style={{ fontSize: 12.5, color: 'var(--text-2)' }}>
          {expanded ? (
            <pre style={{ margin: 0, whiteSpace: 'pre-wrap', fontFamily: 'inherit', maxHeight: 180, overflowY: 'auto' }}>
              {notes}
            </pre>
          ) : (
            <span>{summary}</span>
          )}
          {hasMore && (
            <button
              className="btn sm ghost"
              style={{ marginLeft: 6, padding: '0 6px' }}
              aria-expanded={expanded}
              onClick={() => setExpanded((v) => !v)}
            >
              {expanded ? t('updateBanner.hideChanges') : t('updateBanner.showChanges')}
            </button>
          )}
        </div>
      )}
    </div>
  );
};
