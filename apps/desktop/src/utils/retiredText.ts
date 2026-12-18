import type { TFunction } from 'i18next';
import type { RetiredReason } from '@ultimate-tricki/types';

/** The user-facing reason a model is retired, e.g. "uses removed block minimax". */
export function retiredReasonText(t: TFunction, reason: RetiredReason): string {
  return reason.code === 'removed_block'
    ? t('retiredModel.removedBlock', { block: reason.block })
    : t('retiredModel.unsupportedVersion', { version: reason.version });
}
