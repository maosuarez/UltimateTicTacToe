import { useCallback, useEffect, useRef, useState } from 'react';
import { joinableRooms } from '@ultimate-tricki/game-core';
import { useUserStore } from '@/stores/userStore';
import { supabaseService } from '@/services/supabase.service';
import type { RoomListing } from '@/types/api.types';
import { errorKeyOf, type ErrorKey } from '@/utils/errorMessage';

interface PublicRooms {
  rooms: RoomListing[];
  loading: boolean;
  /** Set when the last load failed; `rooms` keeps whatever was listed before. */
  error: ErrorKey | null;
  retry: () => void;
}

/** Waiting public rooms of other players: an initial list plus the live subscription, so new rooms appear by themselves. */
export function usePublicRooms(): PublicRooms {
  const [rooms, setRooms] = useState<RoomListing[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<ErrorKey | null>(null);
  const [tick, setTick] = useState(0);
  const myUserId = useUserStore((s) => s.session?.userId);
  // What the subscription said since the running load started (null: closed). It is
  // newer than the answer of that load; anything older is replaced by the answer.
  const live = useRef(new Map<string, RoomListing | null>());
  const retry = useCallback(() => setTick((n) => n + 1), []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    live.current.clear();
    supabaseService.rooms.listWaiting().then((data) => {
      if (cancelled) return;
      const fresh = [...live.current.values()].filter((r) => r !== null).reverse();
      setRooms([...fresh, ...data.filter((d) => !live.current.has(d.id))]);
      setLoading(false);
    }).catch((err: unknown) => {
      if (cancelled) return;
      console.error('[usePublicRooms] load failed:', err);
      setError(errorKeyOf(err));
      setLoading(false);
    });
    return () => { cancelled = true; };
  }, [tick]);

  useEffect(() => {
    // Upsert by id: an insert can race the initial listWaiting, and an update
    // can arrive for a room this client never listed.
    const upsert = (r: RoomListing): void => {
      live.current.set(r.id, r);
      setRooms((prev) => (prev.some((x) => x.id === r.id) ? prev.map((x) => (x.id === r.id ? r : x)) : [r, ...prev]));
    };
    const remove = (id: string): void => {
      live.current.set(id, null);
      setRooms((prev) => prev.filter((r) => r.id !== id));
    };
    return supabaseService.rooms.subscribeToWaiting(upsert, remove, upsert);
  }, []);

  return { rooms: joinableRooms(rooms, myUserId), loading, error, retry };
}
