import { describe, it, expect } from 'vitest';
import { IR_LIMITS, IR_NODE_SPECS, irNodeMinVersion } from '@ultimate-tricki/types';
import type { IrComparison, IrCounter, IrModel, IrNodeType } from '@ultimate-tricki/types';
import type { BuilderGraph, BuilderIssueCode, CompileResult } from '@/types/aiBuilder.types';
import type { BuilderNode } from '@/types/aiBuilder.types';
import { compileGraphToIr, unknownKindIssues } from '@/utils/aiBuilderCompile';
import { OUTPUT_NODE_ID, createDemoModel, createSearchDemoModel, irToBuilderGraph } from '@/utils/aiBuilderGraph';
import { chainGraph, composedGraph, edge, graph, node, ruleGraph, scoredGraph, toOutput } from './aiBuilderFixtures';

const META = { name: 'Test AI', signedBy: null };
const compile = (g: BuilderGraph, name = META.name): CompileResult => compileGraphToIr(g, { ...META, name });

function errorCodes(result: CompileResult): BuilderIssueCode[] {
  return result.ok ? [] : result.errors.map((e) => e.code);
}

function expectOk(result: CompileResult): IrModel {
  if (!result.ok) throw new Error(`expected ok, got ${JSON.stringify(result.errors)}`);
  return result.ir;
}

/**
 * Independent re-statement of the IR contract straight from IR_NODE_SPECS /
 * IR_LIMITS (not sharing code with the compiler), used to check compiled output.
 */
function specViolations(ir: IrModel): string[] {
  const out: string[] = [];
  // The compiler emits the lowest version that fits the graph, not a fixed constant.
  const expectedVersion = ir.nodes.reduce((v, n) => Math.max(v, irNodeMinVersion(n.type)), 1);
  if (ir.version !== expectedVersion) out.push('version');
  if (ir.nodes.length < 1 || ir.nodes.length > IR_LIMITS.maxNodes) out.push('node count');
  const byId = new Map(ir.nodes.map((n) => [n.id, n]));
  if (byId.size !== ir.nodes.length) out.push('duplicate ids');
  for (const n of ir.nodes) {
    if (n.id.length < 1 || n.id.length > IR_LIMITS.maxIdLength) out.push(`id ${n.id}`);
    if ('points' in n && !(Number.isInteger(n.points) && n.points >= IR_LIMITS.points.min && n.points <= IR_LIMITS.points.max)) out.push(`points ${n.id}`);
    if ('consider' in n && !(Number.isInteger(n.consider) && n.consider >= IR_LIMITS.consider.min && n.consider <= IR_LIMITS.consider.max)) {
      out.push(`consider ${n.id}`);
    }
    if ('spot' in n && !['center', 'corner', 'edge'].includes(n.spot)) out.push(`spot ${n.id}`);
    if ('playouts' in n && !(Number.isInteger(n.playouts) && n.playouts >= IR_LIMITS.playouts.min && n.playouts <= IR_LIMITS.playouts.max)) out.push(`playouts ${n.id}`);
    if ('weight' in n && !(n.weight >= IR_LIMITS.weight.min && n.weight <= IR_LIMITS.weight.max)) out.push(`weight ${n.id}`);
    if ('cell' in n && !(Number.isInteger(n.cell) && n.cell >= IR_LIMITS.cell.min && n.cell <= IR_LIMITS.cell.max)) out.push(`cell ${n.id}`);
    if (n.type === 'count_check' && !(Number.isInteger(n.value) && n.value >= IR_LIMITS.sensorValue.min && n.value <= IR_LIMITS.sensorValue.max)) {
      out.push(`value ${n.id}`);
    }
    if (n.type === 'count_check') {
      const counters = ['my_marks_in_board', 'opponent_marks_in_board', 'empty_cells_in_board', 'moves_played', 'my_sub_boards', 'opponent_sub_boards'];
      const comparisons = ['eq', 'neq', 'gt', 'gte', 'lt', 'lte'];
      if (!counters.includes(n.counter)) out.push(`counter ${n.id}`);
      if (!comparisons.includes(n.comparison)) out.push(`comparison ${n.id}`);
    }
  }
  const seen = new Set<string>();
  const incoming = new Map<string, number>();
  for (const e of ir.edges) {
    const from = byId.get(e.from);
    const to = byId.get(e.to);
    const key = `${e.from}|${e.to}|${e.to_port}`;
    if (seen.has(key)) out.push(`dup edge ${key}`);
    seen.add(key);
    const port = to && IR_NODE_SPECS[to.type].inputs.find((p) => p.name === e.to_port);
    if (!from || !to || !port) {
      out.push(`bad edge ${key}`);
      continue;
    }
    if (IR_NODE_SPECS[from.type].output !== port.type) out.push(`type ${key}`);
    incoming.set(`${e.to}|${port.name}`, (incoming.get(`${e.to}|${port.name}`) ?? 0) + 1);
  }
  for (const n of ir.nodes) {
    for (const p of IR_NODE_SPECS[n.type].inputs) {
      const count = incoming.get(`${n.id}|${p.name}`) ?? 0;
      // An optional port (if_then_else.otherwise, a Sieve's rules and tie-break) accepts 0 edges.
      const min = p.optional === true ? 0 : 1;
      if (count < min || count > (p.multi ? IR_LIMITS.maxMultiInputs : 1)) out.push(`arity ${n.id}.${p.name}`);
    }
  }
  const root = byId.get(ir.root);
  if (!root || IR_NODE_SPECS[root.type].output !== 'selector') out.push('root');
  // Acyclic: repeatedly drop nodes without unresolved inputs.
  const remaining = new Set(ir.nodes.map((n) => n.id));
  for (let progressed = true; progressed && remaining.size > 0; ) {
    progressed = false;
    for (const id of [...remaining]) {
      if (!ir.edges.some((e) => e.to === id && remaining.has(e.from))) {
        remaining.delete(id);
        progressed = true;
      }
    }
  }
  if (remaining.size > 0) out.push('cycle');
  return out;
}

