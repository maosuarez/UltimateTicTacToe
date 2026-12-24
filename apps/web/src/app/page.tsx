'use client';

// Ported from apps/desktop/src/pages/HomePage.tsx (ViewDashboard). CTAs match
// desktop's Home exactly: Play Now, Create Game, Join Room.
import Link from 'next/link';
import { Trans, useTranslation } from 'react-i18next';
import { buildSampleGame } from '@ultimate-tricki/game-core';
import { Icon, Avatar, AccountAvatar, Stat, EmptyState, LoadFailed } from '@/components/ui';
import { errorKeyOf } from '@/utils/errorMessage';
import { MetaBoard } from '@/components/game/MetaBoard';
import { AppPromo } from '@/components/home/AppPromo';
import { useAuthSession } from '@/hooks/useAuthSession';
import { usePlayNow } from '@/hooks/usePlayNow';
import { useFormat } from '@/hooks/useFormat';
import { useBotName } from '@/hooks/useBotName';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import type { RemoteMatch } from '@/types/match.types';

const SAMPLE_GAME = buildSampleGame();

function resolveResult(match: RemoteMatch, myId: string | undefined): 'win' | 'loss' | 'draw' {
  // An abandoned match has no winner, so it is nobody's defeat.
  if (match.result === 'draw' || match.result === 'abandoned') return 'draw';
  const iAmX = match.playerXId === myId;
  if (match.result === 'x_wins') return iAmX ? 'win' : 'loss';
  return iAmX ? 'loss' : 'win';
}

function resolveOpponent(match: RemoteMatch, myId: string | undefined): string {
  const iAmX = match.playerXId === myId;
  return iAmX ? match.playerOName : match.playerXName;
}

