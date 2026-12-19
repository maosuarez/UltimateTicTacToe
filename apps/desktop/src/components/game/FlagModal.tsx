import type { FC } from 'react';
import { useGameStore } from '@/stores/gameStore';
import { useMatchRating } from '@/hooks/useMatchRating';

interface FlagModalProps {
  onClose: () => void;
  onResign: () => void;
}

/** What resigning costs, for the kind of match in progress. */
export function resignText(online: boolean, rated: boolean): string {
  if (!online) return 'The match will end without rating penalty.';
  return rated
    ? 'You lose the match by resignation, and your rating changes.'
    : 'You lose the match by resignation. This match is casual, so ratings stay the same.';
}

export const FlagModal: FC<FlagModalProps> = ({ onClose, onResign }) => {
  const online = useGameStore((s) => s.mode === 'online');
  const { rating } = useMatchRating();

  return (
    <div
      style={{ position: 'absolute', inset: 0, zIndex: 50, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)' }}
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Resign Match?"
        style={{ width: 320, background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 16, padding: 28, display: 'flex', flexDirection: 'column', gap: 16, alignItems: 'center', textAlign: 'center' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ width: 56, height: 56, borderRadius: '50%', background: 'var(--danger-dim)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--danger-text)', fontSize: 26 }}>
          🏳️
        </div>
        <div>
          <div style={{ fontWeight: 700, fontSize: 16 }}>Resign Match?</div>
          <div className="t-cap" style={{ marginTop: 6 }}>{resignText(online, rating === 'rated')}</div>
        </div>
        <div style={{ display: 'flex', gap: 10, width: '100%' }}>
          <button className="btn ghost" style={{ flex: 1 }} onClick={onClose}>Cancel</button>
          <button className="btn" style={{ flex: 1, background: 'var(--danger-fill)', color: '#fff' }} onClick={onResign}>Resign</button>
        </div>
      </div>
    </div>
  );
};
