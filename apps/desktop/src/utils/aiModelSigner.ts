// aiModelSigner.ts — who signs a saved model. Guests are real (anonymous)
// Supabase auth users with a generated "Guest_XXXXXX" profile, so they can sign
// like anyone else; only "no session yet" or "profile not loaded yet" blocks.

import type { IrSignedBy } from '@ultimate-tricki/types';
import type { AuthSession, UserProfile } from '@/types/user.types';

export function resolveSigner(
  session: AuthSession | null,
  profile: UserProfile | null,
  guestName: string | null,
): IrSignedBy | null {
  if (!session) return null;
  const ownProfile = profile?.id === session.userId ? profile : null;
  const displayName = ownProfile?.displayName.trim() || guestName?.trim() || '';
  return displayName.length === 0 ? null : { user_id: session.userId, display_name: displayName };
}
