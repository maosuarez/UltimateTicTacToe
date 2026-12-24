'use client';

import { useEffect, useState } from 'react';
import { parseOAuthCallback } from '@ultimate-tricki/game-core';

/**
 * Whether the auth email link that opened this page came back with an error.
 * A failed link leaves any earlier session in place, so "there is a session"
 * alone doesn't mean the link was valid.
 */
export function useAuthLinkError(): boolean {
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    setFailed(parseOAuthCallback(window.location.href).kind === 'error');
  }, []);
  return failed;
}
