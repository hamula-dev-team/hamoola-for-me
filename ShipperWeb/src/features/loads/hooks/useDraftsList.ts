import { useCallback, useDeferredValue, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useShipperSession } from '../../../shared/auth/shipperSessionContext.ts';
import { ShipperApiError } from '../../../shared/api/httpClient.ts';
import { useToastNotifications } from '../../../shared/hooks/useToastNotifications.ts';
import {
  shipperIndexedDb,
  type LocalDraftRecord,
} from '../../../shared/storage/shipperIndexedDb.ts';
import { loadShipperCatalogBundle } from '../api/publicCatalogsApi.ts';
import { shipperLoadsApi } from '../api/shipperLoadsApi.ts';
import { fetchAllReadyDraftItems } from '../utils/sequentialMultiPublish.ts';
import type {
  BulkBatchSummaryDto,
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
  const [batchFilter, setBatchFilter] = useState('');
  const [batches, setBatches] = useState<BulkBatchSummaryDto[]>([]);
  const [sortBy, setSortBy] = useState<DraftSortOption>('updatedDesc');
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [apiUnavailable, setApiUnavailable] = useState(false);
  const [reloadTick, setReloadTick] = useState(0);

  const [deleteTarget, setDeleteTarget] = useState<LoadListItemDto | null>(null);
  const [discardLocalTarget, setDiscardLocalTarget] =
    useState<LocalDraftRecord | null>(null);
  const [busy, setBusy] = useState(false);
  const { toasts, pushToast, dismissToast, pauseToast, resumeToast } =
    useToastNotifications();

  const refresh = useCallback(() => {
    setLoading(true);
    setApiUnavailable(false);
    setReloadTick((tick) => tick + 1);
  }, []);

  const getAllReadyOfficialItems = useCallback(
    () =>
      fetchAllReadyDraftItems((requestedPage, pageSize) =>
        shipperLoadsApi.list(
          {
            status: 'Draft',
            search: deferredSearch,
            sortBy,
            page: requestedPage,
            pageSize,
            batchId: batchFilter || undefined,
          },
          { actorUserId, ownerAccountId },
        ),
      ),
    [actorUserId, batchFilter, deferredSearch, ownerAccountId, sortBy],
  );

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        await shipperIndexedDb.pruneExpiredLocalDrafts();
        const locals = await shipperIndexedDb.listLocalDrafts(ownerAccountId);
        if (!active) return;
        setLocalDrafts(locals);

        const [draftsRes, bundle, batchList] = await Promise.all([
          shipperLoadsApi.list(
            {
              status: 'Draft',
              search: deferredSearch,
              sortBy,
              page,
              pageSize: 12,
              batchId: batchFilter || undefined,
            },
            { actorUserId, ownerAccountId },
          ),
          loadShipperCatalogBundle().catch(() => null),
          shipperLoadsApi.listBatches({ actorUserId, ownerAccountId }).catch(() => []),
        ]);

        if (!active) return;
        setCatalogs(bundle);
        setBatches(batchList);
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
  }, [actorUserId, batchFilter, deferredSearch, ownerAccountId, page, pushToast, reloadTick, sortBy, t]);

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

  const [duplicatingId, setDuplicatingId] = useState<string | null>(null);
  const handleDuplicateDraft = async (item: LoadListItemDto) => {
    if (duplicatingId) return;
    setDuplicatingId(item.loadId);
    try {
      await shipperLoadsApi.duplicateDraft(item.loadId, { actorUserId, ownerAccountId });
      pushToast('success', t('loads:table.duplicatedToast'));
      refresh();
    } catch (err) {
      if (err instanceof ShipperApiError) {
        pushToast('error', err.message || t(`common:errors.${err.kind}`));
      } else {
        pushToast('error', t('common:errors.serverError'));
      }
    } finally {
      setDuplicatingId(null);
    }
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
    batchFilter,
    setBatchFilter,
    batches,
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
    pauseToast,
    resumeToast,
    refresh,
    getAllReadyOfficialItems,
    duplicatingId,
    handleDuplicateDraft,
    handleConfirmDelete,
    handleConfirmDiscardLocal,
  };
}
