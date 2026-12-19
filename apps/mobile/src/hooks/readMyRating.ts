import { supabaseService, isSupabaseConfigured } from '../services/supabase.service';
import { useUserStore } from '../stores/userStore';

/** The signed-in player's current rating; null for guests, signed-out users and failed reads. Never throws. */
export async function readMyRating(): Promise<number | null> {
  const { session, isGuest } = useUserStore.getState();
  if (!session || isGuest || !isSupabaseConfigured()) return null;
  try {
    return (await supabaseService.profile.getProfile(session.userId)).rating;
  } catch {
    return null;
  }
}
