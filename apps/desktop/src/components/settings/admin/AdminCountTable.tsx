import React from 'react';
import type { ErrorKey } from '@/utils/errorMessage';
import { useTranslation } from 'react-i18next';
import type { AdminCount } from '@ultimate-tricki/types';

export interface AdminCountRow {
  key: string;
  label: string;
  count: AdminCount;
}

interface AdminCountTableProps {
  rows: AdminCountRow[];
  labelHeader: string;
}

/** Label / total / last-30-days table shared by the admin metric panels. */
export const AdminCountTable: React.FC<AdminCountTableProps> = ({ rows, labelHeader }) => {
  const { t } = useTranslation();
  return (
    <table className="admin-table">
      <thead>
        <tr>
          <th>{labelHeader}</th>
          <th className="num">{t('settings.admin.total')}</th>
          <th className="num">{t('settings.admin.last30d')}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.key} data-testid={`count-${r.key}`}>
            <td>{r.label}</td>
            <td className="num t-mono">{r.count.total}</td>
            <td className="num t-mono">{r.count.last30d}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
};

interface AdminErrorNoticeProps {
  error: ErrorKey;
}

/** Load error of an admin panel; NOT_ADMIN gets its own wording. */
export const AdminErrorNotice: React.FC<AdminErrorNoticeProps> = ({ error }) => {
  const { t } = useTranslation();
  return (
    <div className="chip red" role="alert" style={{ marginBottom: 12 }}>
      {error === 'errors.admin.notAdmin' ? t('settings.admin.notAdmin') : t('settings.admin.loadError', { message: t(error) })}
    </div>
  );
};