describe('compileGraphToIr: valid models', () => {
  it('compiles the minimal model (one selector into Model Output)', () => {
    const ir = expectOk(compile(graph([node('r', 'random_move')], [toOutput('r')])));
    expect(ir).toEqual({
      version: 1,
      name: 'Test AI',
      signed_by: null,
      root: 'r',
      nodes: [{ id: 'r', type: 'random_move' }],
      edges: [],
    });
  });

  it('compiles a composed model: Sieve <- rule + tie-break scorers', () => {
    const ir = expectOk(compile(composedGraph()));
    expect(ir.root).toBe('root');
    expect(ir.version).toBe(3);
    expect(ir.nodes.map((n) => n.id)).toEqual(['c', 'k', 'n', 'root', 'w']);
    expect(ir.edges).toEqual([
      { from: 'c', to: 'root', to_port: 'tiebreak' },
      { from: 'k', to: 'root', to_port: 'tiebreak' },
      { from: 'n', to: 'root', to_port: 'tiebreak' },
      { from: 'w', to: 'root', to_port: 'rule_1' },
    ]);
    expect(ir.nodes.find((n) => n.id === 'k')).toEqual({ id: 'k', type: 'prefer_corner', weight: 3 });
    expect(specViolations(ir)).toEqual([]);
  });

  it('compiles a hand-built search chain', () => {
    const ir = expectOk(compile(chainGraph(['their', 'my', 'their', 'my'])));
    expect(ir.version).toBe(3);
    expect(ir.nodes.find((n) => n.id === 'r0')).toEqual({ id: 'r0', type: 'their_best_reply', consider: 0 });
    expect(ir.edges).toContainEqual({ from: 'sum', to: 'r3', to_port: 'evaluator' });
    expect(specViolations(ir)).toEqual([]);
  });

  it('accepts every parameter at its limits', () => {
    const inChain = (leaf: BuilderNode): BuilderGraph => {
      const g = chainGraph([]);
      return { nodes: [...g.nodes, leaf], edges: [...g.edges, edge(leaf.id, 'sum', 'evaluators')] };
    };
    for (const points of [IR_LIMITS.points.min, IR_LIMITS.points.max]) {
      expectOk(compile(inChain(node('x', 'eval_key_boards', { points }))));
    }
    for (const playouts of [IR_LIMITS.playouts.min, IR_LIMITS.playouts.max]) {
      expectOk(compile(inChain(node('x', 'eval_rollouts', { points: 1, playouts }))));
    }
    for (const consider of [IR_LIMITS.consider.min, IR_LIMITS.consider.max]) {
      const g = chainGraph(['their']);
      g.nodes = g.nodes.map((n) => (n.id === 'r0' ? { ...n, params: { consider } } : n));
      expectOk(compile(g));
    }
    for (const weight of [IR_LIMITS.weight.min, IR_LIMITS.weight.max, 2.5]) {
      const g = graph([node('p', 'best_scored'), node('w', 'prefer_center', { weight })], [edge('w', 'p', 'scorers'), toOutput('p')]);
      expectOk(compile(g));
    }
  });

  it('injects signed_by from meta and trims the name', () => {
    const g = graph([node('r', 'random_move')], [toOutput('r')]);
    const signedBy = { user_id: 'u-1', display_name: 'Ada' };
    const ir = expectOk(compileGraphToIr(g, { name: '  Ada AI  ', signedBy }));
    expect(ir.signed_by).toEqual(signedBy);
    expect(ir.name).toBe('Ada AI');
  });

  it('round-trips through irToBuilderGraph', () => {
    const ir = expectOk(compile(composedGraph()));
    const again = expectOk(compileGraphToIr(irToBuilderGraph(ir), { name: ir.name, signedBy: null }));
    expect(again).toEqual(ir);
  });

  it('warns about, and leaves out, blocks not connected to Model Output', () => {
    const g = graph([node('r', 'random_move'), node('orphan', 'move_wins_game')], [toOutput('r')]);
    const result = compile(g);
    const ir = expectOk(result);
    expect(ir.nodes.map((n) => n.id)).toEqual(['r']);
    expect(result.ok && result.warnings).toEqual([expect.objectContaining({ code: 'unreachable_node', severity: 'warning', nodeId: 'orphan' })]);
  });
});

