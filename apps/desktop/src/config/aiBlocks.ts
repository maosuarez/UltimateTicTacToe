// aiBlocks.ts — human-facing catalog of the AI Builder blocks. The structural
// contract (ports, output types, limits) lives in IR_NODE_SPECS / IR_LIMITS.
// "Decider" is the friendly name for the IR port type `selector`, "Scorer"
// for `scorer`, "Question" for `condition`, "Evaluator" for `evaluator` and
// "Move Check" for `move_check`.

import { IR_LIMITS } from '@ultimate-tricki/types';
import type { IrComparison, IrCounter, IrNodeType, IrPortType, IrSpot } from '@ultimate-tricki/types';
import type { BuilderNodeKind, NumericParamKey } from '@/types/aiBuilder.types';

export interface NumberParamSpec {
  kind: 'number';
  key: NumericParamKey;
  label: string;
  hint: string;
  min: number;
  max: number;
  step: number;
}

export interface CounterParamSpec {
  kind: 'enum';
  key: 'counter';
  label: string;
  hint: string;
  options: ReadonlyArray<{ value: IrCounter; label: string }>;
}

export interface ComparisonParamSpec {
  kind: 'enum';
  key: 'comparison';
  label: string;
  hint: string;
  options: ReadonlyArray<{ value: IrComparison; label: string }>;
}

export interface SpotParamSpec {
  kind: 'enum';
  key: 'spot';
  label: string;
  hint: string;
  options: ReadonlyArray<{ value: IrSpot; label: string }>;
}

/** One editable parameter of a block. A block can have zero, one or several. */
export type ParamSpec = NumberParamSpec | CounterParamSpec | ComparisonParamSpec | SpotParamSpec;

export interface BlockInfo {
  label: string;
  description: string;
  /** Empty for blocks with no editable parameters. */
  params: readonly ParamSpec[];
}

const WEIGHT_PARAM: Omit<NumberParamSpec, 'hint'> = {
  kind: 'number',
  key: 'weight',
  label: 'Strength',
  min: IR_LIMITS.weight.min,
  max: IR_LIMITS.weight.max,
  step: 0.5,
};

const CELL_PARAM: Omit<NumberParamSpec, 'hint'> = {
  kind: 'number',
  key: 'cell',
  label: 'Square',
  min: IR_LIMITS.cell.min,
  max: IR_LIMITS.cell.max,
  step: 1,
};

const POINTS_PARAM: NumberParamSpec = {
  kind: 'number',
  key: 'points',
  label: 'Points',
  hint: 'How many points each unit is worth.',
  min: IR_LIMITS.points.min,
  max: IR_LIMITS.points.max,
  step: 1,
};

const CONSIDER_PARAM: NumberParamSpec = {
  kind: 'number',
  key: 'consider',
  label: 'Replies to consider',
  hint: 'Only search this many of the most promising replies (0 = all). Fewer is faster but can miss things.',
  min: IR_LIMITS.consider.min,
  max: IR_LIMITS.consider.max,
  step: 1,
};

const SPOT_OPTIONS: ReadonlyArray<{ value: IrSpot; label: string }> = [
  { value: 'center', label: 'Center board' },
  { value: 'corner', label: 'A corner board' },
  { value: 'edge', label: 'An edge board' },
];

const SPOT_PARAM: Omit<SpotParamSpec, 'hint'> = { kind: 'enum', key: 'spot', label: 'Board spot', options: SPOT_OPTIONS };

const COUNTER_OPTIONS: ReadonlyArray<{ value: IrCounter; label: string }> = [
  { value: 'empty_cells_in_board', label: 'Open squares in the small board' },
  { value: 'my_marks_in_board', label: 'My marks in the small board' },
  { value: 'opponent_marks_in_board', label: "Opponent's marks in the small board" },
  { value: 'moves_played', label: 'Moves played so far' },
  { value: 'my_sub_boards', label: 'Small boards I have won' },
  { value: 'opponent_sub_boards', label: 'Small boards the opponent has won' },
];

const COMPARISON_OPTIONS: ReadonlyArray<{ value: IrComparison; label: string }> = [
  { value: 'eq', label: 'is exactly' },
  { value: 'neq', label: 'is not' },
  { value: 'gt', label: 'is more than' },
  { value: 'gte', label: 'is at least' },
  { value: 'lt', label: 'is less than' },
  { value: 'lte', label: 'is at most' },
];

