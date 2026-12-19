import type { FC } from 'react';
import { Dialog } from '@/components/ui';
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
    <Dialog labelledBy="flag-title" describedBy="flag-body" onClose={onClose} focusSelf width="320px" style={{ alignItems: 'center', textAlign: 'center' }}>
      <div aria-hidden="true" style={{ width: 56, height: 56, borderRadius: '50%', background: 'var(--danger-dim)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--danger-text)', fontSize: 26 }}>
        🏳️
      </div>
      <div>
        <h2 id="flag-title" style={{ margin: 0, fontWeight: 700, fontSize: 16 }}>Resign Match?</h2>
        <div id="flag-body" className="t-cap" style={{ marginTop: 6 }}>{resignText(online, rating === 'rated')}</div>
      </div>
      <div style={{ display: 'flex', gap: 10, width: '100%' }}>
        <button className="btn ghost" style={{ flex: 1 }} onClick={onClose}>Cancel</button>
        <button className="btn danger" style={{ flex: 1 }} onClick={onResign}>Resign</button>
      </div>
    </Dialog>
  );
};