describe('compileGraphToIr: determinism', () => {
  it('produces identical JSON regardless of node/edge order, positions and selection', () => {
    const base = composedGraph();
    const reordered: BuilderGraph = {
      nodes: [...base.nodes].reverse().map((n, i) => ({ ...n, position: { x: i * 7, y: -i }, selected: i % 2 === 0 })),
      edges: [...base.edges].reverse().map((e) => ({ ...e, selected: true })),
    };
    const a = JSON.stringify(expectOk(compile(base)));
    expect(JSON.stringify(expectOk(compile(reordered)))).toBe(a);
    expect(JSON.stringify(expectOk(compile(base)))).toBe(a);
  });

  it('emits keys in the same order as the Rust serializer', () => {
    const g = chainGraph([]);
    g.nodes.push(node('m', 'eval_rollouts', { points: 100, playouts: 20 }));
    g.edges.push(edge('m', 'sum', 'evaluators'));
    const ir = expectOk(compile(g));
    expect(Object.keys(ir)).toEqual(['version', 'name', 'signed_by', 'root', 'nodes', 'edges']);
    expect(JSON.stringify(ir.nodes.find((n) => n.id === 'm'))).toBe('{"id":"m","type":"eval_rollouts","points":100,"playouts":20}');
    const spot = expectOk(compile(graph([node('s', 'priority_list'), node('b', 'move_board_is')], [edge('b', 's', 'rule_1'), toOutput('s')])));
    expect(JSON.stringify(spot.nodes.find((n) => n.id === 'b'))).toBe('{"id":"b","type":"move_board_is","spot":"center"}');
  });
});

