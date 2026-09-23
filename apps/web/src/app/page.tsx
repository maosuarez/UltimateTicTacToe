'use client';

// Ported from apps/desktop/src/pages/HomePage.tsx (ViewDashboard). CTAs match
// desktop's Home exactly: Play Now, Create Game, Join Room.
import Link from 'next/link';
import { buildSampleGame } from '@ultimate-tricki/game-core';
import { Icon, Avatar, Stat } from '@/components/ui';
import { MetaBoard } from '@/components/game/MetaBoard';
import { DesktopInstallBanner } from '@/components/home/DesktopInstallBanner';
import { useAuthSession } from '@/hooks/useAuthSession';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import type { RemoteMatch } from '@/types/match.types';

const SAMPLE_GAME = buildSampleGame();

function resolveResult(match: RemoteMatch, myId: string | undefined): 'win' | 'loss' | 'draw' {
  if (match.result === 'draw') return 'draw';
  const iAmX = match.playerXId === myId;
  if (match.result === 'x_wins') return iAmX ? 'win' : 'loss';
  return iAmX ? 'loss' : 'win';
}

function resolveOpponent(match: RemoteMatch, myId: string | undefined): string {
  const iAmX = match.playerXId === myId;
  return iAmX ? match.playerOName : match.playerXName;
}

