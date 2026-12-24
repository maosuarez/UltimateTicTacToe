'use client';

import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { Dialog } from '@/components/ui';
import { useGameStore } from '@/stores/gameStore';
import { useMatchRating } from '@/hooks/useMatchRating';

interface ResignDialogProps {
  onCancel: () => void;
  onConfirm: () => void;
}

/** What resigning costs, for the kind of match in progress. */
export function resignText(t: TFunction, online: boolean, rated: boolean): string {
  if (!online) return t('game.resignLocalBody');
  return t(rated ? 'game.resignRated' : 'game.resignCasual');
}

export const ResignDialog: FC<ResignDialogProps> = ({ onCancel, onConfirm }) => {
  const { t } = useTranslation();
  const online = useGameStore((s) => s.mode === 'online');
  const { rating } = useMatchRating();

  return (
    <Dialog labelledBy="flag-title" describedBy="flag-body" onClose={onCancel} focusSelf over="match" width="320px" style={{ alignItems: 'center', textAlign: 'center' }}>
      <div aria-hidden="true" style={{ width: 56, height: 56, borderRadius: '50%', background: 'var(--danger-dim)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--danger-text)', fontSize: 26 }}>
        🏳️
      </div>
      <div>
        <h2 id="flag-title" style={{ margin: 0, fontWeight: 700, fontSize: 16 }}>{t('game.resignTitle')}</h2>
        <div id="flag-body" className="t-cap" style={{ marginTop: 6 }}>{resignText(t, online, rating === 'rated')}</div>
      </div>
      <div style={{ display: 'flex', gap: 10, width: '100%' }}>
        <button className="btn ghost" style={{ flex: 1 }} onClick={onCancel}>{t('common.cancel')}</button>
        <button className="btn danger" style={{ flex: 1 }} onClick={onConfirm}>{t('game.resign')}</button>
      </div>
    </Dialog>
  );
};
