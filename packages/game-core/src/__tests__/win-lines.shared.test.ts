import { describe, expect, it } from 'vitest';
import type { CellValue } from '@ultimate-tricki/types';
import { checkWin } from '../boardUtils';
import vectors from '../../../../test-vectors/win-lines.json';

// Shared cross-language fixture: apps/desktop/src-tauri/src/game/rules.rs asserts
// the same cases against `check_board`, so the TS and Rust board evaluators can't
// silently drift (openspec/specs/game-engine spec.md requires both to match).
describe('checkWin against shared win-lines.json vectors', () => {
  for (const testCase of vectors.cases) {
    it(testCase.name, () => {
      const result = checkWin(testCase.cells as CellValue[]);
      expect(result.winner).toBe(testCase.winner);
      expect(result.line).toEqual(testCase.line);
    });
  }
});
