import React from 'react';
import { useTranslation } from 'react-i18next';
import { Icon, AccountAvatar, LoadFailed, EmptyState } from '../components/ui';
import type { ScreenName } from '@ultimate-tricki/types';
import { useMatchHistory } from '@/hooks/useMatchHistory';
import { useUserStore } from '@/stores/userStore';
import { useFormat } from '@/hooks/useFormat';
import { usePlayerName } from '@/hooks/usePlayerName';
import type { RemoteMatch, MatchResult, MatchMode } from '@/types/match.types';

interface ViewHistoryProps {
  navigate: (screen: ScreenName) => void;
  blueColor: string;
  redColor: string;
  onSelectReplay: (match: RemoteMatch) => void;
}

type LocalResult = 'win' | 'loss' | 'draw';

function toLocalResult(result: MatchResult, userId: string, match: RemoteMatch): LocalResult {
  if (result === 'draw' || result === 'abandoned') return 'draw';
  const userIsX = match.playerXId === userId;
  if (result === 'x_wins') return userIsX ? 'win' : 'loss';
  return userIsX ? 'loss' : 'win';
}

const RESULT_CHIP: Record<LocalResult, string> = {
  win:  'chip green',
  loss: 'chip red',
  draw: 'chip',
};

const RESULT_KEY: Record<LocalResult, string> = {
  win:  'game.victory',
  loss: 'game.defeat',
  draw: 'game.draw',
};

const MODE_KEY: Record<MatchMode, string> = {
  online: 'history.modes.online',
  ai:     'history.modes.ai',
  local:  'history.modes.local',
};

/** Which group of the list a date belongs to: a key for the recent ones, the date otherwise. */
function dateGroup(iso: string, format: ReturnType<typeof useFormat>): string {
  const date  = new Date(iso);
  const today = new Date();
  const diff  = today.setHours(0, 0, 0, 0) - date.setHours(0, 0, 0, 0);
  const days  = Math.floor(diff / 86_400_000);
  if (days === 0) return 'history.groups.today';
  if (days === 1) return 'history.groups.yesterday';
  if (days < 7)  return 'history.groups.thisWeek';
  return format.date(iso, 'long');
}

interface MatchRowProps {
  match: RemoteMatch;
  userId: string;
  onReplay: () => void;
}

function MatchRow({ match, userId, onReplay }: MatchRowProps): React.ReactElement {
  const { t } = useTranslation();
  const format = useFormat();
  const playerName = usePlayerName();
  const isAI        = match.mode === 'ai';
  const opponentName = playerName(match.playerXId === userId ? match.playerOName : match.playerXName);
  const localResult  = toLocalResult(match.result, userId, match);
  const eloChange    = match.playerXId === userId ? match.ratingChangeX : match.ratingChangeO;
  const eloColor     =
    eloChange > 0 ? 'var(--green-text)' : eloChange < 0 ? 'var(--danger-text)' : 'var(--text-3)';

  return (
    <div style={{
      display: 'grid',
      gridTemplateColumns: '8px 32px 1fr 110px 90px 120px 100px 90px',
      gap: 12,
      padding: '11px 14px 11px 0',
      alignItems: 'center',
      borderBottom: '1px solid var(--border)',
      fontSize: 13,
    }}>
      <div style={{
        width: 4, height: 28, marginLeft: 14,
        background:
          localResult === 'win'  ? 'var(--green)' :
          localResult === 'loss' ? 'var(--danger)'   : 'var(--text-3)',
        borderRadius: 2,
      }} />

      <AccountAvatar
        name={opponentName}
        userId={isAI ? null : match.playerXId === userId ? match.playerOId : match.playerXId}
        size={26}
        gradient={isAI ? 'linear-gradient(140deg,#52525B,#27272A)' : undefined}
      />

      <div>
        <div style={{ fontWeight: 600 }}>{t('replays.vs', { name: opponentName })}</div>
        <div className="t-cap t-mono">{format.date(match.endedAt)}</div>
      </div>

      <span className={RESULT_CHIP[localResult]}>
        {t(RESULT_KEY[localResult])}
      </span>

      <div className="t-cap t-mono">{t(MODE_KEY[match.mode])}</div>

      <div className="t-cap t-mono" style={{ whiteSpace: 'nowrap' }}>{t('home.movesCount', { count: match.totalMoves })}</div>

      <div className="t-cap t-mono" style={{ whiteSpace: 'nowrap' }}>{format.duration(match.durationSeconds)}</div>

      <div className="row" style={{ gap: 4, justifyContent: 'flex-end' }}>
        {!isAI && typeof eloChange === 'number' && (
          <div className="t-mono" style={{ fontSize: 12, color: eloColor, fontWeight: 600, marginRight: 6 }}>
            {eloChange > 0 ? '+' : ''}{format.number(eloChange)}
          </div>
        )}
        <button className="btn sm ghost" aria-label={t('a11y.viewReplay', { opponent: opponentName })} onClick={onReplay}>
          <Icon name="replay" size={13} />
        </button>
      </div>
    </div>
  );
}

