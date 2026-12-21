import { useEffect, useState } from 'react';
import { storageService } from '../services/storage.service';
import { DEFAULT_LANGUAGE } from '../locales';
import { deviceLanguage, setAppLanguage } from '../services/i18n';

const READ_TIMEOUT_MS = 1500;

function withTimeout<T>(work: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('language read timed out')), ms);
    work.then(resolve, reject).finally(() => clearTimeout(timer));
  });
}

/**
 * Stored choice first, otherwise the phone's language when it is English or Spanish, otherwise English.
 * A detected language is applied but never saved as a choice. A failing or hanging store
 * falls back to detection, so startup never waits on it for long.
 */
export async function applyInitialLanguage(timeoutMs: number = READ_TIMEOUT_MS): Promise<void> {
  let stored = null;
  try {
    stored = await withTimeout(storageService.getLanguagePreference(), timeoutMs);
  } catch (err) {
    console.warn('[language] could not read the saved choice:', err);
  }
  await setAppLanguage(stored ?? deviceLanguage() ?? DEFAULT_LANGUAGE);
}

/** True once the language is set; the app shows no text before that, so there is no flash of another language. */
export function useInitialLanguage(): boolean {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let active = true;
    void applyInitialLanguage()
      .catch((err: unknown) => console.warn('[language] failed:', err))
      .finally(() => { if (active) setReady(true); });
    return () => { active = false; };
  }, []);
  return ready;
}
