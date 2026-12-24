'use client';

// Mirrors apps/desktop/src/pages/LobbyPage.tsx (ViewLobby): the signature
// ping-pong idle animation when no room is active, then room code / players /
// ready-start / chat once one is. Like desktop, hands off to the dedicated
// match view (/play) once phase becomes 'playing'.

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useNetworkStore } from '@/stores/network.store';
import { useChallengeStore } from '@/stores/challenge.store';
import { useChallengeRoom } from '@/hooks/useChallengeRoom';
import { useOnlineGame } from '@/hooks/useOnlineGame';
import { usePlayerIdentity } from '@/hooks/usePlayerName';
import { useQuickMatch } from '@/hooks/useQuickMatch';
import { ChallengeWaiting } from '@/components/challenge/ChallengeWaiting';
import { LobbyChat } from '@/components/lobby/LobbyChat';
import { LobbyFailed } from '@/components/lobby/LobbyFailed';
import { LobbyHeader } from '@/components/lobby/LobbyHeader';
import { LobbyIdle } from '@/components/lobby/LobbyIdle';
import { LobbyPlayers } from '@/components/lobby/LobbyPlayers';
import { LobbySettings } from '@/components/lobby/LobbySettings';

export default function LobbyPage(): React.ReactElement | null {
  const router = useRouter();
  const { roomCode, phase, status, failure, autoStart } = useNetworkStore();
  const challenging = useChallengeStore((s) => s.outgoing !== null || s.joining !== null);
  const identity = usePlayerIdentity();
  const { createRoom, joinRoom, sendReady, sendStartGame, sendChat, retryConnection, cleanupRoom, reset } = useOnlineGame(() => router.push('/play'));
  // Goes on looking for a rival when the host of a listed room is gone.
  useQuickMatch({ createRoom, joinRoom, reset });
  const online = status === 'connected';

  useEffect(() => {
    // Read again: leaving /play for a challenge closes the finished match in this same step.
    if (phase === 'playing' && useNetworkStore.getState().phase === 'playing') router.push('/play');
  }, [phase, router]);

  const leaveTo = (href: string): void => {
    cleanupRoom();
    reset();
    router.push(href);
  };

  const leaveRoom = (): void => { if (useNetworkStore.getState().roomCode !== null) { cleanupRoom(); reset(); } };
  useChallengeRoom(identity.status === 'ready' ? identity.name : null, { createRoom, joinRoom, leaveRoom });
  const leaveChallenge = (): void => {
    useChallengeStore.getState().withdraw();
    leaveTo('/friends');
  };
  // Nobody is in the room to start the match when the page is left, so the challenge ends with it.
  useEffect(() => () => {
    const { outgoing, withdraw } = useChallengeStore.getState();
    if (outgoing === null || outgoing.phase === 'opening' || useNetworkStore.getState().phase === 'playing') return;
    withdraw();
    reset();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Active match now lives at /play (see the redirect effect above) — mirrors
  // desktop's LobbyPage navigating to GamePage once phase becomes 'playing'.
  if (phase === 'playing') return null;
  if (roomCode === null) return challenging ? <ChallengeWaiting onLeave={leaveChallenge} /> : <LobbyIdle />;

  if (failure !== null) {
    return (
      <LobbyFailed
        reason={failure}
        roomCode={roomCode}
        onRetry={retryConnection}
        onLeave={autoStart ? leaveChallenge : () => leaveTo(failure === 'no_host' ? '/join' : '/')}
      />
    );
  }

  if (autoStart) return <ChallengeWaiting onLeave={leaveChallenge} />;

  return (
    <div className="fade-in page-pad split lobby-view">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16, overflow: 'auto', minHeight: 0, minWidth: 0 }}>
        <LobbyHeader online={online} onReady={sendReady} onStart={sendStartGame} onLeave={() => leaveTo('/')} />
        <LobbyPlayers />
        <LobbySettings />
      </div>
      <LobbyChat status={status} onSend={sendChat} />
    </div>
  );
}