export function ViewHistory({ navigate, blueColor: _blueColor, redColor: _redColor, onSelectReplay }: ViewHistoryProps): React.ReactElement {
  const { t } = useTranslation();
  const format = useFormat();
  const { matches, loading, error, refresh } = useMatchHistory();
  const session = useUserStore((s) => s.session);
  const userId  = session?.userId ?? '';

  const grouped: Array<{ label: string; match: RemoteMatch }> = matches.map((m) => ({
    label: dateGroup(m.endedAt, format),
    match: m,
  }));

  return (
    <div className="fade-in" style={{ padding: 28, overflow: 'auto', height: '100%' }}>
      <div className="row" style={{ marginBottom: 16 }}>
        <div style={{ marginBottom: 24 }}>
          <button className="btn ghost sm" onClick={() => navigate('home')}>
            <Icon name="arrow-l" size={14} /> {t('nav.home')}
          </button>
          <h1 className="t-h1" style={{ marginTop: 12 }}>{t('history.title')}</h1>
          <div className="muted" style={{ fontSize: 13 }}>
            {loading
              ? t('history.loadingMatches')
              : t('history.count', { count: matches.length })}
          </div>
        </div>
        <div className="spacer" />
        <button className="btn" disabled title={t('profile.comingSoon')} style={{ opacity: 0.5, cursor: 'not-allowed' }}>
          <Icon name="database" size={14} /> {t('history.exportPgn')}
        </button>
      </div>

      {error && <LoadFailed error={error} onRetry={refresh} compact={matches.length > 0} />}

      {loading && matches.length === 0 && (
        <div className="t-cap" role="status" style={{ textAlign: 'center', padding: 48 }}>
          {t('history.loading')}
        </div>
      )}

      {!loading && !error && matches.length === 0 && (
        <EmptyState
          kind="replays"
          title={t('empty.history.title')}
          body={t('empty.history.body')}
          testId="empty-history"
          actions={[{ label: t('empty.history.play'), onClick: () => navigate('game'), primary: true }]}
        />
      )}

      {matches.length > 0 && (
        <div className="card" style={{ overflow: 'hidden' }}>
          {grouped.map((item, i) => {
            const isNewGroup = i === 0 || grouped[i - 1].label !== item.label;
            return (
              <React.Fragment key={item.match.id}>
                {isNewGroup && (
                  <div style={{
                    padding: '8px 16px',
                    background: 'var(--surface-2)',
                    borderBottom: '1px solid var(--border)',
                  }}>
                    <span className="t-tag">{item.label.startsWith('history.') ? t(item.label) : item.label}</span>
                  </div>
                )}
                <MatchRow
                  match={item.match}
                  userId={userId}
                  onReplay={() => onSelectReplay(item.match)}
                />
              </React.Fragment>
            );
          })}
        </div>
      )}
    </div>
  );
}
