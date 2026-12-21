import { useEffect, useState, type FC } from 'react';
import { useTranslation } from 'react-i18next';
import { View, Text, Pressable } from 'react-native';
import { supabaseService, isSupabaseConfigured, type RoomListing } from '../../services/supabase.service';
import { LoadFailed } from '../ui/LoadFailed';
import { EmptyState } from '../ui/EmptyState';
import { errorKeyOf, type ErrorKey } from '../../utils/errorMessage';
import { onlineStyles as s } from './styles';

interface Props {
  onJoin: (code: string) => void;
  /** Opens a public room with the time control already chosen above. */
  onCreatePublic?: () => void;
  onPlayLocal?: () => void;
}

const TIME_CLASS_KEY: Record<string, string> = { none: 'online.classNone', blitz: 'online.classBlitz', rapid: 'online.classRapid', custom: 'online.classCustom' };

export const PublicRooms: FC<Props> = ({ onJoin, onCreatePublic, onPlayLocal }) => {
  const { t } = useTranslation();
  const [rooms, setRooms] = useState<RoomListing[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [failure, setFailure] = useState<ErrorKey>('errors.generic');
  const [attempt, setAttempt] = useState(0);
  const configured = isSupabaseConfigured();

  useEffect(() => {
    if (!configured) return;
    let active = true;
    setStatus('loading');
    supabaseService.rooms.listWaiting().then((r) => { if (active) { setRooms(r); setStatus('ready'); } }).catch((e: unknown) => {
      console.warn('[rooms] listWaiting failed:', e);
      if (active) { setFailure(errorKeyOf(e)); setStatus('failed'); }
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
      <Text style={s.h2}>{t('online.publicRooms')}</Text>
      {!configured && <Text style={s.caption}>{t('online.notConfigured')}</Text>}
      {status === 'loading' && configured && <Text style={s.caption} accessibilityRole="progressbar">{t('online.loadingRooms')}</Text>}
      {status === 'failed' && <LoadFailed compact message={t(failure)} onRetry={() => setAttempt((n) => n + 1)} />}
      {configured && status === 'ready' && rooms.length === 0 && (
        <EmptyState compact kind="rooms" title={t('online.emptyTitle')} body={t('online.emptyBody')}
          actions={[
            ...(onCreatePublic ? [{ label: t('online.createPublic'), onPress: onCreatePublic, primary: true }] : []),
            ...(onPlayLocal ? [{ label: t('online.playLocally'), onPress: onPlayLocal }] : []),
          ]} />
      )}
      {rooms.map((r) => (
        <View key={r.id} style={s.row}>
          <View style={{ flex: 1 }}>
            <Text style={s.body}>{r.hostName}</Text>
            <Text style={s.caption}>{r.code} · {r.exactTime ?? (TIME_CLASS_KEY[r.timeControl] ? t(TIME_CLASS_KEY[r.timeControl]) : r.timeControl)}{r.hostElo > 0 ? ` · ${t('online.elo', { elo: r.hostElo })}` : ''}</Text>
          </View>
          <Pressable style={s.btn} onPress={() => onJoin(r.code)} accessibilityRole="button" accessibilityLabel={t('online.joinRoom', { code: r.code })}>
            <Text style={s.btnText}>{t('online.join')}</Text>
          </Pressable>
        </View>
      ))}
    </View>
  );
};
