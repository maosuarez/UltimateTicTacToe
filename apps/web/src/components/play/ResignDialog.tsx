interface ResignDialogProps {
  online: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export function ResignDialog({ online, onCancel, onConfirm }: ResignDialogProps): React.ReactElement {
  return (
    <div
      className="match-dialog"
      style={{ backdropFilter: 'blur(4px)' }}
      onClick={onCancel}
    >
      <div
        style={{ width: 320, background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 16, padding: 28, display: 'flex', flexDirection: 'column', gap: 16, alignItems: 'center', textAlign: 'center' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ width: 56, height: 56, borderRadius: '50%', background: 'rgba(239,68,68,0.15)', display: 'grid', placeItems: 'center', color: 'var(--red)', fontSize: 26 }}>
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
      </div>
    </div>
  );
}
