import { useEffect, useMemo, useRef } from 'react';
import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import type { TournamentSummary } from '@ultimate-tricki/types';
import { Icon } from '@/components/ui';
import { useLocalModels } from '@/hooks/useLocalModels';
import { useUploadTournamentResults } from '@/hooks/useUploadTournamentResults';
import { buildResultsUpload, describeBuildError } from '@/utils/tournamentResultsUpload';

/**
 * Uploads the final standings. It only tries on its own when every model is
 * signed AND registered (the mapper decides); otherwise it says why not. The
 * server verifies authorship for the whole upload or rejects all of it.
 */
export const UploadPanel: FC<{ summary: TournamentSummary }> = ({ summary }) => {
  const { t } = useTranslation();
  const { models } = useLocalModels();
  const { status, error, upload } = useUploadTournamentResults();
  const attempted = useRef<string | null>(null);

  const blockedReason = useMemo(() => {
    const registered = new Set(models.filter((m) => m.registeredRemotely).map((m) => m.id));
    const built = buildResultsUpload(summary, registered);
    return built.ok ? null : describeBuildError(built.error);
  }, [summary, models, t]);

  useEffect(() => {
    if (blockedReason !== null || attempted.current === summary.tournamentId) return;
    attempted.current = summary.tournamentId;
    void upload(summary);
  }, [blockedReason, summary, upload]);

  if (blockedReason !== null && status === 'idle') {
    return (
      <div className="tournament-alert warn" role="status" data-testid="upload-blocked">
        <Icon name="flag" size={14} /> {t('tournament.upload.blocked', { reason: blockedReason })}
      </div>
    );
  }
  if (status === 'uploading' || status === 'idle') {
    return <div className="tournament-alert" role="status">{t('tournament.upload.uploading')}</div>;
  }
  if (status === 'error') {
    return (
      <div className="tournament-alert err" role="alert" data-testid="upload-error">
        <Icon name="x" size={14} /> <span>{t('tournament.upload.failed', { reason: error })}</span>
        <button className="btn sm" onClick={() => void upload(summary)}>{t('tournament.upload.retry')}</button>
      </div>
    );
  }
  return (
    <div className="tournament-alert ok" role="status" data-testid="upload-done">
      <Icon name="check" size={14} />
      <span>
        {t('tournament.upload.done', {
          list: summary.standings.map((s) => t('tournament.upload.by', { name: s.name, author: s.signedBy?.display_name ?? t('tournament.upload.unknownAuthor') })).join(', '),
        })}
      </span>
    </div>
  );
};
