import { Dialog } from '@/components/ui';

interface ResignDialogProps {
  online: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export function ResignDialog({ online, onCancel, onConfirm }: ResignDialogProps): React.ReactElement {
  return (
    <Dialog label="Resign Match?" over="match" onClose={onCancel} width="320px" style={{ alignItems: 'center', textAlign: 'center' }}>
      <div style={{ width: 56, height: 56, borderRadius: '50%', background: 'rgba(239,68,68,0.15)', display: 'grid', placeItems: 'center', color: 'var(--red-text)', fontSize: 26 }}>
        🏳️
      </div>
      <div>
        <div style={{ fontWeight: 700, fontSize: 16 }}>Resign Match?</div>
        <div className="t-cap" style={{ marginTop: 6 }}>
          {online
            ? 'This counts as an immediate defeat by resignation for both players.'
            : 'The match will end without rating penalty.'}
        </div>
      </div>
      <div style={{ display: 'flex', gap: 10, width: '100%' }}>
        <button className="btn ghost" style={{ flex: 1 }} onClick={onCancel}>Cancel</button>
        <button className="btn danger" style={{ flex: 1 }} onClick={onConfirm}>Resign</button>
      </div>
    </Dialog>
  );
}
