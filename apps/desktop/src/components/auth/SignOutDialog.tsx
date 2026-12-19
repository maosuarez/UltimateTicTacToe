import React from 'react';
import { Icon } from '../ui';
import { useUserStore } from '@/stores/userStore';

/** One confirmation for every sign-out button; open state lives in the user store. */
export function SignOutDialog(): React.ReactElement | null {
  const open = useUserStore((s) => s.signOutDialogOpen);
  const cancelSignOut = useUserStore((s) => s.cancelSignOut);
  const signOut = useUserStore((s) => s.signOut);

  if (!open) return null;

  return (
    <div
      style={{ position: 'fixed', inset: 0, zIndex: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)' }}
      onClick={cancelSignOut}
    >
      <div
        role="dialog"
        aria-label="Sign Out?"
        style={{ width: 340, background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 16, padding: 24, display: 'flex', flexDirection: 'column', gap: 16 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ width: 44, height: 44, borderRadius: '50%', background: 'var(--danger-dim)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--danger-text)', flexShrink: 0 }}>
            <Icon name="log-out" size={20} />
          </div>
          <div>
            <div style={{ fontWeight: 700, fontSize: 15 }}>Sign Out?</div>
            <div className="t-cap" style={{ marginTop: 2 }}>Your progress is safely stored in the cloud.</div>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn ghost" style={{ flex: 1 }} onClick={cancelSignOut}>Cancel</button>
          <button
            className="btn"
            style={{ flex: 1, background: 'var(--danger-fill)', color: '#fff' }}
            onClick={() => void signOut()}
          >
            Sign Out
          </button>
        </div>
      </div>
    </div>
  );
}
