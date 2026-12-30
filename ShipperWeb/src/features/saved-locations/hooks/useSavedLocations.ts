import { useCallback, useEffect, useMemo, useState } from 'react';
import { ShipperApiError } from '../../../shared/api/httpClient.ts';
import { useShipperSession } from '../../../shared/auth/shipperSessionContext.ts';
import { savedLocationsApi } from '../api/savedLocationsApi.ts';
import type { SavedLocationDto } from '../types/savedLocations.types.ts';

export function useSavedLocations(options?: {
  role?: string;
  search?: string;
  favoritesOnly?: boolean;
  archivedOnly?: boolean;
}) {
  const { actorUserId, ownerAccountId, profileType } = useShipperSession();
  const actor = useMemo(
    () => ({ actorUserId, ownerAccountId, profileType }),
    [actorUserId, ownerAccountId, profileType],
  );

  const role = options?.role ?? 'All';
  const search = options?.search ?? '';
  const favoritesOnly = options?.favoritesOnly ?? false;
  const archivedOnly = options?.archivedOnly ?? false;

  const [items, setItems] = useState<SavedLocationDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setError(null);
      try {
        const rows = await savedLocationsApi.list(
          { role, search, favoritesOnly, archivedOnly },
          actor,
          signal,
        );
        if (!signal?.aborted) setItems(rows);
      } catch (err) {
        if ((err as Error).name === 'AbortError' || signal?.aborted) return;
        setError(err instanceof ShipperApiError ? err.message : null);
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [actor, archivedOnly, favoritesOnly, role, search],
  );

  useEffect(() => {
    const controller = new AbortController();
    void reload(controller.signal);
    return () => controller.abort();
  }, [reload]);

  return { actor, items, setItems, loading, error, reload };
}
