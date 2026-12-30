import { useEffect, useState } from 'react';
import type { AdminApiResult } from '../../../shared/api/httpClient.ts';

export interface ServerProfileDetailState<T> {
  data: T | null;
  isLoading: boolean;
  isError: boolean;
}

export function useServerProfileDetail<T>({
  enabled,
  depsKey,
  fetcher,
}: {
  enabled: boolean;
  depsKey: string;
  fetcher: (signal: AbortSignal) => Promise<AdminApiResult<T>>;
}): ServerProfileDetailState<T> {
  const [state, setState] = useState<{
    key: string;
    data: T | null;
    isError: boolean;
  }>({
    key: '',
    data: null,
    isError: false,
  });

  useEffect(() => {
    if (!enabled) return;

    const controller = new AbortController();

    void fetcher(controller.signal).then((res) => {
      if (controller.signal.aborted) return;
      if (res.ok && res.data) {
        setState({ key: depsKey, data: res.data, isError: false });
      } else {
        setState({ key: depsKey, data: null, isError: true });
      }
    });

    return () => {
      controller.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, depsKey]);

  const settled = state.key === depsKey;
  return {
    data: settled ? state.data : null,
    isLoading: enabled && !settled,
    isError: settled && state.isError,
  };
}
