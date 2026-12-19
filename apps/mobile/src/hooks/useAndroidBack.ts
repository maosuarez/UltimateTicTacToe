import { useEffect, useRef } from 'react';
import { BackHandler, Platform } from 'react-native';

// Android hardware Back button and gesture. Requires predictive back to be off
// (app.json android.predictiveBackGestureEnabled=false), or the system skips this.
export function useAndroidBack(enabled: boolean, onBack: () => boolean): void {
  const ref = useRef(onBack);
  ref.current = onBack;
  useEffect(() => {
    if (Platform.OS !== 'android' || !enabled) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => ref.current());
    return () => sub.remove();
  }, [enabled]);
}