describe('compileGraphToIr: IR v2', () => {
  it('compiles a rule graph: if_then_else(test, then, otherwise) into Model Output', () => {
    const ir = expectOk(compile(ruleGraph()));
    expect(ir.version).toBe(2);
    expect(ir.root).toBe('rule');
    expect(ir.nodes.map((n) => n.id).sort()).toEqual(['else_move', 'q', 'rule', 'then_move']);
    expect(ir.edges).toEqual([
      { from: 'else_move', to: 'rule', to_port: 'otherwise' },
      { from: 'q', to: 'rule', to_port: 'test' },
      { from: 'then_move', to: 'rule', to_port: 'then' },
    ]);
    expect(specViolations(ir)).toEqual([]);
  });

  it('compiles without the optional otherwise port connected', () => {
    const ir = expectOk(compile(ruleGraph(false)));
    expect(ir.version).toBe(2);
    expect(ir.nodes.some((n) => n.id === 'else_move')).toBe(false);
    expect(specViolations(ir)).toEqual([]);
  });

  it('fails with port_connections when the Question (test) port is empty', () => {
    const g = ruleGraph();
    g.edges = g.edges.filter((e) => e.targetHandle !== 'test');
    expect(errorCodes(compile(g))).toContain('port_connections');
  });

  it('rejects a Question plugged into a Decider port (type_mismatch)', () => {
    const g = graph(
      [node('rule', 'if_then_else'), node('q', 'cell_is_empty', { cell: 4 })],
      [edge('q', 'rule', 'then'), toOutput('rule')],
    );
    expect(errorCodes(compile(g))).toContain('type_mismatch');
  });

  it.each<IrComparison>(['eq', 'neq', 'gt', 'gte', 'lt', 'lte'])('round-trips count_check with comparison %s', (comparison) => {
    const g = graph(
      [node('rule', 'if_then_else'), node('c', 'count_check', { counter: 'moves_played', comparison, value: 5 }), node('m', 'play_center')],
      [edge('c', 'rule', 'test'), edge('m', 'rule', 'then'), toOutput('rule')],
    );
    const ir = expectOk(compile(g));
    expect(ir.nodes.find((n) => n.id === 'c')).toEqual({ id: 'c', type: 'count_check', counter: 'moves_played', comparison, value: 5 });
  });

  it('rejects an out-of-range count_check value and an unknown counter', () => {
    const outOfRangeValue = graph(
      [node('rule', 'if_then_else'), node('c', 'count_check', { counter: 'moves_played', comparison: 'gte', value: 999 }), node('m', 'play_center')],
      [edge('c', 'rule', 'test'), edge('m', 'rule', 'then'), toOutput('rule')],
    );
    expect(errorCodes(compile(outOfRangeValue))).toContain('param_out_of_range');

    // Deliberately invalid enum value, simulating corrupted/foreign data: clampParam only
    // guards writes made through the store, not arbitrary graph input to the compiler.
    const unknownCounter = graph(
      [
        node('rule', 'if_then_else'),
        node('c', 'count_check', { counter: 'not_a_real_counter' as unknown as IrCounter, comparison: 'gte', value: 1 }),
        node('m', 'play_center'),
      ],
      [edge('c', 'rule', 'test'), edge('m', 'rule', 'then'), toOutput('rule')],
    );
    expect(errorCodes(compile(unknownCounter))).toContain('param_out_of_range');
  });

  it('all_of/any_of accept 1..=8 condition inputs and reject 0 and 9', () => {
    const build = (kind: 'all_of' | 'any_of', count: number): BuilderGraph => {
      const conditions = Array.from({ length: count }, (_, i) => node(`q${i}`, 'can_win_now'));
      return graph(
        [node('rule', 'if_then_else'), node('logic', kind), ...conditions, node('m', 'play_center')],
        [
          edge('logic', 'rule', 'test'),
          edge('m', 'rule', 'then'),
          toOutput('rule'),
          ...conditions.map((c) => edge(c.id, 'logic', 'conditions')),
        ],
      );
    };
    for (const kind of ['all_of', 'any_of'] as const) {
      expect(errorCodes(compile(build(kind, 0)))).toContain('port_connections');
      expect(compile(build(kind, 1)).ok).toBe(true);
      expect(compile(build(kind, IR_LIMITS.maxMultiInputs)).ok).toBe(true);
      expect(errorCodes(compile(build(kind, IR_LIMITS.maxMultiInputs + 1)))).toContain('port_connections');
    }
  });

  it('not_this requires exactly one input', () => {
    const build = (count: number): BuilderGraph => {
      const conditions = Array.from({ length: count }, (_, i) => node(`q${i}`, 'can_win_now'));
      return graph(
        [node('rule', 'if_then_else'), node('neg', 'not_this'), ...conditions, node('m', 'play_center')],
        [
          edge('neg', 'rule', 'test'),
          edge('m', 'rule', 'then'),
          toOutput('rule'),
          ...conditions.map((c) => edge(c.id, 'neg', 'condition')),
        ],
      );
    };
    expect(errorCodes(compile(build(0)))).toContain('port_connections');
    expect(compile(build(1)).ok).toBe(true);
    expect(errorCodes(compile(build(2)))).toContain('port_connections');
  });

  it('emits the lowest version that fits: 1 for v1 kinds, 2 with a v2 kind, 3 with a glass-box kind', () => {
    expect(expectOk(compile(scoredGraph())).version).toBe(1);
    expect(expectOk(compile(ruleGraph())).version).toBe(2);
    expect(expectOk(compile(composedGraph())).version).toBe(3);
    expect(expectOk(compile(chainGraph())).version).toBe(3);
  });

  it('produces identical JSON for the same v2 graph compiled twice', () => {
    const a = JSON.stringify(expectOk(compile(ruleGraph())));
    const b = JSON.stringify(expectOk(compile(ruleGraph())));
    expect(a).toBe(b);
  });
});

