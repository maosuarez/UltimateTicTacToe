import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import type { IrNodeType, IrPortType } from '@ultimate-tricki/types';
import { BLOCK_INFO, INPUT_PORT_LABELS, OUTPUT_NODE_INFO } from '@/config/aiBlocks';

interface DiagramBlockProps {
  kind: IrNodeType | 'model_output';
  type: IrPortType;
  detail?: string;
}

const DiagramBlock: FC<DiagramBlockProps> = ({ kind, type, detail }) => {
  const { t } = useTranslation();
  const label =
    kind === 'model_output'
      ? t('builder.blocks.model_output.label', { defaultValue: OUTPUT_NODE_INFO.label })
      : t(`builder.blocks.${kind}.label`, { defaultValue: BLOCK_INFO[kind].label });
  return (
    <div className={`guide-block ${kind === 'model_output' ? 'output' : type}`}>
      <span className={`port-shape ${type}`} />
      <span className="guide-block-label">{label}</span>
      {detail && <span className="guide-block-detail t-mono">{detail}</span>}
    </div>
  );
};

const Arrow: FC<{ label?: string }> = ({ label }) => (
  <div className="guide-arrow" aria-hidden="true">
    {label && <span className="guide-arrow-label">{label}</span>}
    <span className="guide-arrow-line" />
  </div>
);

/** Static left-to-right diagram of the demo model (see createDemoModel in aiBuilderGraph.ts). */
export const BuilderGuideDiagram: FC = () => {
  const { t } = useTranslation();
  const weight = t('builder.params.weight.label', { defaultValue: 'Strength' });
  const port = (name: string): string => t(`builder.ports.${name}`, { defaultValue: INPUT_PORT_LABELS[name] });
  return (
    <div className="guide-diagram" tabIndex={0} role="group" aria-label={t('a11y.guideDiagram')}>
      <div className="guide-col">
        <DiagramBlock kind="move_wins_game" type="move_check" detail={port('rule_1')} />
        <DiagramBlock kind="move_not" type="move_check" detail={`${port('rule_2')} · ${t('builder.blocks.move_sends_to_game_threat.label', { defaultValue: BLOCK_INFO.move_sends_to_game_threat.label })}`} />
        <DiagramBlock kind="prefer_center" type="scorer" detail={`${port('tiebreak')} · ${weight} 5`} />
        <DiagramBlock kind="prefer_corner" type="scorer" detail={`${port('tiebreak')} · ${weight} 3`} />
        <DiagramBlock kind="random_noise" type="scorer" detail={`${port('tiebreak')} · ${weight} 1`} />
      </div>
      <Arrow />
      <DiagramBlock kind="priority_list" type="selector" />
      <Arrow />
      <DiagramBlock kind="model_output" type="selector" />
    </div>
  );
};

/** Static diagram of a hand-built look-ahead (see createSearchDemoModel in aiBuilderGraph.ts). */
export const BuilderSearchDiagram: FC = () => {
  const { t } = useTranslation();
  const points = t('builder.params.points.label', { defaultValue: 'Points' });
  return (
    <div className="guide-diagram" tabIndex={0} role="group" aria-label={t('a11y.guideDiagram')}>
      <div className="guide-col">
        <DiagramBlock kind="eval_game_over" type="evaluator" detail={`${points} 10000`} />
        <DiagramBlock kind="eval_boards_won" type="evaluator" detail={`${points} 100`} />
        <DiagramBlock kind="eval_two_in_row" type="evaluator" detail={`${points} 10`} />
        <DiagramBlock kind="eval_centers" type="evaluator" detail={`${points} 5`} />
      </div>
      <Arrow />
      <DiagramBlock kind="eval_sum" type="evaluator" />
      <Arrow />
      <DiagramBlock kind="my_best_reply" type="evaluator" />
      <Arrow />
      <DiagramBlock kind="their_best_reply" type="evaluator" />
      <Arrow />
      <DiagramBlock kind="after_my_move" type="scorer" />
      <Arrow />
      <DiagramBlock kind="best_scored" type="selector" />
    </div>
  );
};
