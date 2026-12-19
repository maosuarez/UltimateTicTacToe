import { supabaseService, isSupabaseConfigured } from '../services/supabase.service';
import { useUserStore } from '../stores/userStore';

export interface MyProfile {
  username: string;
  rating: number;
}

/** The signed-in player's profile; null for guests, signed-out users and failed reads. Never throws. */
export async function readMyProfile(): Promise<MyProfile | null> {
  const { session, isGuest } = useUserStore.getState();
  if (!session || isGuest || !isSupabaseConfigured()) return null;
  try {
    const { username, rating } = await supabaseService.profile.getProfile(session.userId);
    return { username, rating };
  } catch {
    return null;
  }
}

/** The signed-in player's current rating; null for guests, signed-out users and failed reads. Never throws. */
export async function readMyRating(): Promise<number | null> {
  return (await readMyProfile())?.rating ?? null;
}
