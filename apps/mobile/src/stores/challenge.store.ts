// challenge.store.ts — My challenge to a friend and the one waiting for my
// answer. The steps are shared by the three apps (see game-core).

import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import { NO_CHALLENGES, challengeActions, type ChallengeActions, type ChallengeState } from '@ultimate-tricki/game-core';
import { supabaseService } from '../services/supabase.service';

export const useChallengeStore = create<ChallengeState & ChallengeActions>()(
  devtools((set, get) => ({ ...NO_CHALLENGES, ...challengeActions(supabaseService.challenges, get, set) }), { name: 'ChallengeStore' }),
);
