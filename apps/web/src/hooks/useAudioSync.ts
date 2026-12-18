// useAudioSync.ts — Connects the sound to the rest of the app: first user
// interaction, volume and mute settings, tab visibility and the match. Mount once.

import { useEffect } from 'react';
import * as audio from '@/services/audio.service';
import { useGameStore } from '@/stores/gameStore';
import { useSettingsStore } from '@/stores/settingsStore';

function handleInteraction(): void {
  // Some keys, such as Escape, do not count as an interaction for the browser.
  if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
  audio.unlock();
}

type Match = ReturnType<typeof useGameStore.getState>;

/** One sound per move and per result. A match that is started or restored makes none. */
function playMatchSound(match: Match, before: Match): void {
  if (!before.isActive || match.startedAt !== before.startedAt) return;
  if (match.gameWinner !== null && before.gameWinner === null) audio.playWin();
  else if (match.game.history.length > before.game.history.length) {
    const captured = match.game.sb.some((sb, i) => sb.winner !== null && before.game.sb[i].winner === null);
    if (captured) audio.playSubBoardCapture();
    else audio.playMove();
  }
}

export function useAudioSync(): void {
  const { volumeMaster, volumeSfx, volumeMusic, mutedAll } = useSettingsStore();

  useEffect(() => {
    // `pointerup` and not `pointerdown`: on a touch screen only the former counts.
    window.addEventListener('pointerup', handleInteraction, true);
    window.addEventListener('keydown', handleInteraction, true);
    return () => {
      window.removeEventListener('pointerup', handleInteraction, true);
      window.removeEventListener('keydown', handleInteraction, true);
    };
  }, []);

  useEffect(() => useGameStore.subscribe(playMatchSound), []);

  useEffect(() => audio.setVolumeMaster(mutedAll ? 0 : volumeMaster), [volumeMaster, mutedAll]);
  useEffect(() => audio.setVolumeSfx(volumeSfx), [volumeSfx]);
  useEffect(() => audio.setVolumeMusic(volumeMusic), [volumeMusic]);

  const musicAudible = !mutedAll && volumeMaster > 0 && volumeMusic > 0;
  useEffect(() => {
    if (!musicAudible) return;
    const followVisibility = (): void => (document.hidden ? audio.stopMusic() : audio.startMusic());
    followVisibility();
    document.addEventListener('visibilitychange', followVisibility);
    return () => {
      document.removeEventListener('visibilitychange', followVisibility);
      audio.stopMusic();
    };
  }, [musicAudible]);
}
