interface AuthCardProps {
  centered?: boolean;
  children: React.ReactNode;
}

/** Branded full-page card for the routes reached from an auth email. */
export function AuthCard({ centered = false, children }: AuthCardProps): React.ReactElement {
  return (
    <div className="fade-in" style={{
      width: '100%', minHeight: '100vh', display: 'grid', placeItems: 'center',
      padding: 40, boxSizing: 'border-box',
      background: 'radial-gradient(800px 500px at 50% 0%, rgba(59,130,246,.10), transparent 70%)',
    }}>
      <div style={{
        width: 'min(420px, 100%)',
        background: 'var(--card)',
        border: '1px solid var(--border)',
        borderRadius: 'var(--r-xl)',
        padding: 32,
        boxShadow: 'var(--shadow-lg)',
        textAlign: centered ? 'center' : undefined,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: centered ? 'center' : undefined, gap: 12, marginBottom: 22 }}>
          <div style={{
            width: 44, height: 44, borderRadius: 12,
            background: 'linear-gradient(140deg,var(--blue),var(--violet))',
            display: 'grid', placeItems: 'center',
            boxShadow: '0 4px 20px rgba(59,130,246,.4)',
          }}>
            <span style={{ fontWeight: 800, color: '#fff', fontSize: 20 }}>U</span>
          </div>
          <h1 style={{ margin: 0, textAlign: 'left' }}>
            <span style={{ display: 'block', fontWeight: 800, fontSize: 18, letterSpacing: '-.01em' }}>Ultimate</span>
            <span className="t-cap" style={{ display: 'block' }}>Tic Tac Toe</span>
          </h1>
        </div>
        {children}
      </div>
    </div>
  );
}
