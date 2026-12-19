import { useEffect, useState, type FC } from 'react';
import { View, Text, Pressable } from 'react-native';
import { supabaseService, isSupabaseConfigured, type RoomListing } from '../../services/supabase.service';
import { onlineStyles as s } from './styles';

interface Props {
  onJoin: (code: string) => void;
}

const TIME_CLASS_LABEL: Record<string, string> = { none: 'No clock', blitz: 'Blitz 5+3', rapid: 'Rapid 10+5', custom: 'Custom' };

export const PublicRooms: FC<Props> = ({ onJoin }) => {
  const [rooms, setRooms] = useState<RoomListing[]>([]);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!isSupabaseConfigured()) return;
    let active = true;
    supabaseService.rooms.listWaiting().then((r) => active && setRooms(r)).catch(() => active && setError(true));
    const unsub = supabaseService.rooms.subscribeToWaiting(
      (room) => setRooms((prev) => [room, ...prev.filter((p) => p.id !== room.id)]),
      (id) => setRooms((prev) => prev.filter((p) => p.id !== id)),
      (room) => setRooms((prev) => (room.status === 'waiting' ? prev.map((p) => (p.id === room.id ? room : p)) : prev.filter((p) => p.id !== room.id))),
    );
    return () => {
      active = false;
      unsub();
    };
  }, []);

  return (
    <View style={s.card}>
      <Text style={s.h2}>Public rooms</Text>
      {!isSupabaseConfigured() && <Text style={s.caption}>Cloud not configured — join with a room code.</Text>}
      {error && <Text style={s.caption}>Could not load rooms.</Text>}
      {isSupabaseConfigured() && !error && rooms.length === 0 && <Text style={s.caption}>No open rooms right now. Create one!</Text>}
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
