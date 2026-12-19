import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { auditCssVars } from '@ultimate-tricki/ui/cssVarAudit';

// Vitest runs with the app directory as cwd.
const root = resolve(process.cwd(), '../..');

describe('css variables', () => {
  it('uses only defined custom properties', () => {
    const problems = auditCssVars({
      root,
      appDirs: [`${root}/apps/desktop/src`],
      sharedDirs: [`${root}/packages/ui/src`],
    });
    expect(problems).toEqual([]);
  });
});