describe('compileGraphToIr: rule violations', () => {
  const one = (n = node('r', 'random_move')) => graph([n], [toOutput(n.id)]);

  it('requires a name of at most 40 characters', () => {
    expect(errorCodes(compile(one(), '   '))).toContain('invalid_name');
    expect(errorCodes(compile(one(), 'x'.repeat(41)))).toContain('invalid_name');
    expect(compile(one(), 'x'.repeat(40)).ok).toBe(true);
  });

  it('requires 1..=32 blocks', () => {
    expect(errorCodes(compile(graph([], [])))).toContain('node_count');
    const many = Array.from({ length: IR_LIMITS.maxNodes + 1 }, (_, i) => node(`r${i}`, 'random_move'));
    expect(errorCodes(compile(graph(many, [toOutput('r0')])))).toContain('node_count');
    const max = many.slice(0, IR_LIMITS.maxNodes);
    expect(compile(graph(max, [toOutput('r0')])).ok).toBe(true);
  });

  it('rejects empty and over-long ids', () => {
    expect(errorCodes(compile(one(node('', 'random_move'))))).toContain('invalid_id');
    const long = 'x'.repeat(IR_LIMITS.maxIdLength + 1);
    expect(errorCodes(compile(one(node(long, 'random_move'))))).toContain('invalid_id');
    expect(compile(one(node('x'.repeat(IR_LIMITS.maxIdLength), 'random_move'))).ok).toBe(true);
  });

  it('rejects duplicate node ids', () => {
    const g = graph([node('a', 'random_move'), node('a', 'random_move')], [toOutput('a')]);
    expect(errorCodes(compile(g))).toContain('duplicate_node_id');
  });

  /** A valid graph that consumes block `x` by its output type (and feeds its required inputs). */
  function inContext(x: BuilderNode): BuilderGraph {
    const type = IR_NODE_SPECS[x.kind as IrNodeType].output;
    if (type === 'scorer') return graph([node('p', 'best_scored'), x], [edge('x', 'p', 'scorers'), toOutput('p')]);
    if (type === 'move_check') return graph([node('p', 'priority_list'), x], [edge('x', 'p', 'rule_1'), toOutput('p')]);
    if (type === 'evaluator') {
      const g = chainGraph([]);
      g.nodes.push(x);
      g.edges.push(edge('x', 'sum', 'evaluators'));
      if (x.kind === 'their_best_reply') {
        g.nodes.push(node('leaf', 'eval_centers'));
        g.edges.push(edge('leaf', 'x', 'evaluator'));
      }
      return g;
    }
    return one(x);
  }

  it.each<[string, IrNodeType, Record<string, number | string>]>([
    ['points above 10000', 'eval_boards_won', { points: 20000 }],
    ['negative points', 'eval_centers', { points: -1 }],
    ['fractional points', 'eval_tempo', { points: 2.5 }],
    ['missing points', 'eval_game_over', {}],
    ['playouts 0', 'eval_rollouts', { points: 1, playouts: 0 }],
    ['playouts 201', 'eval_rollouts', { points: 1, playouts: 201 }],
    ['fractional playouts', 'eval_rollouts', { points: 1, playouts: 10.5 }],
    ['consider 82', 'their_best_reply', { consider: 82 }],
    ['unknown spot', 'move_board_is', { spot: 'middle' }],
    ['negative weight', 'random_noise', { weight: -0.5 }],
    ['weight above 10', 'prefer_center', { weight: 10.5 }],
    ['NaN weight', 'prefer_corner', { weight: Number.NaN }],
    ['Infinity weight', 'squeeze', { weight: Number.POSITIVE_INFINITY }],
  ])('rejects out-of-range parameter: %s', (_label, kind, params) => {
    const result = compile(inContext(node('x', kind, params)));
    expect(errorCodes(result)).toContain('param_out_of_range');
    expect(!result.ok && result.errors.find((e) => e.code === 'param_out_of_range')?.nodeId).toBe('x');
  });

  it('rejects edges that reference unknown nodes', () => {
    const g = graph([node('r', 'random_move')], [toOutput('r'), edge('ghost', 'r', 'x')]);
    expect(errorCodes(compile(g))).toContain('unknown_node');
    const h = graph([node('r', 'random_move')], [toOutput('r'), edge('r', 'ghost', 'x')]);
    expect(errorCodes(compile(h))).toContain('unknown_node');
  });

  it('rejects edges to ports that do not exist', () => {
    const g = graph([node('a', 'random_move'), node('b', 'random_move')], [toOutput('a'), edge('b', 'a', 'fallback')]);
    expect(errorCodes(compile(g))).toContain('unknown_port');
    const h = graph([node('w', 'priority_list'), node('a', 'random_move')], [toOutput('w'), edge('a', 'w', 'scorers')]);
    expect(errorCodes(compile(h))).toContain('unknown_port');
  });

  it('rejects duplicate edges', () => {
    const g = graph(
      [node('w', 'priority_list'), node('a', 'move_wins_game')],
      [toOutput('w'), edge('a', 'w', 'rule_1'), edge('a', 'w', 'rule_1')],
    );
    expect(errorCodes(compile(g))).toContain('duplicate_edge');
  });

  it('rejects port type mismatches', () => {
    const scorerIntoRule = graph(
      [node('w', 'priority_list'), node('c', 'prefer_center')],
      [toOutput('w'), edge('c', 'w', 'rule_1')],
    );
    expect(errorCodes(compile(scorerIntoRule))).toContain('type_mismatch');
    const evaluatorIntoMoveCheck = chainGraph([]);
    evaluatorIntoMoveCheck.nodes.push(node('not', 'move_not'));
    evaluatorIntoMoveCheck.edges.push(edge('won', 'not', 'check'));
    expect(errorCodes(compile(evaluatorIntoMoveCheck))).toContain('type_mismatch');
    const selectorIntoScorers = graph(
      [node('p', 'best_scored'), node('a', 'random_move')],
      [toOutput('p'), edge('a', 'p', 'scorers')],
    );
    expect(errorCodes(compile(selectorIntoScorers))).toContain('type_mismatch');
    const scorerAsRoot = graph([node('c', 'prefer_center')], [toOutput('c')]);
    expect(errorCodes(compile(scorerAsRoot))).toContain('type_mismatch');
  });

  it('rejects an edge coming out of Model Output', () => {
    const g = graph([node('w', 'priority_list')], [toOutput('w'), edge(OUTPUT_NODE_ID, 'w', 'rule_1')]);
    expect(errorCodes(compile(g))).toContain('type_mismatch');
  });

  it('enforces input arity: evaluator needs exactly one, scorers 1..=8, tie-break 0..=8', () => {
    const noEvaluator = chainGraph([]);
    noEvaluator.edges = noEvaluator.edges.filter((e) => e.target !== 'after');
    expect(errorCodes(compile(noEvaluator))).toContain('port_connections');
    const noScorers = graph([node('p', 'best_scored')], [toOutput('p')]);
    expect(errorCodes(compile(noScorers))).toContain('port_connections');

    const twoEvaluators = chainGraph([]);
    twoEvaluators.edges.push(edge('won', 'after', 'evaluator'));
    expect(errorCodes(compile(twoEvaluators))).toContain('port_connections');

    const tiebreak = (count: number): BuilderGraph =>
      graph(
        [node('s', 'priority_list'), ...Array.from({ length: count }, (_, i) => node(`t${i}`, 'prefer_center'))],
        [toOutput('s'), ...Array.from({ length: count }, (_, i) => edge(`t${i}`, 's', 'tiebreak'))],
      );
    expect(compile(tiebreak(0)).ok).toBe(true);
    expect(compile(tiebreak(IR_LIMITS.maxMultiInputs)).ok).toBe(true);
    expect(errorCodes(compile(tiebreak(IR_LIMITS.maxMultiInputs + 1)))).toContain('port_connections');

    const scorers = (count: number): BuilderGraph =>
      graph(
        [node('p', 'best_scored'), ...Array.from({ length: count }, (_, i) => node(`s${i}`, 'prefer_center'))],
        [toOutput('p'), ...Array.from({ length: count }, (_, i) => edge(`s${i}`, 'p', 'scorers'))],
      );
    expect(compile(scorers(IR_LIMITS.maxMultiInputs)).ok).toBe(true);
    expect(errorCodes(compile(scorers(IR_LIMITS.maxMultiInputs + 1)))).toContain('port_connections');
  });

  it('requires a Decider plugged into Model Output', () => {
    const g = graph([node('r', 'random_move')], []);
    expect(errorCodes(compile(g))).toContain('invalid_root');
    expect(errorCodes(compile({ nodes: [node('r', 'random_move')], edges: [] }))).toContain('invalid_root');
  });

  it('rejects cycles', () => {
    const g = chainGraph([]);
    g.nodes.push(node('s2', 'eval_sum'));
    g.edges.push(edge('s2', 'sum', 'evaluators'), edge('sum', 's2', 'evaluators'));
    expect(errorCodes(compile(g))).toContain('cycle');
  });

  it('rejects a self loop', () => {
    const g = chainGraph([]);
    g.edges.push(edge('sum', 'sum', 'evaluators'));
    expect(errorCodes(compile(g))).toContain('cycle');
  });

  it('reports all problems at once and points at the offending block', () => {
    const g = graph([node('p', 'best_scored'), node('m', 'eval_boards_won', { points: 99999 })], [toOutput('p')]);
    const result = compile(g);
    expect(errorCodes(result)).toEqual(expect.arrayContaining(['param_out_of_range', 'port_connections']));
    expect(!result.ok && result.errors.map((e) => e.nodeId)).toEqual(expect.arrayContaining(['p', 'm']));
  });
});

