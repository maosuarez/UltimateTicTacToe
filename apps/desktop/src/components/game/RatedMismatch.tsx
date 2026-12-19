import { useMatchRating } from '@/hooks/useMatchRating';

/** Warns the joining player that the lobby showed another rating than the one the server stored. */
export function RatedMismatch(): React.ReactElement | null {
  const { mismatch } = useMatchRating();
  if (!mismatch) return null;
  return (
    <div role="alert" data-testid="rated-mismatch" className="t-cap" style={{ color: 'var(--amber-text)' }}>
      The lobby showed a different rating than the one the server stored for this match. The stored one applies.
    </div>
  );
}
