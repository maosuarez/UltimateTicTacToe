import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ChatCode } from '@ultimate-tricki/game-core';
import { TabList, TabPanel } from '@/components/ui';
import { useGameStore } from '@/stores/gameStore';
import { MatchChat } from './MatchChat';
import { MoveList } from './MoveList';

/** Right column of the match screen: move history and events. */
export function HistoryPanel({ onSendChat }: { onSendChat: (code: ChatCode) => void }): React.ReactElement {
  const { t } = useTranslation();
  const { game, mode } = useGameStore();
  const tabs = [{ key: 'Events', label: t('play.tabs.events') }, { key: 'Moves', label: t('play.tabs.moves') }] as const;
  const [activeTab, setActiveTab] = useState<'Events' | 'Moves'>('Moves');

  return (
    <div className="game-panel-right" style={{ display: 'flex', flexDirection: 'column', gap: 12, minHeight: 0 }}>
      <TabList
        id="match-history"
        label={t('play.historyLabel')}
        className="card"
        style={{ padding: 4, display: 'flex', gap: 2 }}
        tabs={tabs}
        value={activeTab}
        onChange={setActiveTab}
        tabClassName={(selected) => `seg-tab${selected ? ' active' : ''}`}
      />

      <TabPanel id="match-history" value={activeTab} className="card" style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, overflow: 'hidden' }}>
        {activeTab === 'Moves' && <MoveList history={game.history} />}

        {activeTab === 'Events' && (
          mode === 'online' ? <MatchChat onSend={onSendChat} /> : (
            <div style={{ flex: 1, overflow: 'auto', padding: 14 }}>
              <div className="t-cap" style={{ textAlign: 'center', padding: '4px 0' }}>{t('play.gameStarted')}</div>
            </div>
          )
        )}
      </TabPanel>
    </div>
  );
}
