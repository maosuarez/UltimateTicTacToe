'use client';

import React from 'react';
import { useTranslation } from 'react-i18next';
import type { ChatCode } from '@ultimate-tricki/game-core';
import { ChatFeed } from '@/components/chat/ChatFeed';
import { connectionChip } from '@/components/lobby/ConnectionChip';
import type { ConnectionStatus } from '@/types/network.types';

interface LobbyChatProps {
  status: ConnectionStatus;
  onSend: (code: ChatCode) => void;
}

/** The room's chat: system lines, messages and the faces and phrases to send. */
export function LobbyChat({ status, onSend }: LobbyChatProps): React.ReactElement {
  const { t } = useTranslation();
  const chip = connectionChip(status);
  return (
    <div className="card lobby-chat" style={{ display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
      <div className="row" style={{ padding: '14px 14px 8px' }}>
        <div className="t-h3">{t('lobby.roomChat')}</div>
        <div className="spacer"/>
        <span className={`chip ${chip.tone}`}>{t(chip.labelKey).toLowerCase()}</span>
      </div>
      <ChatFeed status={status} onSend={onSend} />
    </div>
  );
}
