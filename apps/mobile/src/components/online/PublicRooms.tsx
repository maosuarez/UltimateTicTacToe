import { useEffect, useState, type FC } from 'react';
import { View, Text, Pressable } from 'react-native';
import { supabaseService, isSupabaseConfigured, type RoomListing } from '../../services/supabase.service';
import { LoadFailed } from '../ui/LoadFailed';
import { errorMessageOf } from '../../utils/errorMessage';
import { onlineStyles as s } from './styles';

interface Props {
  onJoin: (code: string) => void;
}

const TIME_CLASS_LABEL: Record<string, string> = { none: 'No clock', blitz: 'Blitz 5+3', rapid: 'Rapid 10+5', custom: 'Custom' };

export const PublicRooms: FC<Props> = ({ onJoin }) => {
  const [rooms, setRooms] = useState<RoomListing[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [failure, setFailure] = useState('');
  const [attempt, setAttempt] = useState(0);
  const configured = isSupabaseConfigured();

  useEffect(() => {
    if (!configured) return;
    let active = true;
    setStatus('loading');
    supabaseService.rooms.listWaiting().then((r) => { if (active) { setRooms(r); setStatus('ready'); } }).catch((e: unknown) => {
      console.warn('[rooms] listWaiting failed:', e);
      if (active) { setFailure(errorMessageOf(e)); setStatus('failed'); }
    });
    return () => { active = false; };
  }, [configured, attempt]);

  // Live updates are separate from the list, so a retry never doubles the listeners.
  useEffect(() => {
    if (!configured) return;
    return supabaseService.rooms.subscribeToWaiting(
      (room) => setRooms((prev) => [room, ...prev.filter((p) => p.id !== room.id)]),
      (id) => setRooms((prev) => prev.filter((p) => p.id !== id)),
      (room) => setRooms((prev) => (room.status === 'waiting' ? prev.map((p) => (p.id === room.id ? room : p)) : prev.filter((p) => p.id !== room.id))),
    );
  }, [configured]);

  return (
    <View style={s.card}>
      <Text style={s.h2}>Public rooms</Text>
      {!configured && <Text style={s.caption}>Cloud not configured — join with a room code.</Text>}
      {status === 'loading' && configured && <Text style={s.caption} accessibilityRole="progressbar">Loading rooms…</Text>}
      {status === 'failed' && <LoadFailed compact message={failure} onRetry={() => setAttempt((n) => n + 1)} />}
      {configured && status === 'ready' && rooms.length === 0 && <Text style={s.caption}>No open rooms right now. Create one!</Text>}
      {rooms.map((r) => (
        <View key={r.id} style={s.row}>
          <View style={{ flex: 1 }}>
            <Text style={s.body}>{r.hostName}</Text>
            <Text style={s.caption}>{r.code} · {r.exactTime ?? TIME_CLASS_LABEL[r.timeControl] ?? r.timeControl}{r.hostElo > 0 ? ` · ELO ${r.hostElo}` : ''}</Text>
          </View>
          <Pressable style={s.btn} onPress={() => onJoin(r.code)} accessibilityRole="button" accessibilityLabel={`Join room ${r.code}`}>
            <Text style={s.btnText}>Join</Text>
          </Pressable>
        </View>
      ))}
    </View>
  );
};