export const BLOCK_INFO: Record<IrNodeType, BlockInfo> = {
  random_move: {
    label: 'Random Move',
    description: 'Plays any allowed move at random.',
    params: [],
  },
  best_scored: {
    label: 'Best Score',
    description: 'Gives every allowed move points using the Scorers plugged in, then plays the highest.',
    params: [],
  },
  prefer_center: {
    label: 'Likes the Center',
    description: 'Gives points to the middle square of a small board.',
    params: [{ ...WEIGHT_PARAM, hint: 'How many points the center is worth.' }],
  },
  prefer_corner: {
    label: 'Likes Corners',
    description: 'Gives points to the four corner squares of a small board.',
    params: [{ ...WEIGHT_PARAM, hint: 'How many points each corner is worth.' }],
  },
  random_noise: {
    label: 'Add Some Luck',
    description: 'Adds a random nudge to every score so the AI is less predictable.',
    params: [{ ...WEIGHT_PARAM, hint: 'How big the random nudge can be.' }],
  },
  cell_is_empty: {
    label: 'Is This Square Empty?',
    description: 'Checks if a certain square in the small board is still open to play.',
    params: [{ ...CELL_PARAM, hint: 'Which square to check (0 is top-left, 8 is bottom-right).' }],
  },
  count_check: {
    label: 'Count Something',
    description: "Compares a number about the game right now, like how many marks you have, to a number you pick.",
    params: [
      {
        kind: 'enum',
        key: 'counter',
        label: 'What to count',
        hint: 'The thing this Question keeps track of.',
        options: COUNTER_OPTIONS,
      },
      {
        kind: 'enum',
        key: 'comparison',
        label: 'Compared to',
        hint: 'How the count should relate to your number.',
        options: COMPARISON_OPTIONS,
      },
      {
        kind: 'number',
        key: 'value',
        label: 'Number',
        hint: 'The number to compare the count against.',
        min: IR_LIMITS.sensorValue.min,
        max: IR_LIMITS.sensorValue.max,
        step: 1,
      },
    ],
  },
  can_win_now: {
    label: 'Can I Win Right Now?',
    description: 'Checks if any allowed move would win the whole game immediately.',
    params: [],
  },
  opponent_can_win_now: {
    label: 'Would They Win Next?',
    description: "Checks if, after one of your moves, the opponent could win the whole game on their turn.",
    params: [],
  },
  all_of: {
    label: 'All Of These',
    description: 'True only when every Question plugged in is true.',
    params: [],
  },
  any_of: {
    label: 'Any Of These',
    description: 'True when at least one Question plugged in is true.',
    params: [],
  },
  not_this: {
    label: 'Not This',
    description: 'Flips a Question: true becomes false, false becomes true.',
    params: [],
  },
  if_then_else: {
    label: 'If / Then / Else',
    description:
      "Checks a Question. If it's true, follows the Then plan. If it's false, follows the Else plan (or plays randomly if there's no Else plan).",
    params: [],
  },
  play_center: {
    label: 'Play the Middle',
    description: 'Plays the middle square of a small board when it is open, otherwise plays anywhere it can.',
    params: [],
  },
  play_corner: {
    label: 'Play a Corner',
    description: 'Plays a corner square when one is open, otherwise plays anywhere it can.',
    params: [],
  },
  play_cell: {
    label: 'Play a Specific Square',
    description: 'Plays the square you pick when it is open, otherwise plays anywhere it can.',
    params: [{ ...CELL_PARAM, hint: 'Which square to play (0 is top-left, 8 is bottom-right).' }],
  },
  i_have_free_move: {
    label: 'Do I Have a Free Move?',
    description: 'Checks if you may play in any open small board this turn.',
    params: [],
  },
  can_win_board_now: {
    label: 'Can I Win a Small Board?',
    description: 'Checks if any allowed move wins a small board right now.',
    params: [],
  },
  priority_list: {
    label: 'Sieve',
    description:
      'Keeps the moves that pass each Rule, in order (a Rule no move passes is skipped). Then plays the best one by its Tie-break Scorers, or a random one.',
    params: [],
  },
  eval_game_over: {
    label: 'Game Result',
    description: 'Points if you have won the whole game, minus points if you have lost.',
    params: [POINTS_PARAM],
  },
  eval_boards_won: {
    label: 'Small Boards Won',
    description: 'Points for every small board you have won, minus the ones the opponent has won.',
    params: [POINTS_PARAM],
  },
  eval_two_in_row: {
    label: 'Two in a Row',
    description: 'Points for every open two-in-a-row in the small boards still in play, minus the opponent\'s.',
    params: [POINTS_PARAM],
  },
  eval_centers: {
    label: 'Centers Held',
    description: 'Points for every middle square you hold in the small boards still in play, minus the opponent\'s.',
    params: [POINTS_PARAM],
  },
  eval_meta_lines: {
    label: 'Big-Board Lines',
    description: 'Points for every big-board line where you won two small boards and the third is still open, minus the opponent\'s.',
    params: [POINTS_PARAM],
  },
  eval_key_boards: {
    label: 'Key Boards',
    description: 'Points for the small boards you won by their spot (center 3, corner 2, edge 1), minus the opponent\'s.',
    params: [POINTS_PARAM],
  },
  eval_tempo: {
    label: 'Tempo',
    description:
      'Points when the player to move has a free move (1) or can win a small board at once (2). Counts against you on the opponent\'s turn.',
    params: [POINTS_PARAM],
  },
  eval_rollouts: {
    label: 'Random Playouts',
    description: 'Plays random games to the end from the position. Points for your wins minus your losses, on average.',
    params: [
      { ...POINTS_PARAM },
      {
        kind: 'number',
        key: 'playouts',
        label: 'Random games',
        hint: 'More games is steadier but slower.',
        min: IR_LIMITS.playouts.min,
        max: IR_LIMITS.playouts.max,
        step: 1,
      },
    ],
  },
  eval_sum: {
    label: 'Add Evaluators',
    description: 'Adds up the Evaluators plugged in.',
    params: [],
  },
  after_my_move: {
    label: 'After My Move',
    description: 'Scores each move by the Evaluator plugged in, on the board right after the move.',
    params: [],
  },
  their_best_reply: {
    label: 'Their Best Reply',
    description: 'Tries every opponent reply and keeps the worst result for you (the lowest Evaluator score).',
    params: [CONSIDER_PARAM],
  },
  my_best_reply: {
    label: 'My Best Reply',
    description: 'Tries every reply of yours and keeps the best result (the highest Evaluator score).',
    params: [CONSIDER_PARAM],
  },
  move_wins_game: {
    label: 'Wins the Game',
    description: 'True if the move wins the whole game.',
    params: [],
  },
  move_wins_board: {
    label: 'Wins a Small Board',
    description: 'True if the move wins the small board it is played in.',
    params: [],
  },
  move_blocks_board: {
    label: 'Blocks a Small Board',
    description: 'True if the move fills the gap in an opponent two-in-a-row.',
    params: [],
  },
  move_gives_free_move: {
    label: 'Gives a Free Move',
    description: 'True if the move lets the opponent play in any small board.',
    params: [],
  },
  move_sends_to_board_threat: {
    label: 'Sends to a Board They Can Win',
    description: 'True if, after the move, the opponent can win a small board at once.',
    params: [],
  },
  move_sends_to_game_threat: {
    label: 'Sends to a Game Win',
    description: 'True if, after the move, the opponent can win the whole game at once.',
    params: [],
  },
  move_board_is: {
    label: 'Played on Board Spot',
    description: 'True if the move is played in a small board at the spot you pick on the big board.',
    params: [{ ...SPOT_PARAM, hint: 'Where the small board sits on the big board.' }],
  },
  move_sends_to: {
    label: 'Sends to Board Spot',
    description: 'True if the move sends the opponent to a small board at the spot you pick.',
    params: [{ ...SPOT_PARAM, hint: 'Where the small board sits on the big board.' }],
  },
  move_all_of: {
    label: 'All These Checks',
    description: 'True only when every Move Check plugged in is true for the move.',
    params: [],
  },
  move_any_of: {
    label: 'Any of These Checks',
    description: 'True when at least one Move Check plugged in is true for the move.',
    params: [],
  },
  move_not: {
    label: 'Not This Check',
    description: 'Flips a Move Check: true becomes false, false becomes true.',
    params: [],
  },
  score_if: {
    label: 'Points If',
    description: 'Gives points to the moves that pass the Move Check plugged in.',
    params: [{ ...WEIGHT_PARAM, hint: 'How many points a passing move gets.' }],
  },
  squeeze: {
    label: 'Squeeze',
    description:
      'Gives points to moves that leave the opponent few safe replies, where most replies hand you a free move or a small-board win.',
    params: [{ ...WEIGHT_PARAM, hint: 'How many points full pressure is worth.' }],
  },
  board_value: {
    label: 'Board Value',
    description: 'Gives points for playing in a valuable small board: a strong spot and big-board lines.',
    params: [{ ...WEIGHT_PARAM, hint: 'How many points the most valuable board is worth.' }],
  },
};

