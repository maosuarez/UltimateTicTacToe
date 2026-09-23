'use client';

import { useSettingsDomSync } from '@/hooks/useSettingsDomSync';

// Renders nothing; mounts the settings → <html> attribute/token sync from the server root layout.
export function SettingsSync(): null {
  useSettingsDomSync();
  return null;
}
