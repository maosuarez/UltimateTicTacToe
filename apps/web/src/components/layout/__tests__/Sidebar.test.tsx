import { describe, expect, it } from 'vitest';
import { visibleGameNavHrefs } from '@/utils/gameNav';

const hrefs = (...args: Parameters<typeof visibleGameNavHrefs>): string[] => [...visibleGameNavHrefs(...args)].sort();

describe('visibleGameNavHrefs — match lifecycle', () => {
  it('idle: create and join', () => {
    expect(hrefs(false, null, null, 'idle', '/')).toEqual(['/create', '/join']);
  });

  it('waiting in lobby: lobby only', () => {
    expect(hrefs(false, null, 'ABC123', 'lobby', '/lobby')).toEqual(['/lobby']);
    expect(hrefs(false, null, 'ABC123', 'lobby', '/')).toEqual(['/lobby']);
  });

  it('match underway: play only, on any page', () => {
    expect(hrefs(true, null, null, 'idle', '/play')).toEqual(['/play']);
    expect(hrefs(true, null, 'ABC123', 'playing', '/')).toEqual(['/play']);
  });

  it('match over on /play: play stays to review the result', () => {
    expect(hrefs(true, 'X', null, 'idle', '/play')).toEqual(['/play']);
    expect(hrefs(true, 'draw', 'ABC123', 'playing', '/play')).toEqual(['/play']);
  });

  it('match over after leaving /play: create and join', () => {
    expect(hrefs(true, 'O', null, 'idle', '/')).toEqual(['/create', '/join']);
    expect(hrefs(false, null, null, 'idle', '/')).toEqual(['/create', '/join']);
  });
});
