// aiBlocks.ts — human-facing catalog of the AI Builder blocks. The structural
// contract (ports, output types, limits) lives in IR_NODE_SPECS / IR_LIMITS.
// "Decider" is the friendly name for the IR port type `selector`, "Scorer"
// for `scorer`, "Question" for `condition`.

import { IR_LIMITS } from '@ultimate-tricki/types';
import type { IrComparison, IrCounter, IrNodeType, IrPortType } from '@ultimate-tricki/types';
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

/** One editable parameter of a block. A block can have zero, one or several. */
export type ParamSpec = NumberParamSpec | CounterParamSpec | ComparisonParamSpec;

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
  minimax: {
    label: 'Think Ahead',
    description: 'Imagines the next turns of both players and picks the safest move.',
    params: [
      {
        kind: 'number',
        key: 'depth',
        label: 'Turns to look ahead',
        hint: 'More turns is stronger but slower.',
        min: IR_LIMITS.depth.min,
        max: IR_LIMITS.depth.max,
        step: 1,
      },
    ],
  },
  flat_monte_carlo: {
    label: 'Practice Games',
    description: 'Plays random practice games from each move and picks the one that wins most.',
    params: [
      {
        kind: 'number',
        key: 'playouts',
        label: 'Practice games per move',
        hint: 'More games is stronger but slower.',
        min: IR_LIMITS.playouts.min,
        max: IR_LIMITS.playouts.max,
        step: 1,
      },
    ],
  },
  win_or_block: {
    label: 'Win or Block',
    description: 'Wins the game if it can and avoids handing the opponent a win. Otherwise follows its Backup plan.',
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
  { key: 'sensors', label: 'Sensors', blocks: ['cell_is_empty', 'count_check', 'can_win_now', 'opponent_can_win_now'] },
  { key: 'logic', label: 'Logic', blocks: ['all_of', 'any_of', 'not_this', 'if_then_else'] },
  { key: 'actions', label: 'Actions', blocks: ['play_center', 'play_corner', 'play_cell', 'random_move'] },
  { key: 'deciders', label: 'Deciders', blocks: ['minimax', 'flat_monte_carlo', 'win_or_block', 'best_scored'] },
  { key: 'scorers', label: 'Scorers', blocks: ['prefer_center', 'prefer_corner', 'random_noise'] },
] as const;

export const PORT_INFO: Record<IrPortType, { label: string; plural: string; color: string; description: string }> = {
  selector: {
    label: 'Decider',
    plural: 'Deciders',
    color: 'var(--blue)',
    description: 'Chooses which move to play.',
  },
  scorer: {
    label: 'Scorer',
    plural: 'Scorers',
    color: 'var(--amber)',
    description: 'Rates moves. Plug into a Best Score block.',
  },
  condition: {
    label: 'Question',
    plural: 'Questions',
    color: 'var(--green)',
    description: 'True or false. Plug into Logic or If / Then / Else blocks.',
  },
};

/** Friendly names for input ports, by IR port name. */
export const INPUT_PORT_LABELS: Record<string, string> = {
  fallback: 'Backup plan',
  scorers: 'Scorers',
  test: 'Question to check',
  then: 'If yes, do this',
  otherwise: 'If no, do this',
  conditions: 'Questions',
  condition: 'Question',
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
