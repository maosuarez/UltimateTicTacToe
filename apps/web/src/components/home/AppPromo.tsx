import { useEffect, useState } from 'react';
import { detectMobileOs, type MobileOs } from '@/utils/platform';
import { AndroidAppCard } from './AndroidAppCard';
import { DesktopInstallBanner } from './DesktopInstallBanner';

/** The app this device can install: the closed test on Android, the desktop app on a computer, none on iOS. */
export function AppPromo(): React.ReactElement | null {
  // Undefined until mounted: the user agent only exists in the browser.
  const [mobileOs, setMobileOs] = useState<MobileOs | null | undefined>(undefined);
  useEffect(() => setMobileOs(detectMobileOs()), []);

  if (mobileOs === undefined || mobileOs === 'ios') return null;
  return mobileOs === 'android' ? <AndroidAppCard /> : <DesktopInstallBanner />;
}
