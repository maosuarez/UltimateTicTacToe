// aiBuilderIssues.ts — turns the structured part of a builder issue (an i18n key plus
// values) into text in the language on screen. The compiler and the connection check stay
// pure and keep an English `message` for logs and tests; screens call `issueText`.

import type { TFunction } from 'i18next';
import { INPUT_PORT_LABELS } from '@/config/aiBlocks';
import type { IssueParams, IssueValue } from '@/types/aiBuilder.types';

export interface IssueLike {
  message: string;
  key?: string;
  params?: IssueParams;
}

function resolve(t: TFunction, value: IssueValue): string | number {
  if (typeof value === 'string' || typeof value === 'number') return value;
  if ('block' in value) return t(`builder.blocks.${value.block}.label`);
  if ('portType' in value) return t(`builder.ports.${value.portType}`);
  if ('input' in value) return value.input in INPUT_PORT_LABELS ? t(`builder.ports.${value.input}`) : t('builder.ports.finalDecider');
  return t(`builder.params.${value.param}.label`);
}

/** The issue in the language on screen; a plain message (no key) is shown as it is. */
export function issueText(t: TFunction, issue: IssueLike): string {
  if (issue.key === undefined) return issue.message;
  const values: Record<string, string | number> = {};
  for (const [name, value] of Object.entries(issue.params ?? {})) values[name] = resolve(t, value);
  return t(issue.key, values);
}
