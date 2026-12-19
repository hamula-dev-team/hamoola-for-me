import { useCallback, useDeferredValue, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useShipperSession } from '../../../shared/auth/shipperSessionContext.ts';
import { ShipperApiError } from '../../../shared/api/httpClient.ts';
import type { ToastItem } from '../../../shared/components/ui/ToastBanner.tsx';
import {
  shipperIndexedDb,
  type LocalDraftRecord,
} from '../../../shared/storage/shipperIndexedDb.ts';
import { loadShipperCatalogBundle } from '../api/publicCatalogsApi.ts';
import { shipperLoadsApi } from '../api/shipperLoadsApi.ts';
import type {
  LoadListItemDto,
  ShipperCatalogBundle,
} from '../types/loads.types.ts';

export type ReadinessFilter = 'all' | 'ready' | 'incomplete';
export type DraftSortOption = 'updatedDesc' | 'updatedAsc' | 'createdDesc';

export function useDraftsList() {
  const { t } = useTranslation(['loads', 'common']);
  const { actorUserId, ownerAccountId } = useShipperSession();

  const [catalogs, setCatalogs] = useState<ShipperCatalogBundle | null>(null);
  const [localDrafts, setLocalDrafts] = useState<LocalDraftRecord[]>([]);
  const [officialItems, setOfficialItems] = useState<LoadListItemDto[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [hasNextPage, setHasNextPage] = useState(false);

  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search.trim());
  const [readinessFilter, setReadinessFilter] =
    useState<ReadinessFilter>('all');
  const [sortBy, setSortBy] = useState<DraftSortOption>('updatedDesc');
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [apiUnavailable, setApiUnavailable] = useState(false);
  const [reloadTick, setReloadTick] = useState(0);

  const [deleteTarget, setDeleteTarget] = useState<LoadListItemDto | null>(null);
  const [discardLocalTarget, setDiscardLocalTarget] =
    useState<LocalDraftRecord | null>(null);
  const [busy, setBusy] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const pushToast = useCallback((tone: ToastItem['tone'], message: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-2), { id, tone, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const refresh = useCallback(() => {
    setLoading(true);
    setApiUnavailable(false);
    setReloadTick((tick) => tick + 1);
  }, []);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        await shipperIndexedDb.pruneExpiredLocalDrafts();
        const locals = await shipperIndexedDb.listLocalDrafts(ownerAccountId);
        if (!active) return;
        setLocalDrafts(locals);

        const draftsRes = await shipperLoadsApi.list(
          { status: 'Draft', search: deferredSearch, sortBy, page, pageSize: 12 },
          { actorUserId, ownerAccountId },
        );
        const bundle = await loadShipperCatalogBundle().catch(() => null);

        if (!active) return;
        setCatalogs(bundle);
        setOfficialItems(draftsRes.items);
        setTotalCount(draftsRes.meta.totalCount);
        setHasNextPage(draftsRes.meta.hasNextPage);
        setApiUnavailable(false);
      } catch (err) {
        if (!active) return;
        if (err instanceof ShipperApiError && err.kind === 'apiUnavailable') {
          setApiUnavailable(true);
        } else {
          pushToast('error', t('common:errors.serverError'));
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [actorUserId, deferredSearch, ownerAccountId, page, pushToast, reloadTick, sortBy, t]);

  const localByOfficialId = useMemo(() => {
    const map = new Map<string, LocalDraftRecord>();
    for (const item of localDrafts) {
      if (item.officialLoadId) {
        map.set(item.officialLoadId, item);
      }
    }
    return map;
  }, [localDrafts]);

  const standaloneLocalDrafts = useMemo(
    () => localDrafts.filter((d) => !d.officialLoadId),
    [localDrafts],
  );

  const readyCount = useMemo(
    () => officialItems.filter((i) => i.isReadyToPublish).length,
    [officialItems],
  );

  const visibleOfficialItems = useMemo(() => {
    if (readinessFilter === 'ready') {
      return officialItems.filter((item) => item.isReadyToPublish);
    }
    if (readinessFilter === 'incomplete') {
      return officialItems.filter((item) => !item.isReadyToPublish);
    }
    return officialItems;
  }, [officialItems, readinessFilter]);

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      await shipperLoadsApi.deleteDraft(
        deleteTarget.loadId,
        deleteTarget.rowVersion,
        { actorUserId, ownerAccountId },
      );
      await shipperIndexedDb.deleteByOfficialLoadId(
        ownerAccountId,
        deleteTarget.loadId,
      );
      pushToast('success', t('loads:editor.toasts.deletedDraft'));
      setDeleteTarget(null);
      refresh();
    } catch (err) {
      if (err instanceof ShipperApiError) {
        pushToast('error', t(`common:errors.${err.kind}`));
      } else {
        pushToast('error', t('common:errors.serverError'));
      }
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmDiscardLocal = async () => {
    if (!discardLocalTarget) return;
    await shipperIndexedDb.deleteLocalDraft(discardLocalTarget.localDraftId);
    setDiscardLocalTarget(null);
    const nextLocals = await shipperIndexedDb.listLocalDrafts(ownerAccountId);
    setLocalDrafts(nextLocals);
  };

  return {
    catalogs,
    localDrafts,
    standaloneLocalDrafts,
    localByOfficialId,
    officialItems,
    visibleOfficialItems,
    totalCount,
    readyCount,
    hasNextPage,
    search,
    deferredSearch,
    setSearch,
    readinessFilter,
    setReadinessFilter,
    sortBy,
    setSortBy,
    page,
    setPage,
    loading,
    apiUnavailable,
    deleteTarget,
    setDeleteTarget,
    discardLocalTarget,
    setDiscardLocalTarget,
    busy,
    toasts,
    dismissToast,
    refresh,
    handleConfirmDelete,
    handleConfirmDiscardLocal,
  };
}
