import type { FC } from 'react';
import type { ScreenName } from '@ultimate-tricki/types';
import { ViewGame } from '@/pages/GamePage';

type GameProps = Omit<Parameters<typeof ViewGame>[0], 'visible'>;

interface GameScreenHostProps extends GameProps {
  screen: ScreenName;
  /** Screen the open replay came from, if any. */
  replayFrom: ScreenName | null;
}

/**
 * The game page, kept mounted but hidden and inert while the replay of its
 * finished game is open. Remounting it would run the "game ended" effects again
 * (save the match twice, lose the rating change, replay the sound).
 */
export const GameScreenHost: FC<GameScreenHostProps> = ({ screen, replayFrom, ...game }) => {
  const shown = screen === 'game';
  if (!shown && !(screen === 'replay' && replayFrom === 'game')) return null;
  return (
    <div style={{ display: shown ? 'contents' : 'none' }} inert={!shown}>
      <ViewGame {...game} visible={shown} />
    </div>
  );
};
