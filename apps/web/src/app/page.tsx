import Link from 'next/link';

// Game-mode selection. Per the ai-engine spec's "Desktop-Only Availability"
// requirement, this list intentionally offers only Local PvP and Online
// Multiplayer — no AI/difficulty option exists anywhere in apps/web.
export default function HomePage() {
  return (
    <main className="page">
      <div style={{ textAlign: 'center' }}>
        <h1 className="t-display">Ultimate Tic Tac Toe</h1>
        <p className="t-body" style={{ color: 'var(--text-2)', marginTop: 8 }}>
          Choose how you want to play.
        </p>
      </div>

      <div className="mode-grid">
        <Link href="/play" className="mode-card" style={{ display: 'block', textDecoration: 'none' }}>
          <div className="t-h2">Local PvP</div>
          <p className="t-body" style={{ color: 'var(--text-2)', marginTop: 6 }}>
            Two players, one screen — pass the device to take turns.
          </p>
        </Link>

        <Link href="/online" className="mode-card" style={{ display: 'block', textDecoration: 'none' }}>
          <div className="t-h2">Online Multiplayer</div>
          <p className="t-body" style={{ color: 'var(--text-2)', marginTop: 6 }}>
            Create or join a room and play against another browser.
          </p>
        </Link>
      </div>
    </main>
  );
}
