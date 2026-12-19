import { RatedMismatch } from '@/components/game/RatedMismatch';
import { useMatchRating } from '@/hooks/useMatchRating';

/** Tells both players, before the match starts, whether it changes ratings. */
export function LobbyRated(): React.ReactElement {
  const { rating, noAccount } = useMatchRating();
  const text = noAccount
    ? 'This match will not be rated: a player has no account.'
    : rating === 'rated' ? 'Both ratings change.' : 'Ratings stay the same. The match still counts in your history.';
  return (
    <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 4 }}>
      <div data-testid="lobby-rated" className="t-cap">{text}</div>
      <RatedMismatch />
    </div>
  );
}
