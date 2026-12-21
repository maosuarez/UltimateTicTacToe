import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import type { BuilderIssue } from '@/types/aiBuilder.types';
import { Icon } from '@/components/ui';
import { issueText } from '@/utils/aiBuilderIssues';

export interface ValidationPanelProps {
  issues: BuilderIssue[];
  canSave: boolean;
}

export const ValidationPanel: FC<ValidationPanelProps> = ({ issues, canSave }) => {
  const { t } = useTranslation();
  const errorCount = issues.filter((i) => i.severity === 'error').length;
  return (
    <section
      className="builder-validation"
      aria-label={t('builder.validation.title', { defaultValue: 'Model validation' })}
      data-can-save={canSave}
    >
      <div className="row" style={{ marginBottom: 4 }}>
        {canSave ? (
          <span className="chip green">
            <Icon name="check" size={12} /> {t('builder.validation.readyToSave', { defaultValue: 'Ready to save' })}
          </span>
        ) : (
          <span className="chip red">
            <Icon name="x" size={12} />{' '}
            {t('builder.validation.thingsToFix', {
              count: errorCount,
              defaultValue: errorCount === 1 ? '1 thing to fix' : `${errorCount} things to fix`,
            })}
          </span>
        )}
      </div>
      {issues.map((issue, i) => (
        <div key={`${issue.code}-${issue.nodeId ?? ''}-${i}`} className={`builder-issue ${issue.severity}`}>
          <Icon name={issue.severity === 'error' ? 'x' : 'flag'} size={13} style={{ marginTop: 2, flexShrink: 0 }} />
          <span>{issueText(t, issue)}</span>
        </div>
      ))}
    </section>
  );
};
