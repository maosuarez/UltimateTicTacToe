'use client';

import { useAudioSync } from '@/hooks/useAudioSync';
import { useSettingsDomSync } from '@/hooks/useSettingsDomSync';

// Renders nothing; mounts the settings → <html> attribute/token and audio sync from the server root layout.
export function SettingsSync(): null {
  useSettingsDomSync();
  useAudioSync();
  return null;
}
