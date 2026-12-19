import type { MoveHistory, ScreenName, TerminationReason, TimeControl } from '@ultimate-tricki/types';
import type { RemoteMatch } from './match.types';

/** Everything the replay page needs to open one match. */
export interface ReplayRequest {
  match: RemoteMatch;
  /** Moves already in memory (a game just finished); null means fetch them by match id. */
  moves: MoveHistory[] | null;
  terminationReason: TerminationReason | null;
  timeControl: TimeControl | null;
  /** Screen the player came from; Back returns there. */
  from: ScreenName;
}
