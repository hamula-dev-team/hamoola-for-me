import { useEffect, useState } from 'react';
import type { AdminApiResult } from '../../../shared/api/httpClient.ts';
import type {
  AdminProfilesPaginationDto,
  PagedProfilesResponseDto,
} from '../../../shared/api/profilesAdminApi.ts';

export interface ServerPagedState<T> {
  items: T[];
  pagination: AdminProfilesPaginationDto;
  isLoading: boolean;
}

export function useServerPagedProfiles<T>({
  enabled,
  depsKey,
  fetcher,
}: {
  enabled: boolean;
  depsKey: string;
  fetcher: () => Promise<AdminApiResult<PagedProfilesResponseDto<T>>>;
}): ServerPagedState<T> {
  const [items, setItems] = useState<T[]>([]);
  const [pagination, setPagination] = useState<AdminProfilesPaginationDto>({
    page: 1,
    pageSize: 20,
    totalCount: 0,
    hasNextPage: false,
  });
  const [settledKey, setSettledKey] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled) {
      return;
    }

    let cancelled = false;

    void fetcher().then((res) => {
      if (cancelled) return;
      if (res.ok && res.data) {
        setItems(res.data.items);
        setPagination(res.data.pagination);
      }
      setSettledKey(depsKey);
    });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, depsKey]);

  return {
    items,
    pagination,
    isLoading: enabled && settledKey !== depsKey,
  };
}
