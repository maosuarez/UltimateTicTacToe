'use client';

import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';

/** Copies the player's username; if the clipboard refuses, the note shows it so it can be copied by hand. */
export function useCopyUsername(username: string): { copy: () => void; note: string } {
  const { t } = useTranslation();
  const [note, setNote] = useState('');
  const copy = useCallback((): void => {
    const write = typeof navigator !== 'undefined' ? navigator.clipboard?.writeText(username) : undefined;
    if (!write) {
      setNote(t('empty.friends.copyFailed', { name: username }));
      return;
    }
    write.then(
      () => setNote(t('empty.friends.copied')),
      () => setNote(t('empty.friends.copyFailed', { name: username })),
    );
  }, [username, t]);
  return { copy, note };
}
