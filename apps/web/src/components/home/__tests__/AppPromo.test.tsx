import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import '@/services/i18n';
import { detectPlatform } from '@/hooks/useLatestRelease';
import { ANDROID_BETA_EMAIL } from '@/utils/mobileApp';

vi.mock('../DesktopInstallBanner', () => ({ DesktopInstallBanner: () => <div>desktop</div> }));
import { AppPromo } from '../AppPromo';

const ANDROID = 'Mozilla/5.0 (Linux; Android 15; Pixel 8) AppleWebKit/537.36 Chrome/140.0.0.0 Mobile Safari/537.36';
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1';
const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Safari/605.1.15';

const device = (userAgent: string, maxTouchPoints = 0): void => {
  vi.spyOn(window.navigator, 'userAgent', 'get').mockReturnValue(userAgent);
  Object.defineProperty(window.navigator, 'maxTouchPoints', { value: maxTouchPoints, configurable: true });
};

beforeEach(() => window.localStorage.clear());
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

it('invites Android to the closed test, not to the desktop app', () => {
  device(ANDROID, 5);
  render(<AppPromo />);
  expect(screen.queryByRole('dialog')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Join' }));
  expect(screen.getByRole('dialog', { name: 'Join the closed test' })).toHaveTextContent(ANDROID_BETA_EMAIL);
  const mail = new URL(screen.getByRole('link', { name: 'Send email' }).getAttribute('href') ?? '');
  expect(decodeURIComponent(mail.pathname)).toBe(ANDROID_BETA_EMAIL);
  expect(screen.queryByText('desktop')).toBeNull();
  expect(detectPlatform()).toBeNull();
});

it('remembers that the Android card was dismissed', () => {
  device(ANDROID, 5);
  const { unmount } = render(<AppPromo />);
  fireEvent.click(screen.getByRole('button', { name: 'Dismiss Android app card' }));
  expect(screen.queryByRole('button')).toBeNull();
  unmount();
  render(<AppPromo />);
  expect(screen.queryByRole('button')).toBeNull();
});

it.each([['iPhone', IPHONE, 5], ['iPad, which says it is a Mac', MAC, 5]])('offers nothing on %s', (_name, userAgent, touch) => {
  device(userAgent, touch);
  const { container } = render(<AppPromo />);
  expect(container).toBeEmptyDOMElement();
  expect(detectPlatform()).toBeNull();
});

it('offers the desktop app on a computer', () => {
  device(MAC);
  render(<AppPromo />);
  expect(screen.getByText('desktop')).toBeInTheDocument();
  expect(detectPlatform()).toBe('darwin-aarch64');
});