/** Palette category, in display order. Each block appears in exactly one category. */
export interface PaletteGroup {
  /** Stable identifier, used as the collapsible-state key. */
  key: string;
  label: string;
  blocks: readonly BuilderNodeKind[];
}

export const PALETTE_GROUPS: readonly PaletteGroup[] = [
  { key: 'events', label: 'Events', blocks: ['model_output'] },
  {
    key: 'sensors',
    label: 'Questions',
    blocks: ['cell_is_empty', 'count_check', 'can_win_now', 'opponent_can_win_now', 'i_have_free_move', 'can_win_board_now'],
  },
  { key: 'logic', label: 'Logic', blocks: ['all_of', 'any_of', 'not_this', 'if_then_else'] },
  {
    key: 'move_checks',
    label: 'Move Checks',
    blocks: [
      'move_wins_game',
      'move_wins_board',
      'move_blocks_board',
      'move_gives_free_move',
      'move_sends_to_board_threat',
      'move_sends_to_game_threat',
      'move_board_is',
      'move_sends_to',
      'move_all_of',
      'move_any_of',
      'move_not',
    ],
  },
  { key: 'actions', label: 'Actions', blocks: ['play_center', 'play_corner', 'play_cell', 'random_move'] },
  { key: 'deciders', label: 'Deciders', blocks: ['best_scored', 'priority_list'] },
  {
    key: 'scorers',
    label: 'Move Scorers',
    blocks: ['prefer_center', 'prefer_corner', 'random_noise', 'score_if', 'squeeze', 'board_value'],
  },
  {
    key: 'evaluators',
    label: 'Evaluators',
    blocks: [
      'eval_game_over',
      'eval_boards_won',
      'eval_two_in_row',
      'eval_centers',
      'eval_meta_lines',
      'eval_key_boards',
      'eval_tempo',
      'eval_rollouts',
      'eval_sum',
    ],
  },
  { key: 'search', label: 'Search', blocks: ['after_my_move', 'their_best_reply', 'my_best_reply'] },
] as const;

