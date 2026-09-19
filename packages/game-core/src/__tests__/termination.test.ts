import { describe, expect, it } from 'vitest';
import { resolveTermination } from '../termination';

describe('resolveTermination', () => {
  it('awards the win to O when X resigns', () => {
    expect(resolveTermination('X', 'resignation')).toEqual({
      winner: 'O',
      terminationReason: 'resignation',
    });
  });

  it('awards the win to X when O resigns', () => {
    expect(resolveTermination('O', 'resignation')).toEqual({
      winner: 'X',
      terminationReason: 'resignation',
    });
  });

  it('awards the win to X when O times out', () => {
    expect(resolveTermination('O', 'timeout')).toEqual({
      winner: 'X',
      terminationReason: 'timeout',
    });
  });

  it('awards the win to O when X times out', () => {
    expect(resolveTermination('X', 'timeout')).toEqual({
      winner: 'O',
      terminationReason: 'timeout',
    });
  });

  it('awards the win to O when X abandons the match', () => {
    expect(resolveTermination('X', 'abandonment')).toEqual({
      winner: 'O',
      terminationReason: 'abandonment',
    });
  });

  it('awards the win to X when O abandons the match', () => {
    expect(resolveTermination('O', 'abandonment')).toEqual({
      winner: 'X',
      terminationReason: 'abandonment',
    });
  });
});
