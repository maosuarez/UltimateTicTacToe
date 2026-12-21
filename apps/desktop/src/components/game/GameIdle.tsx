import React from 'react';
import { useTranslation } from 'react-i18next';
import type { ScreenName } from '@ultimate-tricki/types';

const GRID_LINES = [[32, 4, 32, 92], [64, 4, 64, 92], [4, 32, 92, 32], [4, 64, 92, 64]] as const;

/** Shown when no game is in progress. */
export function GameIdle({ navigate }: { navigate: (screen: ScreenName) => void }): React.ReactElement {
  const { t } = useTranslation();
  const idleKeyframes = `
    @keyframes idle-float {
      0%, 100% { transform: translateY(0px); }
      50%       { transform: translateY(-6px); }
    }
    @keyframes line-draw {
      to { stroke-dashoffset: 0; }
    }
    @keyframes cell-appear {
      0%   { opacity: 0; transform: scale(0.4); }
      60%  { opacity: 1; transform: scale(1.15); }
      100% { opacity: 1; transform: scale(1); }
    }
    @media (prefers-reduced-motion: reduce) {
      .idle-board-wrap * { animation: none !important; }
    }
  `;

  const LINE_LEN = 86;
  const LINE_DUR = 0.55;
  const LINE_STAGGER = 0.18;

  return (
    <div className="fade-in game-grid" style={{ gap: 14, padding: 14, height: '100%', overflow: 'hidden' }}>
      <style dangerouslySetInnerHTML={{ __html: idleKeyframes }} />
      <div className="game-panel-left" />
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: 0 }}>
        <div className="card" style={{ padding: '44px 40px 40px', textAlign: 'center', maxWidth: 420 }}>

          {/* Animated mini Ultimate TTT board */}
          <div
            className="idle-board-wrap"
            style={{
              display: 'inline-block',
              marginBottom: 24,
              animation: 'idle-float 3.6s ease-in-out infinite',
              animationDelay: `${LINE_DUR + LINE_STAGGER * 3 + 0.4}s`,
            }}
          >
            <svg
              width={96}
              height={96}
              viewBox="0 0 96 96"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
            >
              {GRID_LINES.map(([x1, y1, x2, y2], i) => (
                <line
                  key={i}
                  x1={x1} y1={y1} x2={x2} y2={y2}
                  stroke="var(--border-hi)"
                  strokeWidth={1.5}
                  strokeLinecap="round"
                  strokeDasharray={LINE_LEN}
                  strokeDashoffset={LINE_LEN}
                  style={{
                    animation: `line-draw ${LINE_DUR}s cubic-bezier(.22,.61,.36,1) forwards`,
                    animationDelay: `${LINE_STAGGER * i}s`,
                  }}
                />
              ))}

              <g
                style={{
                  opacity: 0,
                  transformOrigin: '16px 16px',
                  animation: `cell-appear 0.4s cubic-bezier(.22,.61,.36,1) forwards`,
                  animationDelay: `${LINE_DUR + LINE_STAGGER * 3 + 0.05}s`,
                }}
              >
                <line x1={9} y1={9} x2={23} y2={23} stroke="var(--blue)" strokeWidth={2.2} strokeLinecap="round" />
                <line x1={23} y1={9} x2={9} y2={23} stroke="var(--blue)" strokeWidth={2.2} strokeLinecap="round" />
              </g>

              <circle
                cx={48}
                cy={48}
                r={9}
                stroke="var(--red)"
                strokeWidth={2.2}
                fill="none"
                style={{
                  opacity: 0,
                  transformOrigin: '48px 48px',
                  animation: `cell-appear 0.4s cubic-bezier(.22,.61,.36,1) forwards`,
                  animationDelay: `${LINE_DUR + LINE_STAGGER * 3 + 0.2}s`,
                }}
              />

              <g
                style={{
                  opacity: 0,
                  transformOrigin: '80px 80px',
                  animation: `cell-appear 0.4s cubic-bezier(.22,.61,.36,1) forwards`,
                  animationDelay: `${LINE_DUR + LINE_STAGGER * 3 + 0.35}s`,
                }}
              >
                <line x1={73} y1={73} x2={87} y2={87} stroke="var(--blue)" strokeWidth={2.2} strokeLinecap="round" />
                <line x1={87} y1={73} x2={73} y2={87} stroke="var(--blue)" strokeWidth={2.2} strokeLinecap="round" />
              </g>
            </svg>
          </div>

          <h1 className="t-h2" style={{ marginBottom: 8 }}>{t('play.idleTitle')}</h1>
          <div className="t-cap" style={{ marginBottom: 24 }}>
            {t('play.idleBody')}
          </div>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'center' }}>
            <button className="btn primary" onClick={() => navigate('create')}>{t('nav.createGame')}</button>
            <button className="btn ghost" onClick={() => navigate('join')}>{t('nav.joinGame')}</button>
          </div>
        </div>
      </div>
      <div className="game-panel-right" />
    </div>
  );
}
