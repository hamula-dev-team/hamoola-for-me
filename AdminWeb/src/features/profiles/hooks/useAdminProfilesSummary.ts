import { useEffect, useState } from 'react';
import {
  type AdminProfilesSummaryDto,
  fetchAdminProfilesSummaryApi,
} from '../../../shared/api/profilesAdminApi.ts';

export function useAdminProfilesSummary({
  accessToken,
  language,
  revision,
}: {
  accessToken: string | null;
  language: string;
  revision: number;
}): AdminProfilesSummaryDto | null {
  const [summary, setSummary] = useState<AdminProfilesSummaryDto | null>(null);

  useEffect(() => {
    if (!accessToken) {
      return;
    }

    const controller = new AbortController();

    void fetchAdminProfilesSummaryApi(accessToken, language, controller.signal).then(
      (res) => {
        if (controller.signal.aborted) return;
        if (res.ok && res.data) {
          setSummary(res.data);
        }
      },
    );

    return () => {
      controller.abort();
    };
  }, [accessToken, language, revision]);

  return accessToken ? summary : null;
}