function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}m ${String(s).padStart(2, '0')}s`;
}

function formatRelative(isoDate: string): string {
  const diff = Date.now() - new Date(isoDate).getTime();
  const hours = Math.floor(diff / 3_600_000);
  if (hours < 1) return '<1h ago';
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return 'yesterday';
  return `${days}d ago`;
}

export default function HomePage(): React.ReactElement {
  const { session, configured } = useAuthSession();
  const { profile, stats, globalRanking, recentMatches, weeklyPlaySeconds, loading } = useCurrentUser();

  const signedIn = configured && !!session;
  const displayName = profile?.displayName ?? 'Player';
  const eloDisplay = stats && stats.totalMatches > 0 ? String(profile?.rating ?? 0) : '—';
  const winsDisplay = stats ? String(stats.wins) : '—';
  const winrate = stats && stats.totalMatches > 0 ? Math.round((stats.wins / stats.totalMatches) * 100) : null;
  const winrateSub = winrate !== null ? `${winrate}% winrate` : 'no matches';
  const streakDisplay = stats ? String(stats.winStreak) : '—';
  const streakSub = stats ? `${stats.winStreak} win streak` : '';
  const weeklyHours = Math.floor(weeklyPlaySeconds / 3600);
  const weeklyMinutes = Math.floor((weeklyPlaySeconds % 3600) / 60);
  const totalTimeDisplay = stats
    ? (weeklyHours > 0 ? `${weeklyHours}h ${weeklyMinutes}m` : `${weeklyMinutes}m`)
    : '—';
  const lastMatchText = stats?.lastMatchAt
    ? `Last match ${formatRelative(stats.lastMatchAt)}.`
    : signedIn
      ? "You haven't played any matches yet."
      : 'Sign in to track your stats across devices.';

  const showLoading = signedIn && loading;

  return (
    <div className="fade-in" style={{ padding: 28 }}>
      <div
        style={{
          background: `
            radial-gradient(800px 220px at 20% 0%, rgba(59,130,246,.16), transparent 60%),
            radial-gradient(600px 180px at 90% 100%, rgba(139,92,246,.14), transparent 60%),
            linear-gradient(180deg, var(--card), var(--surface-2))
          `,
          border: '1px solid var(--border)',
          borderRadius: 'var(--r-xl)',
          padding: '28px 32px',
          display: 'grid',
          gridTemplateColumns: '1fr auto',
          gap: 28,
          alignItems: 'center',
          marginBottom: 22,
        }}
      >
        <div>
          <div className="t-tag" style={{ marginBottom: 10 }}>{signedIn ? 'Welcome back' : 'Ultimate Tic Tac Toe'}</div>
          <div className="t-display" style={{ marginBottom: 6 }}>
            {signedIn ? <>Hello, <span style={{ color: 'var(--blue)' }}>{displayName}</span>.</> : 'Choose how you want to play.'}
          </div>
          <div className="muted" style={{ fontSize: 14, marginBottom: 18, maxWidth: 540 }}>{lastMatchText}</div>
          <div className="row" style={{ gap: 10 }}>
            <Link href="/play" className="btn primary lg" style={{ textDecoration: 'none' }}>
              <Icon name="play" size={16} /> Play Now
            </Link>
            <Link href="/create" className="btn lg" style={{ textDecoration: 'none' }}>
              <Icon name="plus" size={16} /> Create Game
            </Link>
            <Link href="/join" className="btn lg ghost" style={{ textDecoration: 'none' }}>
              <Icon name="users" size={16} /> Join Room
            </Link>
          </div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'center' }}>
          <MetaBoard game={SAMPLE_GAME} size={150} blueColor="var(--blue)" redColor="var(--red)" />
          <div className="t-cap">Think. Place. Win.</div>
        </div>
      </div>

      <DesktopInstallBanner />

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12, marginBottom: 22 }}>
        {showLoading ? (
          <>
            <Stat label="ELO" value="…" sub="loading" accent="var(--text)" />
            <Stat label="Wins" value="…" sub="loading" accent="var(--green)" />
            <Stat label="Streak" value="…" sub="loading" accent="var(--blue)" />
            <Stat label="Total Time" value="…" sub="this week" />
          </>
        ) : (
          <>
            <Stat label="ELO" value={eloDisplay} sub="current rating" accent="var(--text)" />
            <Stat label="Wins" value={winsDisplay} sub={winrateSub} accent="var(--green)" />
            <Stat label="Streak" value={streakDisplay} sub={streakSub} accent="var(--blue)" />
            <Stat label="Total Time" value={totalTimeDisplay} sub="this week" />
          </>
        )}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 16 }}>
        <div className="card" style={{ padding: 20 }}>
          <div className="row" style={{ marginBottom: 14 }}>
            <div className="t-h2">Recent Matches</div>
            <div className="spacer" />
            <Link href="/history" className="btn sm ghost" style={{ textDecoration: 'none' }}>
              View all <Icon name="chev-r" size={14} />
            </Link>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {showLoading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <div key={i} style={{ height: 48, borderRadius: 8, background: 'var(--surface-2)', border: '1px solid var(--border)', opacity: 0.5 }} />
              ))
            ) : !signedIn ? (
              <div className="muted" style={{ fontSize: 13, padding: '12px 0', textAlign: 'center' }}>
                Sign in to see your recent matches.
              </div>
            ) : recentMatches.length === 0 ? (
              <div className="muted" style={{ fontSize: 13, padding: '12px 0', textAlign: 'center' }}>No recent matches.</div>
            ) : (
              recentMatches.map((match) => {
                const result = resolveResult(match, profile?.id);
                const opponent = resolveOpponent(match, profile?.id);
                return (
                  <div
                    key={match.id}
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '24px 1fr auto auto auto auto',
                      gap: 14,
                      alignItems: 'center',
                      padding: '10px 12px',
                      borderRadius: 8,
                      background: 'var(--surface-2)',
                      border: '1px solid var(--border)',
                    }}
                  >
                    <div
                      style={{
                        width: 8,
                        height: 24,
                        borderRadius: 2,
                        background: result === 'win' ? 'var(--green)' : result === 'loss' ? 'var(--red)' : 'var(--text-3)',
                      }}
                    />
                    <div className="row" style={{ gap: 10 }}>
                      <Avatar name={opponent} size={28} />
                      <div>
                        <div style={{ fontWeight: 600, fontSize: 13 }}>vs {opponent}</div>
                        <div className="t-cap">{formatRelative(match.createdAt)}</div>
                      </div>
                    </div>
                    <span className={`chip ${result === 'win' ? 'green' : result === 'loss' ? 'red' : ''}`}>
                      {result === 'win' ? 'Victory' : result === 'loss' ? 'Defeat' : 'Draw'}
                    </span>
                    <div className="t-cap t-mono">{match.totalMoves} moves</div>
                    <div className="t-cap t-mono">{formatDuration(match.durationSeconds)}</div>
                    <div className="row" style={{ gap: 4 }}>
                      <Link href={`/replays/${match.id}`} className="btn sm ghost" title="View replay">
                        <Icon name="replay" size={14} />
                      </Link>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        <div className="card" style={{ padding: 20 }}>
          <div className="row" style={{ marginBottom: 14 }}>
            <div className="t-h2">Global Ranking</div>
            <div className="spacer" />
            <Link href="/ranking" className="chip" style={{ textDecoration: 'none' }}>
              <Icon name="globe" size={11} /> Global
            </Link>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            {globalRanking.length === 0 ? (
              Array.from({ length: 5 }).map((_, i) => (
                <div key={i} style={{ height: 36, borderRadius: 6, background: 'var(--surface-2)', border: '1px solid var(--border)', opacity: 0.5 }} />
              ))
            ) : (
              globalRanking.slice(0, 8).map((entry) => {
                const isMe = profile?.id === entry.profile.id;
                return (
                  <div
                    key={entry.profile.id}
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '24px 28px 1fr auto auto',
                      gap: 12,
                      alignItems: 'center',
                      padding: '8px 10px',
                      borderRadius: 6,
                      background: isMe ? 'rgba(59,130,246,.10)' : 'transparent',
                      border: isMe ? '1px solid rgba(59,130,246,.3)' : '1px solid transparent',
                    }}
                  >
                    <div className="t-mono dim" style={{ fontSize: 12, textAlign: 'center' }}>#{entry.rank}</div>
                    <Avatar name={entry.profile.username} size={24} status={isMe ? 'online' : undefined} />
                    <div style={{ fontWeight: isMe ? 700 : 500, fontSize: 13 }}>{entry.profile.username}</div>
                    <div className="t-mono" style={{ fontSize: 12, color: 'var(--text-2)' }}>{entry.profile.rating}</div>
                    <div className="t-mono" style={{ fontSize: 11, color: 'var(--green)' }}>+{entry.stats.wins}W</div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
