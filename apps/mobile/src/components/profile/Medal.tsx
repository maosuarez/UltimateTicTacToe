import type { FC } from 'react';
import { SvgXml } from 'react-native-svg';
import { medalSvg } from '@ultimate-tricki/ui/medals';

interface Props {
  id: string;
  unlocked: boolean;
  /** Not to be told yet what it is for. */
  secret?: boolean;
  size: number;
}

/** The drawn medal of an achievement; its name beside it says what it is. */
export const Medal: FC<Props> = ({ id, unlocked, secret = false, size }) => (
  <SvgXml xml={medalSvg(id, unlocked, secret)} width={size} height={size * 1.22} accessible={false} />
);
