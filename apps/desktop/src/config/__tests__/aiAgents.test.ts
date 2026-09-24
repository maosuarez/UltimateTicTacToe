import { describe, expect, it } from 'vitest';
import { agentNameFromId, agentTierFromId } from '../aiAgents';

describe('agentNameFromId', () => {
  it('resolves each built-in agent id to its display name', () => {
    expect(agentNameFromId('builtin.flat_mc.easy')).toBe('Flattie');
    expect(agentNameFromId('builtin.minimax.medium')).toBe('Tactician');
    expect(agentNameFromId('builtin.minimax.hard')).toBe('Strategist');
  });

  it('falls back to "AI" for an unknown or missing id', () => {
    expect(agentNameFromId('builtin.unknown.easy')).toBe('AI');
    expect(agentNameFromId(null)).toBe('AI');
    expect(agentNameFromId(undefined)).toBe('AI');
  });
});

describe('agentTierFromId', () => {
  it('maps each built-in difficulty to its bot avatar tier', () => {
    expect(agentTierFromId('builtin.flat_mc.easy')).toBe('easy');
    expect(agentTierFromId('builtin.minimax.medium')).toBe('med');
    expect(agentTierFromId('builtin.minimax.hard')).toBe('hard');
  });

  it('maps an expert-tier id to the hard bot avatar (no dedicated expert preset)', () => {
    expect(agentTierFromId('builtin.mcts.expert')).toBe('hard');
  });

  it('returns undefined for a missing or unrecognized id', () => {
    expect(agentTierFromId(null)).toBeUndefined();
    expect(agentTierFromId(undefined)).toBeUndefined();
    expect(agentTierFromId('builtin.unknown.nightmare')).toBeUndefined();
  });
});