describe('compileGraphToIr: compiled output matches the IR contract', () => {
  // Small seeded PRNG so failures are reproducible.
  function prng(seed: number): () => number {
    let s = seed;
    return () => {
      s = (s * 1664525 + 1013904223) % 4294967296;
      return s / 4294967296;
    };
  }
  // Object.keys loses the key type; IR_NODE_SPECS is keyed by IrNodeType.
  const KINDS = Object.keys(IR_NODE_SPECS) as IrNodeType[];

  it('every graph that compiles satisfies IR_NODE_SPECS/IR_LIMITS (random graphs)', () => {
    const rand = prng(42);
    const pick = <T,>(xs: readonly T[]): T => xs[Math.floor(rand() * xs.length)] as T;
    let compiled = 0;
    for (let i = 0; i < 3000; i++) {
      // Mostly in-range params (10% out of range) and mostly real port names, so many graphs compile.
      const bad = () => rand() < 0.1;
      const nodes = Array.from({ length: 1 + Math.floor(rand() * 7) }, (_, k) => {
        const kind = pick(KINDS);
        return node(`n${k}`, kind, {
          playouts: bad() ? 0 : 1 + Math.floor(rand() * 200),
          weight: bad() ? -1 : Math.floor(rand() * 11),
          points: bad() ? 20000 : Math.floor(rand() * 10001),
          consider: bad() ? 90 : Math.floor(rand() * 82),
          spot: 'edge',
        });
      });
      // Nodes here are never `model_output`, so `kind` is an IrNodeType (hence the casts below).
      // Wire each input port to type-correct sources (sometimes omitted or doubled), then pick a root.
      const edges = nodes.flatMap((target) =>
        IR_NODE_SPECS[target.kind as IrNodeType].inputs.flatMap((port) => {
          const sources = nodes.filter((n) => IR_NODE_SPECS[n.kind as IrNodeType].output === port.type);
          if (sources.length === 0 || rand() < 0.1) return [];
          const count = port.multi ? 1 + Math.floor(rand() * 3) : rand() < 0.1 ? 2 : 1;
          return Array.from({ length: count }, () => edge(pick(sources).id, target.id, port.name));
        }),
      );
      edges.push(toOutput(pick(nodes).id));
      const result = compile(graph(nodes, edges));
      if (result.ok) {
        compiled++;
        expect(specViolations(result.ir)).toEqual([]);
      }
    }
    // The property is only meaningful if a decent share of random graphs actually compile.
    expect(compiled).toBeGreaterThan(100);
  });

  it('a hand-broken IR is caught by the spec checker (sanity check of the checker itself)', () => {
    const ir = expectOk(compile(scoredGraph()));
    const broken: IrModel = { ...ir, edges: ir.edges.filter((e) => e.to_port !== 'scorers') };
    expect(specViolations(broken)).not.toEqual([]);
  });
});

