// useBlockContract.ts — translated, display-ready I/O contract of a block
// (inputs with arity, output type and the blocks it plugs into). Shared by the
// canvas BlockNode and the palette so both describe connections identically.

import { useTranslation } from 'react-i18next';
import { IR_LIMITS, IR_NODE_SPECS } from '@ultimate-tricki/types';
import type { IrNodeType, IrPortType } from '@ultimate-tricki/types';
import type { BuilderNodeKind } from '@/types/aiBuilder.types';
import { BLOCK_INFO, INPUT_PORT_LABELS, OUTPUT_NODE_INFO, PORT_INFO } from '@/config/aiBlocks';
import { acceptingBlocks } from '@/utils/aiBuilderPalette';

export type Arity = 'required' | 'optional' | 'multi';

export interface InputContract {
  name: string;
  type: IrPortType;
  label: string;
  arity: Arity;
  /** e.g. "Required · 1 Question". */
  arityText: string;
  color: string;
  textColor: string;
}

export interface OutputContract {
  type: IrPortType;
  label: string;
  color: string;
  textColor: string;
  /** Translated names of the blocks this output can be plugged into. */
  targets: string[];
}

export interface BlockContract {
  inputs: InputContract[];
  output: OutputContract;
}

export function useBlockContract(kind: IrNodeType): BlockContract {
  const { t } = useTranslation();
  const spec = IR_NODE_SPECS[kind];
  const typeLabel = (type: IrPortType): string => t(`builder.ports.${type}`, { defaultValue: PORT_INFO[type].label });
  const blockName = (k: BuilderNodeKind): string =>
    k === 'model_output'
      ? t('builder.blocks.model_output.label', { defaultValue: OUTPUT_NODE_INFO.label })
      : t(`builder.blocks.${k}.label`, { defaultValue: BLOCK_INFO[k].label });

  const inputs = spec.inputs.map((port): InputContract => {
    const arity: Arity = port.multi ? 'multi' : port.optional ? 'optional' : 'required';
    const type = port.multi
      ? t(`builder.ports.${port.type}Plural`, { defaultValue: PORT_INFO[port.type].plural })
      : typeLabel(port.type);
    const count = IR_LIMITS.maxMultiInputs;
    const arityText =
      arity === 'multi'
        ? port.optional
          ? t('builder.ports.arityOptionalMulti', { count, type, defaultValue: `Optional · 0-${count} ${type}` })
          : t('builder.ports.arityMulti', { count, type, defaultValue: `Multi · 1-${count} ${type}` })
        : arity === 'optional'
          ? t('builder.ports.arityOptional', { type, defaultValue: `Optional · 0-1 ${type}` })
          : t('builder.ports.arityRequired', { type, defaultValue: `Required · 1 ${type}` });
    return {
      name: port.name,
      type: port.type,
      label: t(`builder.ports.${port.name}`, { defaultValue: INPUT_PORT_LABELS[port.name] ?? port.name }),
      arity,
      arityText,
      color: PORT_INFO[port.type].color,
      textColor: PORT_INFO[port.type].textColor,
    };
  });

  return {
    inputs,
    output: {
      type: spec.output,
      label: typeLabel(spec.output),
      color: PORT_INFO[spec.output].color,
      textColor: PORT_INFO[spec.output].textColor,
      targets: acceptingBlocks(spec.output).map(blockName),
    },
  };
}
