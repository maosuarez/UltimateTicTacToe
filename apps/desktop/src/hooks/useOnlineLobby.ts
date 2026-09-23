// useOnlineLobby.ts — the public online tournament lobby: loads the list on
// mount and keeps it fresh from Supabase Realtime row changes.

import { useEffect } from 'react';
import type { OnlineTournament } from '@ultimate-tricki/types';
import { supabaseService } from '@/services/supabase.service';
import { useOnlineTournamentStore } from '@/stores/tournamentStore';
import type { OnlineLobbyStatus } from '@/stores/tournamentStore';

export function useOnlineLobby(): {
  lobby: OnlineTournament[];
  status: OnlineLobbyStatus;
  error: string | null;
  refresh: () => void;
} {
  const lobby = useOnlineTournamentStore((s) => s.lobby);
  const status = useOnlineTournamentStore((s) => s.lobbyStatus);
  const error = useOnlineTournamentStore((s) => s.lobbyError);
  const loadLobby = useOnlineTournamentStore((s) => s.loadLobby);

  useEffect(() => {
    void loadLobby();
    return supabaseService.onlineTournaments.subscribeToLobby(() => void loadLobby());
  }, [loadLobby]);

  return { lobby, status, error, refresh: () => void loadLobby() };
}