export const PORT_INFO: Record<IrPortType, { label: string; plural: string; color: string; /** For text: the color itself is too faint on some surfaces. */ textColor: string; description: string }> = {
  selector: {
    label: 'Decider',
    plural: 'Deciders',
    color: 'var(--blue)',
    textColor: 'var(--blue-text)',
    description: 'Chooses which move to play.',
  },
  scorer: {
    label: 'Scorer',
    plural: 'Scorers',
    color: 'var(--amber)',
    textColor: 'var(--amber-text)',
    description: 'Rates moves. Plug into a Best Score block.',
  },
  condition: {
    label: 'Question',
    plural: 'Questions',
    color: 'var(--green)',
    textColor: 'var(--green-text)',
    description: 'True or false. Plug into Logic or If / Then / Else blocks.',
  },
  evaluator: {
    label: 'Evaluator',
    plural: 'Evaluators',
    color: 'var(--rose)',
    textColor: 'var(--rose)',
    description: 'Scores a board position for you. Plug into After My Move, a reply block or Add Evaluators.',
  },
  move_check: {
    label: 'Move Check',
    plural: 'Move Checks',
    color: 'var(--violet)',
    textColor: 'var(--violet)',
    description: 'True or false about one move. Plug into a Sieve rule, Points If or the move logic blocks.',
  },
};

/** Friendly names for input ports, by IR port name. */
export const INPUT_PORT_LABELS: Record<string, string> = {
  scorers: 'Scorers',
  test: 'Question to check',
  then: 'If yes, do this',
  otherwise: 'If no, do this',
  conditions: 'Questions',
  condition: 'Question',
  evaluator: 'Evaluator',
  evaluators: 'Evaluators',
  quick_look: 'Quick look',
  checks: 'Move Checks',
  check: 'Move Check',
  rule_1: 'Rule 1',
  rule_2: 'Rule 2',
  rule_3: 'Rule 3',
  rule_4: 'Rule 4',
  rule_5: 'Rule 5',
  rule_6: 'Rule 6',
  tiebreak: 'Tie-break',
};

/**
 * The canvas terminal node. It is the only runtime event (the AI's turn), so
 * the Events palette category surfaces it rather than inventing an event
 * system — the next wave's BlockPalette.tsx may want to present it there
 * under the friendlier "On My Turn" wording; `label` itself stays "Model
 * Output" because it is also used for the canvas node's own title and in
 * compiler error messages (aiBuilderCompile.ts), where that identity matters
 * more than the palette framing.
 */
export const OUTPUT_NODE_INFO = {
  label: 'Model Output',
  description: 'Plug the Decider that should play your moves in here.',
  portLabel: 'Final Decider',
} as const;

export function blockLabel(kind: BuilderNodeKind): string {
  return kind === 'model_output' ? OUTPUT_NODE_INFO.label : BLOCK_INFO[kind].label;
}
