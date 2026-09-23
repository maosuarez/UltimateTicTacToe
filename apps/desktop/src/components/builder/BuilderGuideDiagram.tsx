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
  return (
    <div className="guide-diagram">
      <div className="guide-col">
        <DiagramBlock kind="prefer_center" type="scorer" detail={`${weight} 5`} />
        <DiagramBlock kind="prefer_corner" type="scorer" detail={`${weight} 3`} />
        <DiagramBlock kind="random_noise" type="scorer" detail={`${weight} 1`} />
      </div>
      <Arrow label={t('builder.ports.scorers', { defaultValue: INPUT_PORT_LABELS.scorers })} />
      <DiagramBlock kind="best_scored" type="selector" />
      <Arrow label={t('builder.ports.fallback', { defaultValue: INPUT_PORT_LABELS.fallback })} />
      <DiagramBlock kind="win_or_block" type="selector" />
      <Arrow />
      <DiagramBlock kind="model_output" type="selector" />
    </div>
  );
};
