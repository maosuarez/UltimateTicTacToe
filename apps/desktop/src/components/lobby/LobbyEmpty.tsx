import React from 'react';
import { useTranslation } from 'react-i18next';
import type { ScreenName } from '@ultimate-tricki/types';

const lobbyIdleKeyframes = `
    @keyframes piece-enter-l {
      from { opacity: 0; transform: translateX(-18px) scale(.7); }
      to   { opacity: 1; transform: none; }
    }
    @keyframes piece-enter-r {
      from { opacity: 0; transform: translateX(18px) scale(.7); }
      to   { opacity: 1; transform: none; }
    }
    @keyframes ping-ball {
      0%   { opacity: 1; transform: translate(0px,    0px); }
      25%  { opacity: 1; transform: translate(66px,  -32px); }
      50%  { opacity: 1; transform: translate(132px,  0px); }
      75%  { opacity: 1; transform: translate(66px,  -32px); }
      100% { opacity: 1; transform: translate(0px,    0px); }
    }
    @keyframes x-react {
      0%          { transform: scale(1.22); }
      10%         { transform: scale(1);    }
      35%, 65%    { transform: scale(.88); opacity: .5; }
      90%         { transform: scale(1);   opacity: 1; }
      100%        { transform: scale(1.22); }
    }
    @keyframes o-react {
      0%,  40%    { transform: scale(.88); opacity: .5; }
      50%         { transform: scale(1.22); opacity: 1; }
      60%         { transform: scale(1);   opacity: 1; }
      90%, 100%   { transform: scale(.88); opacity: .5; }
    }
    @media (prefers-reduced-motion: reduce) {
      .lobby-ping * { animation: none !important; }
    }
  `;

const DUR = 2.2;

interface LobbyEmptyProps {
  navigate: (screen: ScreenName) => void;
}

/** What the lobby shows when the player is not in any room. */
export function LobbyEmpty({ navigate }: LobbyEmptyProps): React.ReactElement {
  const { t } = useTranslation();
  return (
    <div className="fade-in" style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <style dangerouslySetInnerHTML={{ __html: lobbyIdleKeyframes }} />
      <div className="card" style={{ padding: '44px 40px 40px', textAlign: 'center', maxWidth: 420 }}>

        {/* X vs O ping-pong */}
        <div
          className="lobby-ping"
          style={{ position: 'relative', width: 180, height: 80, margin: '0 auto 28px' }}
        >
          <div style={{
            position: 'absolute', left: 4, top: '50%', marginTop: -20,
            width: 40, height: 40,
            animation: `piece-enter-l .4s cubic-bezier(.34,1.56,.64,1) .1s both, x-react ${DUR}s ease-in-out .9s infinite`,
          }}>
            <svg width={40} height={40} viewBox="0 0 40 40" fill="none">
              <line x1="8" y1="8" x2="32" y2="32" stroke="var(--blue,#3B82F6)" strokeWidth="3.5" strokeLinecap="round" />
              <line x1="32" y1="8" x2="8" y2="32" stroke="var(--blue,#3B82F6)" strokeWidth="3.5" strokeLinecap="round" />
            </svg>
          </div>

          <div style={{
            position: 'absolute', right: 4, top: '50%', marginTop: -20,
            width: 40, height: 40,
            animation: `piece-enter-r .4s cubic-bezier(.34,1.56,.64,1) .2s both, o-react ${DUR}s ease-in-out .9s infinite`,
          }}>
            <svg width={40} height={40} viewBox="0 0 40 40" fill="none">
              <circle cx="20" cy="20" r="12" stroke="var(--red,#EF4444)" strokeWidth="3.5" fill="none" />
            </svg>
          </div>

          <div style={{
            position: 'absolute',
            left: 19,
            top: '50%',
            marginTop: -5,
            width: 10,
            height: 10,
            borderRadius: '50%',
            background: 'var(--text-2,#A1A1AA)',
            boxShadow: '0 0 6px rgba(255,255,255,.28)',
            opacity: 0,
            animation: `ping-ball ${DUR}s cubic-bezier(.45,.05,.55,.95) .9s infinite`,
          }} />
        </div>

        <div className="t-h2" style={{ marginBottom: 8 }}>{t('lobby.noRoomTitle')}</div>
        <div className="t-cap" style={{ marginBottom: 24, color: 'var(--text-2, #A1A1AA)', maxWidth: 320, marginInline: 'auto' }}>
          Create a room and share the code with your opponent, or join an existing match to begin.
        </div>
        <div style={{ display: 'flex', gap: 10, justifyContent: 'center' }}>
          <button className="btn primary" onClick={() => navigate('create')}>Create Game</button>
          <button className="btn ghost" onClick={() => navigate('join')}>Enter Code</button>
        </div>
      </div>
    </div>
  );
}
