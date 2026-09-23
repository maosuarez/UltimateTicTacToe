// tournamentSeedModels.ts — ten distinct, valid custom AI models used to
// exercise the local tournament end to end (from simple one-block Deciders to
// v2 rule-based models and v3 glass-box Sieves and hand-built search chains). Unsigned here; seedTournamentModels.ts signs them
// with the current user through the regular builder save flow.
// Mirrored as JSON in src-tauri/tests/fixtures/tournament_seed_models.json for
// the native tournament test (kept in sync by tournamentSeedModels.test.ts).

import type { IrEdge, IrModel, IrNode } from '@ultimate-tricki/types';

const base = { signed_by: null } as const;

/** The old "Win or Block" as a Sieve: rule 1 wins the game, rule 2 never hands the opponent a win. */
const guard = (id: string): { nodes: IrNode[]; edges: IrEdge[] } => ({
  nodes: [
    { id, type: 'priority_list' },
    { id: 'move_wins_game_1', type: 'move_wins_game' },
    { id: 'move_not_1', type: 'move_not' },
    { id: 'move_sends_to_game_threat_1', type: 'move_sends_to_game_threat' },
  ],
  edges: [
    { from: 'move_wins_game_1', to: id, to_port: 'rule_1' },
    { from: 'move_not_1', to: id, to_port: 'rule_2' },
    { from: 'move_sends_to_game_threat_1', to: 'move_not_1', to_port: 'check' },
  ],
});

/** Two-ply look-ahead (the old depth-2 minimax): After My Move <- Their Best Reply <- Hard evaluation. */
const lookAhead = (id: string): { nodes: IrNode[]; edges: IrEdge[] } => ({
  nodes: [
    { id, type: 'best_scored' },
    { id: 'after_my_move_1', type: 'after_my_move' },
    { id: 'their_best_reply_1', type: 'their_best_reply', consider: 0 },
    { id: 'eval_sum_1', type: 'eval_sum' },
    { id: 'eval_game_over_1', type: 'eval_game_over', points: 10000 },
    { id: 'eval_boards_won_1', type: 'eval_boards_won', points: 100 },
    { id: 'eval_two_in_row_1', type: 'eval_two_in_row', points: 10 },
    { id: 'eval_centers_1', type: 'eval_centers', points: 5 },
  ],
  edges: [
    { from: 'after_my_move_1', to: id, to_port: 'scorers' },
    { from: 'their_best_reply_1', to: 'after_my_move_1', to_port: 'evaluator' },
    { from: 'eval_sum_1', to: 'their_best_reply_1', to_port: 'evaluator' },
    { from: 'eval_game_over_1', to: 'eval_sum_1', to_port: 'evaluators' },
    { from: 'eval_boards_won_1', to: 'eval_sum_1', to_port: 'evaluators' },
    { from: 'eval_two_in_row_1', to: 'eval_sum_1', to_port: 'evaluators' },
    { from: 'eval_centers_1', to: 'eval_sum_1', to_port: 'evaluators' },
  ],
});

