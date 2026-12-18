import { describe, expect, it } from 'vitest';
import { hashMoves } from '../moveHash';
import vectors from '../../../../test-vectors/move-hash.json';

// Also asserted by Rust (ipc_tests/contract.rs) and SQL (supabase/tests/tournament_verification.test.sql).
describe('hashMoves against the shared move-hash.json vectors', () => {
  it.each(vectors.cases)('$name', ({ moves, winner, hash }) => {
    expect(hashMoves(moves, winner as 'X' | 'O' | 'draw')).toBe(hash);
  });
});
