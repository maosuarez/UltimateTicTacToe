import React from 'react';
import { useTranslation } from 'react-i18next';
import type { MoveHistory } from '@ultimate-tricki/types';
import { TabList, TabPanel } from '@/components/ui';

interface MovePair {
  n: number;
  X: MoveHistory | null;
  O: MoveHistory | null;
}

type PanelTab = 'Events' | 'Moves';

const TABS: { key: PanelTab; label: string }[] = [
  { key: 'Events', label: 'Events' },
  { key: 'Moves', label: 'Moves' },
];

function pairMoves(history: MoveHistory[]): MovePair[] {
  const pairs: MovePair[] = [];
  let i = 0;
  let n = Math.floor((history[0]?.n ?? 1) / 2);
  while (i < history.length) {
    const x = history[i].by === 'X' ? history[i] : null;
    let o: MoveHistory | null = null;
    if (x) {
      i++;
      if (history[i] && history[i].by === 'O') { o = history[i]; i++; }
    } else {
      o = history[i]; i++;
    }
    n++;
    pairs.push({ n, X: x, O: o });
  }
  return pairs.slice(-12);
}

function moveStr(m: MoveHistory): string {
  const sbLabels = ['A','B','C','D','E','F','G','H','I'];
  return `${sbLabels[m.sb]}${m.cell + 1}`;
}

interface GameSidePanelProps {
  history: MoveHistory[];
  mode: 'local' | 'ai' | 'online' | 'custom_agent';
}

/** Moves and events of the match, on tabs. */
export function GameSidePanel({ history, mode }: GameSidePanelProps): React.ReactElement {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = React.useState<PanelTab>('Moves');

  return (
    <div className="game-panel-right" style={{ display: 'flex', flexDirection: 'column', gap: 12, minHeight: 0 }}>
      <TabList
        id="match"
        label={t('a11y.matchPanel')}
        tabs={TABS}
        value={activeTab}
        onChange={setActiveTab}
        className="card"
        style={{ padding: 4, display: 'flex', gap: 2 }}
        tabClassName={(on) => `seg-tab${on ? ' active' : ''}`}
      />

      <TabPanel id="match" value={activeTab} className="card" style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, overflow: 'hidden' }}>
        {activeTab === 'Moves' && (
          <>
            <div className="row" style={{ padding: '10px 14px 8px', borderBottom: '1px solid var(--border)' }}>
              <div className="t-tag">Moves · {history.length}</div>
              <div className="spacer" />
              <span className="chip">turn {history.length}</span>
            </div>
            <div style={{
              flex: 1, overflow: 'auto', padding: '10px 14px',
              display: 'grid', gridTemplateColumns: 'auto 1fr 1fr',
              rowGap: 3, fontSize: 12, fontFamily: 'var(--font-mono)',
              alignContent: 'start',
            }}>
              {pairMoves(history).map((pair, i) => (
                <React.Fragment key={i}>
                  <div style={{ color: 'var(--text-3)', padding: '2px 8px 2px 0' }}>{pair.n}.</div>
                  <div style={{ color: 'var(--blue-text)', padding: '2px 8px' }}>{pair.X ? moveStr(pair.X) : '—'}</div>
                  <div style={{ color: 'var(--red-text)', padding: '2px 8px' }}>{pair.O ? moveStr(pair.O) : '—'}</div>
                </React.Fragment>
              ))}
            </div>
          </>
        )}

        {activeTab === 'Events' && (
          <div style={{ flex: 1, overflow: 'auto', padding: 14, display: 'flex', flexDirection: 'column', gap: 8, minHeight: 0 }}>
            <div className="t-cap" style={{ textAlign: 'center', padding: '4px 0' }}>
              {mode === 'online' ? 'Game started · Online' : mode === 'local' ? 'Game started · Local' : 'Game started · Against the AI'}
            </div>
          </div>
        )}
      </TabPanel>
    </div>
  );
}
