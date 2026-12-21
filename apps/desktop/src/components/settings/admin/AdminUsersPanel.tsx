import React from 'react';
import { useTranslation } from 'react-i18next';
import { useFormat } from '@/hooks/useFormat';
import { AdminErrorNotice } from '@/components/settings/admin/AdminCountTable';
import { useAdminUsers } from '@/hooks/useAdminUsers';

/** Admin → Users: newest first, username-prefix search, optional guests, 50 per page. No email or auth data. */
export const AdminUsersPanel: React.FC = () => {
  const { t } = useTranslation();
  const format = useFormat();
  const { page, loading, error, search, includeGuests, pageIndex, pageCount, setSearch, setIncludeGuests, nextPage, prevPage } =
    useAdminUsers();

  return (
    <div>
      <div className="t-h3" style={{ marginBottom: 12 }}>{t('settings.admin.panels.users')}</div>
      <div className="row" style={{ gap: 12, marginBottom: 12 }}>
        <input
          className="input"
          style={{ maxWidth: 280 }}
          value={search}
          placeholder={t('settings.admin.users.search')}
          aria-label={t('settings.admin.users.search')}
          onChange={(e) => setSearch(e.target.value)}
        />
        <label className="row t-cap" style={{ gap: 6, cursor: 'pointer' }}>
          <input type="checkbox" checked={includeGuests} onChange={(e) => setIncludeGuests(e.target.checked)} />
          {t('settings.admin.users.includeGuests')}
        </label>
      </div>
      {error && <AdminErrorNotice error={error} />}
      <div className="card" style={{ overflow: 'auto' }}>
        <table className="admin-table">
          <thead>
            <tr>
              <th>{t('settings.admin.users.username')}</th>
              <th>{t('settings.admin.users.displayName')}</th>
              <th>{t('settings.admin.users.createdAt')}</th>
              <th className="num">{t('settings.admin.users.rating')}</th>
              <th className="num">{t('settings.admin.users.matches')}</th>
              <th className="num">{t('settings.admin.users.models')}</th>
            </tr>
          </thead>
          <tbody>
            {page?.rows.map((u) => (
              <tr key={u.userId}>
                <td style={{ fontWeight: 600 }}>{u.username}</td>
                <td>{u.displayName ?? '—'}</td>
                <td className="t-mono">{format.date(u.createdAt)}</td>
                <td className="num t-mono">{u.rating}</td>
                <td className="num t-mono">{u.matchesPlayed}</td>
                <td className="num t-mono">{u.modelsRegistered}</td>
              </tr>
            ))}
            {page && page.rows.length === 0 && (
              <tr><td colSpan={6} className="t-cap">{t('settings.admin.users.empty')}</td></tr>
            )}
          </tbody>
        </table>
      </div>
      <div className="row" style={{ justifyContent: 'space-between', marginTop: 12 }}>
        <span className="t-cap" data-testid="users-page">
          {loading
            ? t('common.loading')
            : t('settings.admin.users.page', { page: pageIndex + 1, pages: pageCount, total: page?.total ?? 0 })}
        </span>
        <div className="row" style={{ gap: 6 }}>
          <button className="btn sm" onClick={prevPage} disabled={pageIndex === 0}>{t('settings.admin.users.prev')}</button>
          <button className="btn sm" onClick={nextPage} disabled={pageIndex >= pageCount - 1}>{t('settings.admin.users.next')}</button>
        </div>
      </div>
    </div>
  );
};
