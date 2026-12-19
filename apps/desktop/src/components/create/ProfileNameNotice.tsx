import type { OnlineIdentity } from '@/hooks/useOnlineIdentity';

/** Explains why online actions are unavailable while the username is unknown. */
export function ProfileNameNotice({ identity }: { identity: OnlineIdentity }): React.ReactElement | null {
  if (identity.ready) return null;
  return (
    <div className="row t-cap" role="status" style={{ gap: 8, marginTop: 10 }}>
      <span>{identity.failed ? 'Could not load your username. Online games need it.' : 'Loading your username…'}</span>
      {identity.failed && <button type="button" className="btn ghost sm" onClick={identity.retry}>Retry</button>}
    </div>
  );
}
