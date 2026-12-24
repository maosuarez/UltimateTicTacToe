import { useEffect, useState } from 'react';
import { accountAvatarUrl } from '@ultimate-tricki/ui/avatars';
import { supabaseService, isSupabaseConfigured } from '../services/supabase.service';
import { useNetworkStore } from '../stores/network.store';
import { useUserStore } from '../stores/userStore';

/** `avatarUrl` is what to draw; `rating` is null for a guest, who has none. */
export interface MatchProfile { avatarUrl: string | null; rating: number | null }

async function read(userId: string): Promise<MatchProfile | null> {
  try {
    const { avatarUrl, rating } = await supabaseService.profile.getProfile(userId);
    return { avatarUrl: accountAvatarUrl(avatarUrl, userId), rating };
  } catch {
    return null;
  }
}

function useProfile(userId: string | null): MatchProfile | null {
  const [profile, setProfile] = useState<MatchProfile | null>(null);
  useEffect(() => {
    setProfile(null);
    if (userId === null || !isSupabaseConfigured()) return;
    let current = true;
    void read(userId).then((p) => { if (current) setProfile(p); });
    return () => { current = false; };
  }, [userId]);
  return profile;
}

const guest = (userId: string | null): MatchProfile | null => (userId === null ? null : { avatarUrl: accountAvatarUrl(null, userId), rating: null });

/** Picture and rating of both players of the online match; null without an account or while they cannot be read. */
export function useMatchProfiles(): { mine: MatchProfile | null; rival: MatchProfile | null } {
  const { myUserId, myIsGuest, opponentUserId, opponentIsGuest } = useNetworkStore();
  const mine = useProfile(myIsGuest ? null : myUserId);
  const rival = useProfile(opponentIsGuest ? null : opponentUserId);
  return { mine: myIsGuest ? guest(myUserId) : mine, rival: opponentIsGuest ? guest(opponentUserId) : rival };
}

// Kept between screens, so my picture is there at once while it is read again.
let lastAvatar: { userId: string; avatarUrl: string | null } | null = null;

/** My picture; null for a guest, or while it has never been read. */
export function useMyAvatar(): string | null {
  const userId = useUserStore((s) => (s.isGuest ? null : s.session?.userId ?? null));
  const profile = useProfile(userId);
  useEffect(() => {
    if (userId !== null && profile) lastAvatar = { userId, avatarUrl: profile.avatarUrl };
  }, [userId, profile]);
  if (profile) return profile.avatarUrl;
  return userId !== null && lastAvatar?.userId === userId ? lastAvatar.avatarUrl : null;
}
