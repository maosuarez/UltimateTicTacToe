'use client';

import type { ReactElement } from 'react';
import { medalSvg } from '@ultimate-tricki/ui/medals';

interface MedalProps {
  id: string;
  unlocked: boolean;
  /** Not to be told yet what it is for. */
  secret?: boolean;
  size: number;
}

/** The drawn medal of an achievement; its name beside it says what it is. */
export function Medal({ id, unlocked, secret = false, size }: MedalProps): ReactElement {
  return <span aria-hidden="true" style={{ width: size, height: size * 1.22 }} dangerouslySetInnerHTML={{ __html: medalSvg(id, unlocked, secret) }} />;
}
