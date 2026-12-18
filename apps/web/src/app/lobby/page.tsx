'use client';

// Mirrors apps/desktop/src/pages/LobbyPage.tsx (ViewLobby): the signature
// ping-pong idle animation when no room is active, then room code / players /
// ready-start / chat once one is. Like desktop, hands off to the dedicated
// match view (/play) once phase becomes 'playing'.

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useNetworkStore } from '@/stores/network.store';
import { useOnlineGame } from '@/hooks/useOnlineGame';
import { LobbyChat } from '@/components/lobby/LobbyChat';
import { LobbyFailed } from '@/components/lobby/LobbyFailed';
import { LobbyHeader } from '@/components/lobby/LobbyHeader';
import { LobbyIdle } from '@/components/lobby/LobbyIdle';
import { LobbyPlayers } from '@/components/lobby/LobbyPlayers';

export default function LobbyPage(): React.ReactElement | null {
  const router = useRouter();
  const { roomCode, phase, status, failure } = useNetworkStore();
  const { sendReady, sendStartGame, sendChat, retryConnection, cleanupRoom, reset } = useOnlineGame(() => router.push('/play'));
  const online = status === 'connected';

  useEffect(() => {
    if (phase === 'playing') router.push('/play');
  }, [phase, router]);

  const leaveTo = (href: string): void => {
    cleanupRoom();
    reset();
    router.push(href);
  };

  // Active match now lives at /play (see the redirect effect above) — mirrors
  // desktop's LobbyPage navigating to GamePage once phase becomes 'playing'.
  if (phase === 'playing') return null;
  if (roomCode === null) return <LobbyIdle />;

  if (failure !== null) {
    return (
      <LobbyFailed
        reason={failure}
        roomCode={roomCode}
        onRetry={retryConnection}
        onLeave={() => leaveTo(failure === 'no_host' ? '/join' : '/')}
      />
    );
  }

  return (
    <div className="fade-in" style={{ padding: 28, display: 'grid', gridTemplateColumns: '1fr 320px', gap: 20, height: '100%', overflow: 'hidden' }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16, overflow: 'auto', minHeight: 0 }}>
        <LobbyHeader online={online} onReady={sendReady} onStart={sendStartGame} onLeave={() => leaveTo('/')} />
        <LobbyPlayers />
      </div>
      <LobbyChat online={online} onSend={sendChat} />
    </div>
  );
}
