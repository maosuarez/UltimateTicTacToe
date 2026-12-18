import { useState } from 'react';
import { useGameStore } from '@/stores/gameStore';
import { MatchChat } from './MatchChat';
import { MoveList } from './MoveList';

/** Right column of the match screen: move history and events. */
export function HistoryPanel({ onSendChat }: { onSendChat: (text: string) => void }): React.ReactElement {
  const { game, mode } = useGameStore();
  const [activeTab, setActiveTab] = useState<'Events' | 'Moves'>('Moves');

  return (
    <div className="game-panel-right" style={{ display: 'flex', flexDirection: 'column', gap: 12, minHeight: 0 }}>
      <div className="card" style={{ padding: 4, display: 'flex', gap: 2 }}>
        {(['Events', 'Moves'] as const).map((t) => (
          <div key={t} onClick={() => setActiveTab(t)} style={{
            flex: 1, padding: '7px 0', textAlign: 'center', fontSize: 12, fontWeight: 600, borderRadius: 6,
            background: activeTab === t ? 'var(--card-hi)' : 'transparent',
            color: activeTab === t ? 'var(--text)' : 'var(--text-3)', cursor: 'pointer',
          }}>{t}</div>
        ))}
      </div>

      <div className="card" style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, overflow: 'hidden' }}>
        {activeTab === 'Moves' && <MoveList history={game.history} />}

        {activeTab === 'Events' && (
          mode === 'online' ? <MatchChat onSend={onSendChat} /> : (
            <div style={{ flex: 1, overflow: 'auto', padding: 14 }}>
              <div className="t-cap" style={{ textAlign: 'center', padding: '4px 0' }}>Game started · Local mode</div>
            </div>
          )
        )}
      </div>
    </div>
  );
}
