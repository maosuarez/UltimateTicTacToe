import { useEffect } from 'react';

/**
 * Mirrors the theme setting onto <html data-theme>. 'system' follows the OS
 * preference live, and stops listening when another theme is chosen.
 */
export function useThemeSync(theme: 'dark' | 'light' | 'system'): void {
  useEffect(() => {
    const root = document.documentElement;
    if (theme !== 'system') {
      root.setAttribute('data-theme', theme);
      return;
    }
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = (prefersDark: boolean): void => {
      root.setAttribute('data-theme', prefersDark ? 'dark' : 'light');
    };
    apply(media.matches);
    const onChange = (e: MediaQueryListEvent): void => apply(e.matches);
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, [theme]);
}
