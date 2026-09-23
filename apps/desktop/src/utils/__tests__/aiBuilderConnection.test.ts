import { describe, it, expect } from 'vitest';
import { IR_LIMITS } from '@ultimate-tricki/types';
import type { ConnectionCheck, ConnectionRejection } from '@/types/aiBuilder.types';
import { checkConnection } from '@/utils/aiBuilderConnection';
import { OUTPUT_NODE_ID, OUTPUT_PORT } from '@/utils/aiBuilderGraph';
import { composedGraph, edge, graph, node, toOutput } from './aiBuilderFixtures';

const reason = (c: ConnectionCheck): ConnectionRejection | 'ok' => (c.ok ? 'ok' : c.reason);

describe('checkConnection', () => {
  it('accepts type-correct connections into free inputs', () => {
    const g = graph([node('w', 'if_then_else'), node('a', 'random_move'), node('p', 'best_scored'), node('c', 'prefer_center')], []);
    expect(checkConnection(g, { source: 'a', target: 'w', targetHandle: 'then' })).toEqual({ ok: true });
    expect(checkConnection(g, { source: 'c', target: 'p', targetHandle: 'scorers' })).toEqual({ ok: true });
    expect(checkConnection(g, { source: 'w', target: OUTPUT_NODE_ID, targetHandle: OUTPUT_PORT })).toEqual({ ok: true });
  });

  it('rejects self loops', () => {
    const g = graph([node('w', 'if_then_else')], []);
    expect(reason(checkConnection(g, { source: 'w', target: 'w', targetHandle: 'then' }))).toBe('self_loop');
  });

  it('rejects unknown blocks and unknown ports', () => {
    const g = graph([node('w', 'if_then_else'), node('a', 'random_move')], []);
    expect(reason(checkConnection(g, { source: 'ghost', target: 'w', targetHandle: 'then' }))).toBe('unknown_node');
    expect(reason(checkConnection(g, { source: 'a', target: 'w', targetHandle: 'scorers' }))).toBe('unknown_port');
    expect(reason(checkConnection(g, { source: 'w', target: 'a', targetHandle: 'then' }))).toBe('unknown_port');
    expect(reason(checkConnection(g, { source: 'a', target: 'w', targetHandle: 'fallback' }))).toBe('unknown_port');
  });

  it('rejects selector -> scorer-port and scorer -> selector-port', () => {
    const g = graph([node('p', 'best_scored'), node('w', 'if_then_else'), node('a', 'random_move'), node('c', 'prefer_center')], []);
    expect(reason(checkConnection(g, { source: 'a', target: 'p', targetHandle: 'scorers' }))).toBe('type_mismatch');
    expect(reason(checkConnection(g, { source: 'c', target: 'w', targetHandle: 'then' }))).toBe('type_mismatch');
    expect(reason(checkConnection(g, { source: 'c', target: OUTPUT_NODE_ID, targetHandle: OUTPUT_PORT }))).toBe('type_mismatch');
  });

  it('rejects connections out of Model Output', () => {
    const g = graph([node('w', 'if_then_else')], []);
    expect(reason(checkConnection(g, { source: OUTPUT_NODE_ID, target: 'w', targetHandle: 'then' }))).toBe('type_mismatch');
  });

  it('rejects duplicate edges', () => {
    const g = composedGraph();
    expect(reason(checkConnection(g, { source: 'c', target: 'root', targetHandle: 'tiebreak' }))).toBe('duplicate');
  });

  it('rejects connections that would create a cycle', () => {
    // A selector chain through if_then_else.then: w1 <- w2 <- w3, then try w1 -> w3.
    const g = graph(
      [node('w1', 'if_then_else'), node('w2', 'if_then_else'), node('w3', 'if_then_else')],
      [edge('w2', 'w1', 'then'), edge('w3', 'w2', 'then')],
    );
    expect(reason(checkConnection(g, { source: 'w1', target: 'w3', targetHandle: 'then' }))).toBe('cycle');
    expect(reason(checkConnection(g, { source: 'w1', target: 'w2', targetHandle: 'then' }))).toBe('cycle');
  });

  it('rejects a second connection into a single-input port', () => {
    const g = graph([node('w', 'if_then_else'), node('a', 'random_move'), node('b', 'random_move')], [edge('a', 'w', 'then'), toOutput('w')]);
    expect(reason(checkConnection(g, { source: 'b', target: 'w', targetHandle: 'then' }))).toBe('port_full');
    expect(reason(checkConnection(g, { source: 'b', target: OUTPUT_NODE_ID, targetHandle: OUTPUT_PORT }))).toBe('port_full');
  });

  it('enforces the multi-input capacity of best_scored.scorers', () => {
    const scorers = Array.from({ length: IR_LIMITS.maxMultiInputs + 1 }, (_, i) => node(`s${i}`, 'prefer_center'));
    const edges = scorers.slice(0, IR_LIMITS.maxMultiInputs).map((s) => edge(s.id, 'p', 'scorers'));
    const g = graph([node('p', 'best_scored'), ...scorers], edges);
    const extra = scorers[IR_LIMITS.maxMultiInputs];
    expect(reason(checkConnection(g, { source: extra?.id ?? '', target: 'p', targetHandle: 'scorers' }))).toBe('port_full');
  });

  it('explains type mismatches in plain language', () => {
    const g = graph([node('p', 'best_scored'), node('a', 'random_move')], []);
    const check = checkConnection(g, { source: 'a', target: 'p', targetHandle: 'scorers' });
    expect(!check.ok && check.message).toMatch(/Decider cannot be plugged into a Scorer input/);
  });

  describe('condition ports (Questions)', () => {
    it('accepts a Question plugged into another Question-typed input', () => {
      const g = graph([node('logic', 'all_of'), node('q', 'cell_is_empty', { cell: 4 })], []);
      expect(checkConnection(g, { source: 'q', target: 'logic', targetHandle: 'conditions' })).toEqual({ ok: true });
    });

    it('rejects a Question plugged into a Decider (selector) port', () => {
      const g = graph([node('rule', 'if_then_else'), node('q', 'cell_is_empty', { cell: 4 })], []);
      expect(reason(checkConnection(g, { source: 'q', target: 'rule', targetHandle: 'then' }))).toBe('type_mismatch');
    });

    it('rejects a Decider plugged into a Question (condition) port', () => {
      const g = graph([node('rule', 'if_then_else'), node('r', 'random_move')], []);
      expect(reason(checkConnection(g, { source: 'r', target: 'rule', targetHandle: 'test' }))).toBe('type_mismatch');
    });

    it('explains the Question/Decider mismatch in plain language', () => {
      const g = graph([node('rule', 'if_then_else'), node('q', 'cell_is_empty', { cell: 4 })], []);
      const check = checkConnection(g, { source: 'q', target: 'rule', targetHandle: 'then' });
      expect(!check.ok && check.message).toMatch(/Question cannot be plugged into a Decider input/);
    });
  });

  describe('glass-box ports (Evaluators and Move Checks)', () => {
    it('accepts Evaluators into search blocks and Move Checks into Sieve rules', () => {
      const g = graph(
        [node('after', 'after_my_move'), node('r', 'their_best_reply'), node('e', 'eval_centers'), node('s', 'priority_list'), node('m', 'move_wins_board')],
        [],
      );
      expect(checkConnection(g, { source: 'e', target: 'r', targetHandle: 'evaluator' })).toEqual({ ok: true });
      expect(checkConnection(g, { source: 'e', target: 'r', targetHandle: 'quick_look' })).toEqual({ ok: true });
      expect(checkConnection(g, { source: 'r', target: 'after', targetHandle: 'evaluator' })).toEqual({ ok: true });
      expect(checkConnection(g, { source: 'm', target: 's', targetHandle: 'rule_3' })).toEqual({ ok: true });
      expect(checkConnection(g, { source: 'after', target: 's', targetHandle: 'tiebreak' })).toEqual({ ok: true });
    });

    it('rejects an Evaluator into a Move Check input and a Move Check into a Question input', () => {
      const g = graph([node('not', 'move_not'), node('e', 'eval_centers'), node('q', 'not_this'), node('m', 'move_wins_board')], []);
      const check = checkConnection(g, { source: 'e', target: 'not', targetHandle: 'check' });
      expect(reason(check)).toBe('type_mismatch');
      expect(!check.ok && check.message).toMatch(/Evaluator cannot be plugged into a Move Check input/);
      expect(reason(checkConnection(g, { source: 'm', target: 'q', targetHandle: 'condition' }))).toBe('type_mismatch');
    });

    it('caps the optional multi tie-break at 8 connections', () => {
      const scorers = Array.from({ length: IR_LIMITS.maxMultiInputs + 1 }, (_, i) => node(`t${i}`, 'prefer_center'));
      const edges = scorers.slice(0, IR_LIMITS.maxMultiInputs).map((t) => edge(t.id, 's', 'tiebreak'));
      const g = graph([node('s', 'priority_list'), ...scorers], edges);
      expect(reason(checkConnection(g, { source: `t${IR_LIMITS.maxMultiInputs}`, target: 's', targetHandle: 'tiebreak' }))).toBe('port_full');
    });
  });

  describe('optional ports', () => {
    it('accepts a connection into an empty optional port', () => {
      const g = graph([node('rule', 'if_then_else'), node('a', 'play_center')], []);
      expect(checkConnection(g, { source: 'a', target: 'rule', targetHandle: 'otherwise' })).toEqual({ ok: true });
    });

    it('still caps an optional single port at one connection', () => {
      const g = graph(
        [node('rule', 'if_then_else'), node('a', 'play_center'), node('b', 'play_corner')],
        [edge('a', 'rule', 'otherwise')],
      );
      expect(reason(checkConnection(g, { source: 'b', target: 'rule', targetHandle: 'otherwise' }))).toBe('port_full');
    });
  });
});
