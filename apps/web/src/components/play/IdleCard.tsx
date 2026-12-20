import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';

const IDLE_KEYFRAMES = `
  @keyframes idle-float { 0%, 100% { transform: translateY(0px); } 50% { transform: translateY(-6px); } }
  @keyframes line-draw { to { stroke-dashoffset: 0; } }
  @keyframes cell-appear { 0% { opacity: 0; transform: scale(0.4); } 60% { opacity: 1; transform: scale(1.15); } 100% { opacity: 1; transform: scale(1); } }
  @media (prefers-reduced-motion: reduce) { .idle-board-wrap * { animation: none !important; } }
`;

const LINE_LEN = 86;
const LINE_DUR = 0.55;
const LINE_STAGGER = 0.18;

/** Shown on /play without a match. */
export function IdleCard(): React.ReactElement {
  const router = useRouter();
  const { t } = useTranslation();
  return (
    <div className="fade-in game-grid match-view">
      <style dangerouslySetInnerHTML={{ __html: IDLE_KEYFRAMES }} />
      <div className="game-panel-left" />
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: 0 }}>
        <div className="card" style={{ padding: '44px 40px 40px', textAlign: 'center', maxWidth: 420 }}>
          <div
            className="idle-board-wrap"
            style={{ display: 'inline-block', marginBottom: 24, animation: 'idle-float 3.6s ease-in-out infinite', animationDelay: `${LINE_DUR + LINE_STAGGER * 3 + 0.4}s` }}
          >
            <svg width={96} height={96} viewBox="0 0 96 96" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
              <line x1={32} y1={4} x2={32} y2={92} stroke="var(--border-hi)" strokeWidth={1.5} strokeLinecap="round"
                strokeDasharray={LINE_LEN} strokeDashoffset={LINE_LEN}
                style={{ animation: `line-draw ${LINE_DUR}s cubic-bezier(.22,.61,.36,1) forwards`, animationDelay: `${LINE_STAGGER * 0}s` }} />
              <line x1={64} y1={4} x2={64} y2={92} stroke="var(--border-hi)" strokeWidth={1.5} strokeLinecap="round"
                strokeDasharray={LINE_LEN} strokeDashoffset={LINE_LEN}
                style={{ animation: `line-draw ${LINE_DUR}s cubic-bezier(.22,.61,.36,1) forwards`, animationDelay: `${LINE_STAGGER * 1}s` }} />
              <line x1={4} y1={32} x2={92} y2={32} stroke="var(--border-hi)" strokeWidth={1.5} strokeLinecap="round"
                strokeDasharray={LINE_LEN} strokeDashoffset={LINE_LEN}
                style={{ animation: `line-draw ${LINE_DUR}s cubic-bezier(.22,.61,.36,1) forwards`, animationDelay: `${LINE_STAGGER * 2}s` }} />
              <line x1={4} y1={64} x2={92} y2={64} stroke="var(--border-hi)" strokeWidth={1.5} strokeLinecap="round"
                strokeDasharray={LINE_LEN} strokeDashoffset={LINE_LEN}
                style={{ animation: `line-draw ${LINE_DUR}s cubic-bezier(.22,.61,.36,1) forwards`, animationDelay: `${LINE_STAGGER * 3}s` }} />
              <g style={{ opacity: 0, transformOrigin: '16px 16px', animation: 'cell-appear 0.4s cubic-bezier(.22,.61,.36,1) forwards', animationDelay: `${LINE_DUR + LINE_STAGGER * 3 + 0.05}s` }}>
                <line x1={9} y1={9} x2={23} y2={23} stroke="var(--blue)" strokeWidth={2.2} strokeLinecap="round" />
                <line x1={23} y1={9} x2={9} y2={23} stroke="var(--blue)" strokeWidth={2.2} strokeLinecap="round" />
              </g>
              <circle cx={48} cy={48} r={9} stroke="var(--red)" strokeWidth={2.2} fill="none"
                style={{ opacity: 0, transformOrigin: '48px 48px', animation: 'cell-appear 0.4s cubic-bezier(.22,.61,.36,1) forwards', animationDelay: `${LINE_DUR + LINE_STAGGER * 3 + 0.2}s` }} />
              <g style={{ opacity: 0, transformOrigin: '80px 80px', animation: 'cell-appear 0.4s cubic-bezier(.22,.61,.36,1) forwards', animationDelay: `${LINE_DUR + LINE_STAGGER * 3 + 0.35}s` }}>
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
            <button className="btn primary" onClick={() => router.push('/create')}>{t('nav.createGame')}</button>
            <button className="btn ghost" onClick={() => router.push('/join')}>{t('nav.joinGame')}</button>
          </div>
        </div>
      </div>
      <div className="game-panel-right" />
    </div>
  );
}
