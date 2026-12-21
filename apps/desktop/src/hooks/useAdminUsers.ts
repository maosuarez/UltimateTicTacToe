// useAdminUsers.ts — Admin → Users panel data: username-prefix search,
// "include guests" and 50-per-page paging over admin_list_users.

import type { ErrorKey } from '@/utils/errorMessage';
import { useCallback, useEffect, useState } from 'react';
import type { AdminUserPage } from '@ultimate-tricki/types';
import { ADMIN_USERS_PAGE_SIZE } from '@ultimate-tricki/types';
import { useAdminStore } from '@/stores/adminStore';

export interface UseAdminUsersResult {
  page: AdminUserPage | null;
  loading: boolean;
  error: ErrorKey | null;
  search: string;
  includeGuests: boolean;
  /** 0-based. */
  pageIndex: number;
  pageCount: number;
  setSearch: (search: string) => void;
  setIncludeGuests: (include: boolean) => void;
  nextPage: () => void;
  prevPage: () => void;
}

export function useAdminUsers(): UseAdminUsersResult {
  const page = useAdminStore((s) => s.users);
  const loading = useAdminStore((s) => s.usersLoading);
  const error = useAdminStore((s) => s.usersError);
  const loadUsers = useAdminStore((s) => s.loadUsers);
  const [search, setSearchState] = useState('');
  const [includeGuests, setIncludeGuestsState] = useState(false);
  const [pageIndex, setPageIndex] = useState(0);

  useEffect(() => {
    void loadUsers({ search, includeGuests, limit: ADMIN_USERS_PAGE_SIZE, offset: pageIndex * ADMIN_USERS_PAGE_SIZE });
  }, [search, includeGuests, pageIndex, loadUsers]);

  const pageCount = Math.max(1, Math.ceil((page?.total ?? 0) / ADMIN_USERS_PAGE_SIZE));

  const setSearch = useCallback((value: string) => {
    setSearchState(value);
    setPageIndex(0);
  }, []);
  const setIncludeGuests = useCallback((value: boolean) => {
    setIncludeGuestsState(value);
    setPageIndex(0);
  }, []);
  const nextPage = useCallback(() => setPageIndex((i) => Math.min(i + 1, pageCount - 1)), [pageCount]);
  const prevPage = useCallback(() => setPageIndex((i) => Math.max(i - 1, 0)), []);

  return { page, loading, error, search, includeGuests, pageIndex, pageCount, setSearch, setIncludeGuests, nextPage, prevPage };
}
