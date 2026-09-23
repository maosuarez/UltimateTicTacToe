import { useEffect, useState } from 'react';
import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import type { IrPortType } from '@ultimate-tricki/types';
import { PORT_INFO } from '@/config/aiBlocks';
import { Icon } from '@/components/ui';
import { BuilderGuideDiagram, BuilderSearchDiagram } from './BuilderGuideDiagram';

export interface BuilderGuideModalProps {
  open: boolean;
  onClose: () => void;
  /** True when the canvas has blocks that loading the demo would replace. */
  hasBlocks: boolean;
  onLoadDemo: () => void;
}

const ROLES: readonly IrPortType[] = ['selector', 'scorer', 'condition', 'move_check', 'evaluator'];
const RULES = ['shapes', 'arity', 'targets'] as const;
const RULE_DEFAULTS: Record<(typeof RULES)[number], string> = {
  shapes: 'Shapes and colors must match: every output plugs only into an input of the same kind.',
  arity: 'Each input says how many blocks it takes: Required (1), Optional (0-1) or Multi (several).',
  targets: 'The Output footer of every block lists where it can be plugged in.',
};

/** "(i)" guide: block roles, data flow, connection rules and a loadable demo model. */
export const BuilderGuideModal: FC<BuilderGuideModalProps> = ({ open, onClose, hasBlocks, onLoadDemo }) => {
  const { t } = useTranslation();
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    if (!open) return;
    setConfirming(false);
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const load = (): void => {
    if (hasBlocks && !confirming) return setConfirming(true);
    onLoadDemo();
    onClose();
  };

  return (
    <div className="modal-backdrop builder-guide-backdrop" onClick={onClose}>
      <div
        className="builder-guide"
        role="dialog"
        aria-modal="true"
        aria-labelledby="builder-guide-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="row">
          <div id="builder-guide-title" className="t-h2">{t('builder.guide.title', { defaultValue: 'How AI models work' })}</div>
          <div className="spacer" />
          <button className="btn ghost icon" aria-label={t('builder.guide.close', { defaultValue: 'Close' })} onClick={onClose}>
            <Icon name="x" size={14} />
          </button>
        </div>
        <p className="t-body guide-text">
          {t('builder.guide.intro', {
            defaultValue:
              'A model is a chain of blocks read from left to right: Questions, Move Checks and Scorers feed Deciders, and the final Decider plugs into Model Output, which plays your move. Nothing is hidden: every idea your model has comes from a block you wired.',
          })}
        </p>

        <div className="guide-roles">
          {ROLES.map((role) => (
            <div key={role} className={`guide-role ${role}`}>
              <div className="row" style={{ gap: 6 }}>
                <span className={`port-shape ${role}`} />
                <span className="t-h3">{t(`builder.ports.${role}`, { defaultValue: PORT_INFO[role].label })}</span>
              </div>
              <div className="t-cap">{t(`builder.guide.roles.${role}`, { defaultValue: PORT_INFO[role].description })}</div>
            </div>
          ))}
        </div>

        <div className="t-tag">{t('builder.guide.rulesTitle', { defaultValue: 'Connection rules' })}</div>
        <ul className="guide-rules t-cap">
          {RULES.map((rule) => (
            <li key={rule}>{t(`builder.guide.rules.${rule}`, { defaultValue: RULE_DEFAULTS[rule] })}</li>
          ))}
        </ul>

        <div className="t-tag">{t('builder.guide.exampleTitle', { defaultValue: 'Example: Smart Heuristic' })}</div>
        <BuilderGuideDiagram />
        <p className="t-cap guide-text">
          {t('builder.guide.exampleDesc', {
            defaultValue:
              'The Sieve keeps a move that wins the game (Rule 1), then only moves that do not hand the opponent a win (Rule 2). Its Tie-break Scorers pick among the moves left.',
          })}
        </p>

        <div className="t-tag">{t('builder.guide.searchTitle', { defaultValue: 'Looking ahead' })}</div>
        <BuilderSearchDiagram />
        <p className="t-cap guide-text">
          {t('builder.guide.searchDesc', {
            defaultValue:
              'After My Move scores each move with an Evaluator. Put Their Best Reply and My Best Reply in between, alternating, and each block looks one more move ahead. Four reply blocks search like the built-in Hard opponent.',
          })}
        </p>

        <div className="row" style={{ justifyContent: 'flex-end', gap: 8 }}>
          {hasBlocks && (
            <span className="t-cap" style={{ color: 'var(--amber)' }}>
              {t('builder.guide.replaceWarning', { defaultValue: 'This replaces the blocks on the canvas.' })}
            </span>
          )}
          <button className={`btn sm ${confirming ? 'danger' : 'primary'}`} onClick={load}>
            <Icon name="download" size={13} />
            {confirming
              ? t('builder.guide.confirmReplace', { defaultValue: 'Click again to replace canvas' })
              : t('builder.guide.loadDemo', { defaultValue: 'Load demo model' })}
          </button>
        </div>
      </div>
    </div>
  );
};
