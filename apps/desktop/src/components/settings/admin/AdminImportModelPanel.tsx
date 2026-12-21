import React, { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { useAdminImportModel, type ImportError } from '@/hooks/useAdminImportModel';
import { issueText } from '@/utils/aiBuilderIssues';

interface AdminImportModelPanelProps {
  /** Opens the AI Builder once the model is on the canvas. */
  onImported: () => void;
}

/** The part of an import error that comes from the builder, in the language on screen. */
function importDetail(t: TFunction, error: ImportError): string {
  if (error.issue === undefined) return '';
  const text = issueText(t, error.issue);
  return error.issue.nodeId === undefined ? text : t('settings.admin.import.blockDetail', { id: error.issue.nodeId, text });
}

/** Admin → Import models: paste or pick a model JSON; valid models replace the AI Builder canvas. */
export const AdminImportModelPanel: React.FC<AdminImportModelPanelProps> = ({ onImported }) => {
  const { t } = useTranslation();
  const { text, setText, error, confirming, submit, readFile } = useAdminImportModel(onImported);
  const fileInput = useRef<HTMLInputElement>(null);

  const onFile = (e: React.ChangeEvent<HTMLInputElement>): void => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) void readFile(file);
  };

  return (
    <div>
      <div className="t-h3" style={{ marginBottom: 8 }}>{t('settings.admin.panels.import')}</div>
      <div className="t-cap" style={{ marginBottom: 12 }}>{t('settings.admin.import.desc')}</div>
      <textarea
        className="input t-mono"
        style={{ minHeight: 220, resize: 'vertical', fontSize: 12 }}
        value={text}
        placeholder={t('settings.admin.import.placeholder')}
        aria-label={t('settings.admin.import.placeholder')}
        onChange={(e) => setText(e.target.value)}
      />
      {error && (
        <div className="chip red" role="alert" style={{ marginTop: 10, whiteSpace: 'normal' }}>
          {t(`settings.admin.import.errors.${error.code}`, { detail: importDetail(t, error) })}
        </div>
      )}
      {confirming && (
        <div className="chip amber" style={{ marginTop: 10, whiteSpace: 'normal' }}>{t('settings.admin.import.confirmHint')}</div>
      )}
      <div className="row" style={{ gap: 8, marginTop: 12 }}>
        <input ref={fileInput} type="file" accept=".json,application/json" hidden data-testid="import-file" onChange={onFile} />
        <button className="btn sm" onClick={() => fileInput.current?.click()}>{t('settings.admin.import.chooseFile')}</button>
        <button className="btn sm primary" onClick={submit}>
          {confirming ? t('settings.admin.import.confirmReplace') : t('settings.admin.import.import')}
        </button>
      </div>
    </div>
  );
};