describe('compileGraphToIr: glass-box rules', () => {
  it('accepts an alternating chain and rejects two opponent replies in a row, naming the second', () => {
    expect(compile(chainGraph(['their', 'my', 'their'])).ok).toBe(true);
    const result = compile(chainGraph(['their', 'their']));
    expect(errorCodes(result)).toEqual(['reply_alternation']);
    const issue = !result.ok ? result.errors[0] : undefined;
    expect(issue?.nodeId).toBe('r1');
    expect(issue?.message).toMatch(/your turn/);
  });

  it('rejects My Best Reply directly after After My Move', () => {
    const result = compile(chainGraph(['my']));
    expect(errorCodes(result)).toEqual(['reply_alternation']);
    expect(!result.ok && result.errors[0].nodeId).toBe('r0');
  });

  it('flips the side through quick_look too', () => {
    const g = chainGraph(['their']);
    g.nodes.push(node('peek', 'their_best_reply'), node('leaf', 'eval_centers'));
    g.edges.push(edge('peek', 'r0', 'quick_look'), edge('leaf', 'peek', 'evaluator'));
    expect(errorCodes(compile(g))).toEqual(['reply_alternation']);
  });

  it('warns about a Sieve with no rules and no tie-break, but compiles it', () => {
    const result = compile(graph([node('s', 'priority_list')], [toOutput('s')]));
    expect(result.ok).toBe(true);
    expect(result.ok && result.warnings).toEqual([expect.objectContaining({ code: 'empty_sieve', severity: 'warning', nodeId: 's' })]);
    expect(compile(composedGraph()).ok && (compile(composedGraph()) as { warnings: unknown[] }).warnings).toEqual([]);
  });

  it('names removed black-box blocks as unknown_node with a dedicated message', () => {
    const issues = unknownKindIssues([
      { id: 'a', type: 'minimax', depth: 3 },
      { id: 'b', type: 'prefer_center', weight: 1 },
      { id: 'c', type: 'win_or_block' },
      { id: 'd', type: 'teleport' },
    ]);
    expect(issues.map((i) => [i.code, i.nodeId])).toEqual([
      ['unknown_node', 'a'],
      ['unknown_node', 'c'],
      ['unknown_node', 'd'],
    ]);
    expect(issues[0].message).toMatch(/removed \(black box\)/);
    expect(issues[2].message).not.toMatch(/black box/);
  });
});

describe('demo model templates', () => {
  it.each([
    ['guide demo', createDemoModel()],
    ['search demo (depth 3)', createSearchDemoModel('Think Ahead')],
    ['search demo (depth 5)', createSearchDemoModel('Think Ahead', 4)],
  ])('%s round-trips through the canvas graph and compiles to the same valid model', (_label, demo) => {
    const result = compile(irToBuilderGraph(demo), demo.name);
    const ir = expectOk(result);
    expect(result.ok && result.warnings).toEqual([]);
    expect(specViolations(ir)).toEqual([]);
    expect(ir).toEqual(demo);
    expect(JSON.stringify(ir)).not.toMatch(/minimax|flat_monte_carlo|win_or_block/);
  });
});
