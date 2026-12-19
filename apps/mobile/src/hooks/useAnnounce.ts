import { useEffect } from 'react';
import { AccessibilityInfo } from 'react-native';

/** Reads `text` out to a screen reader once it appears (iOS has no live regions). */
export function useAnnounce(text: string): void {
  useEffect(() => {
    AccessibilityInfo.announceForAccessibility?.(text);
  }, [text]);
}