export default function HomePage(): React.ReactElement {
  const { t } = useTranslation();
  const format = useFormat();
  const playerName = useBotName();
  const { session, configured } = useAuthSession();
  const playNow = usePlayNow();
  const { profile, stats, globalRanking, recentMatches, weeklyPlaySeconds, loading, error, statsError, retry: retryLoad, rankingStatus } = useCurrentUser();

  const signedIn = configured && !!session;
  const displayName = profile?.username ?? t('auth.player');
  const eloDisplay = profile ? format.number(profile.rating) : '—';
  const winsDisplay = stats ? String(stats.wins) : '—';
  const winrate = stats && stats.totalMatches > 0 ? Math.round((stats.wins / stats.totalMatches) * 100) : null;
  const winrateSub = winrate !== null ? t('home.stats.winrate', { percent: format.percent(winrate / 100) }) : t('home.stats.noMatches');
  const streakDisplay = stats ? String(stats.winStreak) : '—';
  const streakSub = stats ? t('home.stats.winStreak', { count: stats.winStreak }) : '';
  const totalTimeDisplay = stats ? format.duration(Math.floor(weeklyPlaySeconds / 60) * 60) : '—';
  const lastMatchText = stats?.lastMatchAt
    ? t('home.lastMatch', { time: format.relative(stats.lastMatchAt) })
    : signedIn
      ? t('home.noMatchesYet')
      : t('home.signInToTrack');

  const last = recentMatches[0];
  const lastChange = last && (last.playerXId === profile?.id ? last.ratingChangeX : last.ratingChangeO);
  // A match saved without a rating change must not read "undefined last match".
  const eloSub = typeof lastChange === 'number'
    ? t('home.stats.lastMatchRating', { change: `${lastChange >= 0 ? '+' : ''}${format.number(lastChange)}` })
    : t('home.stats.currentRating');

  const showLoading = signedIn && loading;

  return (
    <div className="fade-in page-pad home-view">
      <div
        className="home-hero"
        style={{
          background: `
            radial-gradient(800px 220px at 20% 0%, rgba(59,130,246,.16), transparent 60%),
            radial-gradient(600px 180px at 90% 100%, rgba(139,92,246,.14), transparent 60%),
            linear-gradient(180deg, var(--card), var(--surface-2))
          `,
          border: '1px solid var(--border)',
          borderRadius: 'var(--r-xl)',
          marginBottom: 22,
        }}
      >
        <div>
          <div className="t-tag" style={{ marginBottom: 10 }}>{signedIn ? t('home.welcomeBack') : t('home.tagline')}</div>
          <h1 className="t-display" style={{ marginBottom: 6 }}>
            {signedIn ? <Trans i18nKey="home.greeting" values={{ name: displayName }} components={{ name: <span style={{ color: 'var(--blue-text)' }} /> }} /> : t('home.choosePrompt')}
          </h1>
          <div className="muted home-last" style={{ fontSize: 14, marginBottom: 18, maxWidth: 540 }}>{lastMatchText}</div>
          <div className="row wrap home-actions" style={{ gap: 10 }}>
            <button className="btn primary lg" onClick={playNow}>
              <Icon name="play" size={16} /> {t('home.playNow')}
            </button>
            <Link href="/create" className="btn lg">
              <Icon name="plus" size={16} /> {t('nav.createGame')}
            </Link>
            <Link href="/join" className="btn lg ghost">
              <Icon name="users" size={16} /> {t('home.joinRoom')}
            </Link>
          </div>
        </div>
        <div className="home-hero-board">
          <MetaBoard game={SAMPLE_GAME} size={150} blueColor="var(--blue)" redColor="var(--red)" />
          <div className="t-cap">{t('home.boardTagline')}</div>
        </div>
      </div>

      <AppPromo />

      <div className="grid-4 home-stats" style={{ gap: 12, marginBottom: 22 }}>
        {showLoading ? (
          <>
            <Stat label={t('home.stats.elo')} value="…" sub={t('home.stats.loading')} accent="var(--text)" />
            <Stat label={t('home.stats.wins')} value="…" sub={t('home.stats.loading')} accent="var(--green-text)" />
            <Stat label={t('home.stats.streak')} value="…" sub={t('home.stats.loading')} accent="var(--blue-text)" />
            <Stat label={t('home.stats.totalTime')} value="…" sub={t('home.stats.thisWeek')} />
          </>
        ) : signedIn && stats === null && statsError ? (
          <>
            <Stat label={t('home.stats.elo')} value={eloDisplay} sub={eloSub} accent="var(--text)" />
            <div className="home-stats-failed"><LoadFailed error={statsError} onRetry={retryLoad} compact /></div>
          </>
        ) : (
          <>
            <Stat label={t('home.stats.elo')} value={eloDisplay} sub={eloSub} accent="var(--text)" />
            <Stat label={t('home.stats.wins')} value={winsDisplay} sub={winrateSub} accent="var(--green-text)" />
            <Stat label={t('home.stats.streak')} value={streakDisplay} sub={streakSub} accent="var(--blue-text)" />
            <Stat label={t('home.stats.totalTime')} value={totalTimeDisplay} sub={t('home.stats.thisWeek')} />
          </>
        )}
      </div>

      <div className="home-columns">
        <div className="card" style={{ padding: 20 }}>
          <div className="row" style={{ marginBottom: 14 }}>
            <div className="t-h2">{t('home.recentMatches')}</div>
            <div className="spacer" />
            <Link href="/history" className="btn sm ghost">
              {t('home.viewAll')} <Icon name="chev-r" size={14} />
            </Link>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {showLoading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <div key={i} style={{ height: 48, borderRadius: 8, background: 'var(--surface-2)', border: '1px solid var(--border)', opacity: 0.5 }} />
              ))
            ) : !signedIn ? (
              <div className="muted" style={{ fontSize: 13, padding: '12px 0', textAlign: 'center' }}>
                {t('home.signInToSeeMatches')}
              </div>
            ) : recentMatches.length === 0 && error ? (
              <LoadFailed error={errorKeyOf(error)} onRetry={retryLoad} compact />
            ) : recentMatches.length === 0 ? (
              <EmptyState compact kind="replays" headingLevel={2} testId="empty-recent" title={t('empty.recent.title')} body={t('empty.recent.body')}
                actions={[{ label: t('empty.recent.play'), onClick: playNow, primary: true }]} />
            ) : (
              recentMatches.map((match) => {
                const result = resolveResult(match, profile?.id);
                const opponent = playerName(resolveOpponent(match, profile?.id));
                return (
                  <div
                    key={match.id}
                    className="home-match-row"
                    style={{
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
                        background: result === 'win' ? 'var(--green)' : result === 'loss' ? 'var(--danger)' : 'var(--text-3)',
                      }}
                    />
                    <div className="row" style={{ gap: 10, minWidth: 0 }}>
                      <AccountAvatar name={opponent} userId={match.mode === 'ai' ? null : match.playerXId === profile?.id ? match.playerOId : match.playerXId} size={28} gradient={match.mode === 'ai' ? 'linear-gradient(140deg, #52525B, #27272A)' : undefined} />
                      <div style={{ minWidth: 0 }}>
                        <div className="ellipsis" style={{ fontWeight: 600, fontSize: 13 }}>{t('replays.vs', { name: opponent })}</div>
                        <div className="t-cap">{format.relative(match.createdAt)}</div>
                      </div>
                    </div>
                    <span className={`chip ${result === 'win' ? 'green' : result === 'loss' ? 'red' : ''}`}>
                      {result === 'win' ? t('game.victory') : result === 'loss' ? t('game.defeat') : t('game.draw')}
                    </span>
                    <div className="t-cap t-mono row-sub">{t('home.movesCount', { count: match.totalMoves })}</div>
                    <div className="t-cap t-mono row-sub">{format.duration(match.durationSeconds)}</div>
                    <div className="row" style={{ gap: 4 }}>
                      <Link href={`/replays/${match.id}`} className="btn sm ghost" title={t('replays.viewReplay')} aria-label={`${t('replays.viewReplay')} ${t('replays.vs', { name: opponent })}`}>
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
            <div className="t-h2">{t('nav.ranking')}</div>
            <div className="spacer" />
            <Link href="/ranking" className="chip" style={{ textDecoration: 'none' }}>
              <Icon name="globe" size={11} /> {t('home.global')}
            </Link>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            {globalRanking.length === 0 && rankingStatus === 'error' ? (
              <LoadFailed error="errors.generic" onRetry={retryLoad} compact />
            ) : globalRanking.length === 0 && rankingStatus === 'ready' ? (
              <EmptyState compact kind="friends" headingLevel={2} testId="empty-home-ranking" title={t('empty.ranking.title')} body={t('empty.ranking.body')} />
            ) : globalRanking.length === 0 ? (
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
                      gridTemplateColumns: '24px 28px minmax(0, 1fr) auto auto',
                      gap: 12,
                      alignItems: 'center',
                      padding: '8px 10px',
                      borderRadius: 6,
                      background: isMe ? 'rgba(59,130,246,.10)' : 'transparent',
                      border: isMe ? '1px solid rgba(59,130,246,.3)' : '1px solid transparent',
                    }}
                  >
                    <div className="t-mono dim" style={{ fontSize: 12, textAlign: 'center' }}>#{entry.rank}</div>
                    <Avatar name={entry.profile.username} userId={entry.profile.id} avatarUrl={entry.profile.avatarUrl} size={24} status={isMe ? 'online' : undefined} />
                    <div className="ellipsis" style={{ fontWeight: isMe ? 700 : 500, fontSize: 13 }}>{entry.profile.username}</div>
                    <div className="t-mono" style={{ fontSize: 12, color: 'var(--text-2)' }}>{format.number(entry.profile.rating)}</div>
                    <div className="t-mono" style={{ fontSize: 11, color: 'var(--green-text)' }}>{t('home.rankWins', { count: entry.stats.wins })}</div>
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
