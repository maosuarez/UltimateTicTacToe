import React from 'react';
import { useTranslation } from 'react-i18next';
import { Icon, Avatar, Stat, LoadFailed, EmptyState } from '../components/ui';
import { HomeRanking } from '../components/home/HomeRanking';
import { MetaBoard } from '../components/game';
import { buildSampleGame } from '@ultimate-tricki/game-core';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import type { ScreenName } from '@ultimate-tricki/types';
import type { RemoteMatch } from '@/types/match.types';

interface ViewDashboardProps {
  navigate: (screen: ScreenName) => void;
  blueColor: string;
  redColor: string;
  onSelectReplay: (match: RemoteMatch) => void;
}

function resolveResult(match: RemoteMatch, myId: string | undefined): 'win' | 'loss' | 'draw' {
  if (match.result === 'draw') return 'draw';
  if (match.result === 'abandoned') return 'loss';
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

export function ViewDashboard({ navigate, blueColor, redColor, onSelectReplay }: ViewDashboardProps): React.ReactElement {
  const { t } = useTranslation();
  const {
    profile, stats, globalRanking, recentMatches, isLoading,
    profileError, statsError, rankingStatus, rankingError, recentStatus, recentError, retryRecent, retryProfile, retryStats, retryRanking,
  } = useCurrentUser();
  // A failed profile hides everything derived from it; failed stats alone keep the profile's ELO.
  const statsFailure = profileError ?? (stats === null ? statsError : null);

  const displayName = profile?.username ?? 'Player';
  const eloDisplay = profile ? profile.rating.toLocaleString() : '—';
  const winsDisplay = stats ? String(stats.wins) : '—';
  const winrate = stats && stats.totalMatches > 0
    ? Math.round((stats.wins / stats.totalMatches) * 100)
    : null;
  const winrateSub = winrate !== null ? `${winrate}% winrate` : 'no matches';
  const streakDisplay = stats ? String(stats.winStreak) : '—';
  const streakSub = stats ? `${stats.winStreak} win streak` : '';

  const totalPlayMs = stats ? stats.totalMoves * stats.averageMoveTimeMs : 0;
  const totalHours = Math.floor(totalPlayMs / 3_600_000);
  const totalTimeDisplay = stats
    ? totalHours > 0 ? `${totalHours}h` : `${Math.floor(totalPlayMs / 60_000)}m`
    : '—';

  const lastMatchText = stats?.lastMatchAt
    ? `Last match ${formatRelative(stats.lastMatchAt)}.`
    : "You haven't played any matches yet.";

  const lastMatch = recentMatches[0] ?? null;
  const lastRatingChange = lastMatch !== null
    ? (lastMatch.playerXId === profile?.id ? lastMatch.ratingChangeX : lastMatch.ratingChangeO)
    : null;
  // A match saved without a rating change must not read "undefined last match".
  const eloSub = typeof lastRatingChange === 'number'
    ? `${lastRatingChange >= 0 ? '+' : ''}${lastRatingChange} last match`
    : 'current rating';

  return (
    <div className="fade-in" style={{ padding: 28, overflow: 'auto', height: '100%' }}>
      {/* Hero */}
      <div style={{
        background: `
          radial-gradient(800px 220px at 20% 0%, rgba(59,130,246,.16), transparent 60%),
          radial-gradient(600px 180px at 90% 100%, rgba(139,92,246,.14), transparent 60%),
          linear-gradient(180deg, var(--card), var(--surface-2))
        `,
        border: '1px solid var(--border)',
        borderRadius: 'var(--r-xl)',
        padding: '28px 32px',
        display: 'grid', gridTemplateColumns: '1fr auto', gap: 28,
        alignItems: 'center', marginBottom: 22,
      }}>
        <div>
          <div className="t-tag" style={{ marginBottom: 10 }}>Welcome back</div>
          <h1 className="t-display" style={{ marginBottom: 6 }}>Hello, <span style={{ color: 'var(--blue-text)' }}>{displayName}</span>.</h1>
          <div className="muted" style={{ fontSize: 14, marginBottom: 18, maxWidth: 540 }}>
            {lastMatchText}
          </div>
          <div className="row" style={{ gap: 10 }}>
            <button className="btn primary lg" onClick={() => navigate('game')}>
              <Icon name="play" size={16} /> Play Now
            </button>
            <button className="btn lg" onClick={() => navigate('create')}>
              <Icon name="plus" size={16} /> Create Game
            </button>
            <button className="btn lg ghost" onClick={() => navigate('join')}>
              <Icon name="users" size={16} /> Join Room
            </button>
          </div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'center' }}>
          <MetaBoard game={buildSampleGame()} size={150} blueColor={blueColor} redColor={redColor} />
          <div className="t-cap">Think. Place. Win.</div>
        </div>
      </div>

      {/* Stats row */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12, marginBottom: 22 }}>
        {isLoading ? (
          <>
            <Stat label="ELO"        value="…" sub="loading" accent="var(--text)" />
            <Stat label="Wins"       value="…" sub="loading" accent="var(--green-text)" />
            <Stat label="Streak"     value="…" sub="loading" accent="var(--blue-text)" />
            <Stat label="Total Time" value="…" sub="this season" />
          </>
        ) : statsFailure !== null ? (
          <>
            <Stat label="ELO"        value={eloDisplay}        sub={profile ? eloSub : undefined} accent="var(--text)" />
            <div style={{ gridColumn: 'span 3' }}>
              <LoadFailed error={statsFailure} onRetry={profileError ? retryProfile : retryStats} compact />
            </div>
          </>
        ) : (
          <>
            <Stat label="ELO"        value={eloDisplay}        sub={eloSub}         accent="var(--text)" />
            <Stat label="Wins"       value={winsDisplay}       sub={winrateSub}      accent="var(--green-text)" />
            <Stat label="Streak"     value={streakDisplay}     sub={streakSub}       accent="var(--blue-text)" />
            <Stat label="Total Time" value={totalTimeDisplay}  sub="this season" />
          </>
        )}
      </div>

      {/* Two columns */}
      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 16 }}>
        {/* Recent matches */}
        <div className="card" style={{ padding: 20 }}>
          <div className="row" style={{ marginBottom: 14 }}>
            <div className="t-h2">Recent Matches</div>
            <div className="spacer" />
            <button className="btn sm ghost" onClick={() => navigate('history')}>View all <Icon name="chev-r" size={14}/></button>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {isLoading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <div key={i} style={{
                  height: 48, borderRadius: 8,
                  background: 'var(--surface-2)',
                  border: '1px solid var(--border)',
                  opacity: 0.5,
                }} />
              ))
            ) : recentStatus === 'error' ? (
              <LoadFailed error={recentError ?? 'errors.generic'} onRetry={retryRecent} compact />
            ) : recentMatches.length === 0 ? (
              <EmptyState
                compact
                kind="replays"
                headingLevel={2}
                title={t('empty.recent.title')}
                body={t('empty.recent.body')}
                testId="empty-recent"
                actions={[{ label: t('empty.recent.play'), onClick: () => navigate('game'), primary: true }]}
              />
            ) : (
              recentMatches.map((match) => {
                const result = resolveResult(match, profile?.id);
                const opponent = resolveOpponent(match, profile?.id);
                const isAI = match.mode === 'ai';
                return (
                  <div key={match.id} style={{
                    display: 'grid', gridTemplateColumns: '24px 1fr auto auto auto auto', gap: 14, alignItems: 'center',
                    padding: '10px 12px', borderRadius: 8, background: 'var(--surface-2)',
                    border: '1px solid var(--border)',
                  }}>
                    <div style={{
                      width: 8, height: 24, borderRadius: 2,
                      background: result === 'win' ? 'var(--green)' :
                                  result === 'loss' ? 'var(--danger)' : 'var(--text-3)',
                    }}/>
                    <div className="row" style={{ gap: 10 }}>
                      <Avatar name={opponent} size={28} gradient={isAI ? 'linear-gradient(140deg,#52525B,#27272A)' : undefined} />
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
                      <button className="btn sm ghost" aria-label={t('a11y.viewReplay', { opponent })} onClick={() => onSelectReplay(match)}>
                        <Icon name="replay" size={14}/>
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        <HomeRanking
          entries={globalRanking}
          status={rankingStatus}
          error={rankingError}
          myId={profile?.id}
          onRetry={retryRanking}
        />
      </div>
    </div>
  );
}
