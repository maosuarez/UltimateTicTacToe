// tournamentSeedModels.ts — ten distinct, valid custom AI models used to
// exercise the local tournament end to end (from simple one-block Deciders to
// v2 rule-based models). Unsigned here; seedTournamentModels.ts signs them
// with the current user through the regular builder save flow.
// Mirrored as JSON in src-tauri/tests/fixtures/tournament_seed_models.json for
// the native tournament test (kept in sync by tournamentSeedModels.test.ts).

import type { IrModel } from '@ultimate-tricki/types';

const base = { signed_by: null } as const;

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
    version: 2,
    name: 'Muro',
    root: 'win_or_block_1',
    nodes: [
      { id: 'win_or_block_1', type: 'win_or_block' },
      { id: 'play_center_1', type: 'play_center' },
    ],
    edges: [{ from: 'play_center_1', to: 'win_or_block_1', to_port: 'fallback' }],
  },
  {
    ...base,
    version: 1,
    name: 'Heurística Inteligente',
    root: 'win_or_block_1',
    nodes: [
      { id: 'win_or_block_1', type: 'win_or_block' },
      { id: 'best_scored_1', type: 'best_scored' },
      { id: 'prefer_center_1', type: 'prefer_center', weight: 5 },
      { id: 'prefer_corner_1', type: 'prefer_corner', weight: 3 },
      { id: 'random_noise_1', type: 'random_noise', weight: 1 },
    ],
    edges: [
      { from: 'best_scored_1', to: 'win_or_block_1', to_port: 'fallback' },
      { from: 'prefer_center_1', to: 'best_scored_1', to_port: 'scorers' },
      { from: 'prefer_corner_1', to: 'best_scored_1', to_port: 'scorers' },
      { from: 'random_noise_1', to: 'best_scored_1', to_port: 'scorers' },
    ],
  },
  {
    ...base,
    version: 1,
    name: 'Estratega Minimax',
    root: 'minimax_1',
    nodes: [{ id: 'minimax_1', type: 'minimax', depth: 2 }],
    edges: [],
  },
  {
    ...base,
    version: 1,
    name: 'Montecarlo',
    root: 'flat_monte_carlo_1',
    nodes: [{ id: 'flat_monte_carlo_1', type: 'flat_monte_carlo', playouts: 30 }],
    edges: [],
  },
  {
    ...base,
    version: 2,
    name: 'Defensor Condicional',
    root: 'if_then_else_1',
    nodes: [
      { id: 'if_then_else_1', type: 'if_then_else' },
      { id: 'opponent_can_win_now_1', type: 'opponent_can_win_now' },
      { id: 'win_or_block_1', type: 'win_or_block' },
      { id: 'random_move_1', type: 'random_move' },
      { id: 'best_scored_1', type: 'best_scored' },
      { id: 'prefer_center_1', type: 'prefer_center', weight: 6 },
      { id: 'prefer_corner_1', type: 'prefer_corner', weight: 2 },
    ],
    edges: [
      { from: 'opponent_can_win_now_1', to: 'if_then_else_1', to_port: 'test' },
      { from: 'win_or_block_1', to: 'if_then_else_1', to_port: 'then' },
      { from: 'best_scored_1', to: 'if_then_else_1', to_port: 'otherwise' },
      { from: 'random_move_1', to: 'win_or_block_1', to_port: 'fallback' },
      { from: 'prefer_center_1', to: 'best_scored_1', to_port: 'scorers' },
      { from: 'prefer_corner_1', to: 'best_scored_1', to_port: 'scorers' },
    ],
  },
  {
    ...base,
    version: 2,
    name: 'Oportunista',
    root: 'if_then_else_1',
    nodes: [
      { id: 'if_then_else_1', type: 'if_then_else' },
      { id: 'can_win_now_1', type: 'can_win_now' },
      { id: 'win_or_block_1', type: 'win_or_block' },
      { id: 'play_corner_1', type: 'play_corner' },
      { id: 'if_then_else_2', type: 'if_then_else' },
      { id: 'cell_is_empty_1', type: 'cell_is_empty', cell: 4 },
      { id: 'play_center_1', type: 'play_center' },
      { id: 'play_cell_1', type: 'play_cell', cell: 0 },
    ],
    edges: [
      { from: 'can_win_now_1', to: 'if_then_else_1', to_port: 'test' },
      { from: 'win_or_block_1', to: 'if_then_else_1', to_port: 'then' },
      { from: 'if_then_else_2', to: 'if_then_else_1', to_port: 'otherwise' },
      { from: 'play_corner_1', to: 'win_or_block_1', to_port: 'fallback' },
      { from: 'cell_is_empty_1', to: 'if_then_else_2', to_port: 'test' },
      { from: 'play_center_1', to: 'if_then_else_2', to_port: 'then' },
      { from: 'play_cell_1', to: 'if_then_else_2', to_port: 'otherwise' },
    ],
  },
  {
    ...base,
    version: 2,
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
      { id: 'minimax_1', type: 'minimax', depth: 2 },
    ],
    edges: [
      { from: 'all_of_1', to: 'if_then_else_1', to_port: 'test' },
      { from: 'best_scored_1', to: 'if_then_else_1', to_port: 'then' },
      { from: 'minimax_1', to: 'if_then_else_1', to_port: 'otherwise' },
      { from: 'count_check_1', to: 'all_of_1', to_port: 'conditions' },
      { from: 'not_this_1', to: 'all_of_1', to_port: 'conditions' },
      { from: 'opponent_can_win_now_1', to: 'not_this_1', to_port: 'condition' },
      { from: 'prefer_corner_1', to: 'best_scored_1', to_port: 'scorers' },
      { from: 'random_noise_1', to: 'best_scored_1', to_port: 'scorers' },
    ],
  },
];