export const TOURNAMENT_SEED_MODELS: readonly IrModel[] = [
  {
    ...base,
    version: 1,
    name: 'Azar Puro',
    root: 'random_move_1',
    nodes: [{ id: 'random_move_1', type: 'random_move' }],
    edges: [],
  },
  {
    ...base,
    version: 2,
    name: 'Centralista',
    root: 'play_center_1',
    nodes: [{ id: 'play_center_1', type: 'play_center' }],
    edges: [],
  },
  {
    ...base,
    version: 2,
    name: 'Esquinero',
    root: 'play_corner_1',
    nodes: [{ id: 'play_corner_1', type: 'play_corner' }],
    edges: [],
  },
  {
    ...base,
    version: 3,
    name: 'Muro',
    root: 'priority_list_1',
    nodes: [...guard('priority_list_1').nodes, { id: 'prefer_center_1', type: 'prefer_center', weight: 5 }],
    edges: [...guard('priority_list_1').edges, { from: 'prefer_center_1', to: 'priority_list_1', to_port: 'tiebreak' }],
  },
  {
    ...base,
    version: 3,
    name: 'Heurística Inteligente',
    root: 'priority_list_1',
    nodes: [
      ...guard('priority_list_1').nodes,
      { id: 'prefer_center_1', type: 'prefer_center', weight: 5 },
      { id: 'prefer_corner_1', type: 'prefer_corner', weight: 3 },
      { id: 'random_noise_1', type: 'random_noise', weight: 1 },
    ],
    edges: [
      ...guard('priority_list_1').edges,
      { from: 'prefer_center_1', to: 'priority_list_1', to_port: 'tiebreak' },
      { from: 'prefer_corner_1', to: 'priority_list_1', to_port: 'tiebreak' },
      { from: 'random_noise_1', to: 'priority_list_1', to_port: 'tiebreak' },
    ],
  },
  {
    ...base,
    version: 3,
    name: 'Estratega',
    root: 'best_scored_1',
    ...lookAhead('best_scored_1'),
  },
  {
    ...base,
    version: 3,
    name: 'Montecarlo',
    root: 'best_scored_1',
    nodes: [
      { id: 'best_scored_1', type: 'best_scored' },
      { id: 'after_my_move_1', type: 'after_my_move' },
      { id: 'eval_rollouts_1', type: 'eval_rollouts', points: 100, playouts: 30 },
    ],
    edges: [
      { from: 'after_my_move_1', to: 'best_scored_1', to_port: 'scorers' },
      { from: 'eval_rollouts_1', to: 'after_my_move_1', to_port: 'evaluator' },
    ],
  },
  {
    ...base,
    version: 3,
    name: 'Defensor Condicional',
    root: 'if_then_else_1',
    nodes: [
      { id: 'if_then_else_1', type: 'if_then_else' },
      { id: 'opponent_can_win_now_1', type: 'opponent_can_win_now' },
      ...guard('priority_list_1').nodes,
      { id: 'best_scored_1', type: 'best_scored' },
      { id: 'prefer_center_1', type: 'prefer_center', weight: 6 },
      { id: 'prefer_corner_1', type: 'prefer_corner', weight: 2 },
    ],
    edges: [
      { from: 'opponent_can_win_now_1', to: 'if_then_else_1', to_port: 'test' },
      { from: 'priority_list_1', to: 'if_then_else_1', to_port: 'then' },
      { from: 'best_scored_1', to: 'if_then_else_1', to_port: 'otherwise' },
      ...guard('priority_list_1').edges,
      { from: 'prefer_center_1', to: 'best_scored_1', to_port: 'scorers' },
      { from: 'prefer_corner_1', to: 'best_scored_1', to_port: 'scorers' },
    ],
  },
  {
    ...base,
    version: 3,
    name: 'Oportunista',
    root: 'if_then_else_1',
    nodes: [
      { id: 'if_then_else_1', type: 'if_then_else' },
      { id: 'can_win_now_1', type: 'can_win_now' },
      ...guard('priority_list_1').nodes,
      { id: 'prefer_corner_1', type: 'prefer_corner', weight: 4 },
      { id: 'if_then_else_2', type: 'if_then_else' },
      { id: 'cell_is_empty_1', type: 'cell_is_empty', cell: 4 },
      { id: 'play_center_1', type: 'play_center' },
      { id: 'play_cell_1', type: 'play_cell', cell: 0 },
    ],
    edges: [
      { from: 'can_win_now_1', to: 'if_then_else_1', to_port: 'test' },
      { from: 'priority_list_1', to: 'if_then_else_1', to_port: 'then' },
      { from: 'if_then_else_2', to: 'if_then_else_1', to_port: 'otherwise' },
      ...guard('priority_list_1').edges,
      { from: 'prefer_corner_1', to: 'priority_list_1', to_port: 'tiebreak' },
      { from: 'cell_is_empty_1', to: 'if_then_else_2', to_port: 'test' },
      { from: 'play_center_1', to: 'if_then_else_2', to_port: 'then' },
      { from: 'play_cell_1', to: 'if_then_else_2', to_port: 'otherwise' },
    ],
  },
  {
    ...base,
    version: 3,
    name: 'Táctico Temprano',
    root: 'if_then_else_1',
    nodes: [
      { id: 'if_then_else_1', type: 'if_then_else' },
      { id: 'all_of_1', type: 'all_of' },
      { id: 'count_check_1', type: 'count_check', counter: 'moves_played', comparison: 'lt', value: 12 },
      { id: 'not_this_1', type: 'not_this' },
      { id: 'opponent_can_win_now_1', type: 'opponent_can_win_now' },
      { id: 'best_scored_1', type: 'best_scored' },
      { id: 'prefer_corner_1', type: 'prefer_corner', weight: 6 },
      { id: 'random_noise_1', type: 'random_noise', weight: 2 },
      ...lookAhead('best_scored_2').nodes,
    ],
    edges: [
      { from: 'all_of_1', to: 'if_then_else_1', to_port: 'test' },
      { from: 'best_scored_1', to: 'if_then_else_1', to_port: 'then' },
      { from: 'best_scored_2', to: 'if_then_else_1', to_port: 'otherwise' },
      { from: 'count_check_1', to: 'all_of_1', to_port: 'conditions' },
      { from: 'not_this_1', to: 'all_of_1', to_port: 'conditions' },
      { from: 'opponent_can_win_now_1', to: 'not_this_1', to_port: 'condition' },
      { from: 'prefer_corner_1', to: 'best_scored_1', to_port: 'scorers' },
      { from: 'random_noise_1', to: 'best_scored_1', to_port: 'scorers' },
      ...lookAhead('best_scored_2').edges,
    ],
  },
];
