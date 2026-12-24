import React from 'react';
import { useTranslation } from 'react-i18next';
import type { ChatCode } from '@ultimate-tricki/game-core';
import type { MoveHistory } from '@ultimate-tricki/types';
import { ChatFeed } from '@/components/chat/ChatFeed';
import { TabList, TabPanel } from '@/components/ui';
import { useNetworkStore } from '@/stores/network.store';
import type { GameMode } from '@/utils/matchStatus';
import { MoveList } from './MoveList';

type PanelTab = 'chat' | 'moves';

interface GameSidePanelProps {
  history: MoveHistory[];
  mode: GameMode;
  onSendChat?: (code: ChatCode) => void;
}

/** The moves of the match and, online, the chat with the rival. */
export function GameSidePanel({ history, mode, onSendChat }: GameSidePanelProps): React.ReactElement {
  const { t } = useTranslation();
  const status = useNetworkStore((s) => s.status);
  const canChat = mode === 'online' && onSendChat !== undefined;
  const [chosen, setChosen] = React.useState<PanelTab>('chat');
  const tab = canChat ? chosen : 'moves';
  const moves = { key: 'moves', label: t('play.movesTitle', { count: history.length }) } as const;
  return (
    <div className="card match-detail">
      <TabList<PanelTab>
        id="match"
        label={t('a11y.matchPanel')}
        tabs={canChat ? [{ key: 'chat', label: t('play.tabChat') }, moves] : [moves]}
        value={tab}
        onChange={setChosen}
        className="match-tabs"
        tabClassName={(on) => `folder-tab${on ? ' active' : ''}`}
      />
      <TabPanel id="match" value={tab} className="match-tab-panel">
        {tab === 'chat' && onSendChat ? <ChatFeed status={status} onSend={onSendChat} /> : <MoveList history={history} />}
      </TabPanel>
    </div>
  );
}
