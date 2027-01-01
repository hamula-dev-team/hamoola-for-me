import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { useShipperSession } from '../../../shared/auth/shipperSessionContext.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { ShipperShell } from '../../../shared/components/layout/ShipperShell.tsx';
import { ConfirmDialog } from '../../../shared/components/ui/ConfirmDialog.tsx';
import { EmptyState } from '../../../shared/components/ui/EmptyState.tsx';
import { FilterChips } from '../../../shared/components/ui/FilterChips.tsx';
import { KpiCard } from '../../../shared/components/ui/KpiCard.tsx';
import { SearchableSelect } from '../../../shared/components/ui/SearchableSelect.tsx';
import { StatusBadge } from '../../../shared/components/ui/StatusBadge.tsx';
import { ToastBanner } from '../../../shared/components/ui/ToastBanner.tsx';
import { shipperIndexedDb } from '../../../shared/storage/shipperIndexedDb.ts';
import { LocalDraftsSection } from '../components/LocalDraftsSection.tsx';
import { SequentialMultiPublishModal } from '../components/SequentialMultiPublishModal.tsx';
import {
  type DraftSortOption,
  useDraftsList,
} from '../hooks/useDraftsList.ts';
import type { LoadListItemDto } from '../types/loads.types.ts';
import { formatCompactDateTime } from '../utils/draftFormatting.ts';
import { resolveStopDisplayLabel } from '../utils/draftMappers.ts';

export function DraftsListPage() {
  const { i18n, t } = useTranslation(['loads', 'common']);
  const lang = i18n.language === 'en' ? 'en' : 'ar';
  const navigate = useNavigate();
  const { actorUserId, ownerAccountId, profileType, isCommercial } = useShipperSession();

  const state = useDraftsList();
  const [selectedItemsByIdState, setSelectedItemsByIdState] =
    useState<Record<string, LoadListItemDto>>({});
  const [multiPublishItems, setMultiPublishItems] = useState<LoadListItemDto[] | null>(null);
  const [multiPublishOpen, setMultiPublishOpen] = useState(false);
  const [multiPublishRunning, setMultiPublishRunning] = useState(false);
  const [multiPublishResult, setMultiPublishResult] = useState<{
    succeeded: number;
    failed: number;
    total: number;
  } | null>(null);
  const [loadingAllReady, setLoadingAllReady] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const selectedItemsById = useMemo(() => {
    const next = { ...selectedItemsByIdState };
    for (const current of state.officialItems) {
      if (!Object.hasOwn(next, current.loadId)) continue;
      if (current.isReadyToPublish) next[current.loadId] = current;
      else delete next[current.loadId];
    }
    return next;
  }, [selectedItemsByIdState, state.officialItems]);
  const selectedIds = useMemo(() => Object.keys(selectedItemsById), [selectedItemsById]);

  const visibleReadyItems = useMemo(
    () => state.visibleOfficialItems.filter((item) => item.isReadyToPublish),
    [state.visibleOfficialItems],
  );
  const selectedReadyItems = useMemo(
    () => Object.values(selectedItemsById).filter((item) => item.isReadyToPublish),
    [selectedItemsById],
  );
  const allReadySelected =
    visibleReadyItems.length > 0 && visibleReadyItems.every((item) => selectedIds.includes(item.loadId));

  const toggleRowSelection = (item: LoadListItemDto) => {
    setSelectedItemsByIdState((previous) => {
      if (Object.hasOwn(previous, item.loadId)) {
        const next = { ...previous };
        delete next[item.loadId];
        return next;
      }
      return { ...previous, [item.loadId]: item };
    });
  };

  const toggleSelectAllReady = () => {
    if (allReadySelected) {
      setSelectedItemsByIdState((previous) => {
        const next = { ...previous };
        for (const item of visibleReadyItems) delete next[item.loadId];
        return next;
      });
    } else {
      setSelectedItemsByIdState((previous) => ({
        ...previous,
        ...Object.fromEntries(visibleReadyItems.map((item) => [item.loadId, item])),
      }));
    }
  };

  const openMultiPublish = (items: LoadListItemDto[]) => {
    setMultiPublishItems(items);
    setMultiPublishResult(null);
    setMultiPublishOpen(true);
  };

  const publishAllReady = async () => {
    if (loadingAllReady || multiPublishRunning) return;
    setLoadingAllReady(true);
    try {
      const items = await state.getAllReadyOfficialItems();
      if (items.length > 0) openMultiPublish(items);
      else setToastMsg(t('loads:multiPublish.noReadyLoadsToast'));
    } catch {
      setToastMsg(t('common:errors.serverError'));
    } finally {
      setLoadingAllReady(false);
    }
  };
  const hasFilterQuery =
    Boolean(state.deferredSearch) ||
    state.readinessFilter !== 'all' ||
    Boolean(state.batchFilter);
  const showOfficialSection = state.totalCount > 0 || hasFilterQuery;

  return (
    <ShipperShell
      breadcrumb={[t('common:nav.groups.loads'), t('loads:page.draftsTitle')]}
      statusBadge={
        shipperIndexedDb.isFallbackMemoryMode
          ? t('common:shell.indexedDbFallbackNotice')
          : undefined
      }
    >
      <div className="space-y-5">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-[22px] font-bold tracking-tight text-ink">
              {t('loads:page.draftsTitle')}
            </h1>
            <p className="mt-0.5 text-[13.5px] text-ink-muted">
              {t('loads:page.draftsSubtitle')}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {selectedReadyItems.length > 0 && (
              <button
                type="button"
                disabled={multiPublishRunning || loadingAllReady}
                onClick={() => openMultiPublish(selectedReadyItems)}
                className="shipper-btn-press inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-[12px] bg-success px-4 text-[13.5px] font-bold text-on-accent hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <AppIcon name="checkDouble" size="sm" />
                <span>
                  {t('loads:multiPublish.publishSelectedBtn', {
                    count: selectedReadyItems.length,
                  })}
                </span>
              </button>
            )}
            {state.totalCount > 0 &&
              state.readinessFilter !== 'incomplete' &&
              selectedReadyItems.length === 0 && (
              <button
                type="button"
                disabled={loadingAllReady || multiPublishRunning}
                onClick={() => void publishAllReady()}
                className="shipper-btn-press inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-[12px] border border-success-border bg-success-soft px-4 text-[13.5px] font-bold text-success-strong hover:bg-success-soft/80 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <AppIcon name="checkDouble" size="sm" />
                <span>
                  {loadingAllReady
                    ? t('loads:multiPublish.publishAllReadyLoading')
                    : t('loads:multiPublish.publishAllReadyBtn')}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={state.refresh}
              className="shipper-btn-press inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-[12px] border border-line bg-surface px-4 text-[13.5px] font-bold text-ink hover:border-primary hover:text-primary-text"
            >
              <AppIcon name="refresh" size="sm" />
              <span>{t('common:actions.refresh')}</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('/loads/bulk-create')}
              className="shipper-btn-press inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-[12px] border border-primary-border bg-primary-soft px-4 text-[13.5px] font-bold text-primary-text hover:bg-primary/15"
            >
              <AppIcon name="layers" size="sm" />
              <span>{t('common:nav.items.bulkCreate')}</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('/loads/new')}
              className="shipper-btn-press inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-[12px] bg-primary px-4 text-[14px] font-bold text-on-accent hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <AppIcon name="plus" size="sm" />
              <span>{t('common:nav.items.newLoad')}</span>
            </button>
          </div>
        </div>

        {multiPublishItems && !multiPublishOpen && (multiPublishRunning || multiPublishResult) && (
          <div
            role="status"
            aria-live="polite"
            className={`flex flex-wrap items-center justify-between gap-3 rounded-[12px] border px-4 py-3 text-[13px] font-semibold ${
              multiPublishRunning
                ? 'border-info-border bg-info-soft text-info-strong'
                : multiPublishResult && multiPublishResult.failed > 0
                  ? 'border-warning-border bg-warning-soft text-warning-strong'
                  : 'border-success-border bg-success-soft text-success-strong'
            }`}
          >
            <span>
              {multiPublishRunning
                ? t('loads:multiPublish.backgroundPublishing')
                : multiPublishResult && multiPublishResult.failed > 0
                  ? t('loads:multiPublish.resultSummaryPartial', multiPublishResult)
                  : t('loads:multiPublish.resultSummarySuccess', {
                      succeeded: multiPublishResult?.succeeded ?? 0,
                      total: multiPublishResult?.total ?? 0,
                    })}
            </span>
            <button
              type="button"
              onClick={() => setMultiPublishOpen(true)}
              className="shipper-btn-press min-h-[34px] cursor-pointer rounded-[9px] border border-current px-3 text-[12px] font-bold"
            >
              {t('loads:multiPublish.reopenReviewBtn')}
            </button>
          </div>
        )}

        {/* Interactive Draft KPIs (Clean, Zero Filler Subtitles) */}
        <div className="grid gap-3.5 sm:grid-cols-3">
          <KpiCard
            label={t('loads:kpi.officialDrafts')}
            value={state.totalCount}
            icon="fileText"
            tone="teal"
            active={state.readinessFilter === 'all'}
            loading={state.loading}
            onClick={() => state.setReadinessFilter('all')}
          />
          <KpiCard
            label={t('loads:kpi.readyToPublish')}
            value={state.readyCount}
            icon="check"
            tone="emerald"
            active={state.readinessFilter === 'ready'}
            loading={state.loading}
            onClick={() =>
              state.setReadinessFilter((prev) =>
                prev === 'ready' ? 'all' : 'ready',
              )
            }
          />
          <KpiCard
            label={t('loads:kpi.localUnsaved')}
            value={state.localDrafts.length}
            icon="clock"
            tone="amber"
            loading={state.loading}
          />
        </div>

        {/* Local Unsent Drafts */}
        <LocalDraftsSection
          items={state.standaloneLocalDrafts}
          catalogs={state.catalogs}
          lang={lang}
          onDiscardRequest={state.setDiscardLocalTarget}
        />

        {/* Official Account Drafts: Toolbar + Table (hidden when no account drafts exist unless filtering) */}
        {showOfficialSection && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-[240px] flex-1 max-w-md">
              <input
                type="search"
                data-shortcut-search="true"
                value={state.search}
                onChange={(e) => {
                  state.setPage(1);
                  state.setSearch(e.target.value);
                }}
                placeholder={t('loads:filters.searchPlaceholder')}
                className="shipper-input px-3.5 text-[13.5px]"
              />
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <FilterChips
                ariaLabel={t('loads:page.draftsTitle')}
                value={state.readinessFilter}
                onChange={state.setReadinessFilter}
                options={[
                  {
                    value: 'all',
                    label: t('loads:filters.all'),
                    count: state.officialItems.length,
                  },
                  {
                    value: 'ready',
                    label: t('loads:filters.ready'),
                    count: state.readyCount,
                  },
                  {
                    value: 'incomplete',
                    label: t('loads:filters.incomplete'),
                    count: state.officialItems.length - state.readyCount,
                  },
                ]}
              />

              {state.batches.length > 0 && (
                <SearchableSelect
                  aria-label={t('loads:filters.batchLabel')}
                  value={state.batchFilter}
                  onValueChange={(value) => {
                    state.setPage(1);
                    state.setBatchFilter(value);
                  }}
                  containerClassName="w-52 max-w-full shrink-0"
                  className="shipper-input px-3 text-[13px] font-semibold"
                >
                  <option value="">{t('loads:filters.allBatches')}</option>
                  {state.batches.map((b) => (
                    <option key={b.creationBatchId} value={b.creationBatchId}>
                      {b.batchLabel} ({b.draftCount})
                    </option>
                  ))}
                </SearchableSelect>
              )}

              <SearchableSelect
                aria-label={t('loads:filters.sortLabel')}
                value={state.sortBy}
                onValueChange={(value) => {
                  state.setPage(1);
                  state.setSortBy(value as DraftSortOption);
                }}
                containerClassName="w-48 max-w-full shrink-0"
                className="shipper-input px-3 text-[13px] font-semibold"
              >
                <option value="updatedDesc">{t('loads:filters.sortUpdatedDesc')}</option>
                <option value="updatedAsc">{t('loads:filters.sortUpdatedAsc')}</option>
                <option value="createdDesc">{t('loads:filters.sortCreatedDesc')}</option>
              </SearchableSelect>
            </div>
          </div>
        )}

        {state.apiUnavailable ? (
          <EmptyState
            icon="alertTriangle"
            title={t('common:errors.apiUnavailable')}
            description={t('loads:localSection.subtitle')}
            actionLabel={t('common:actions.retry')}
            onAction={state.refresh}
          />
        ) : !state.loading &&
          state.visibleOfficialItems.length === 0 &&
          (showOfficialSection || state.standaloneLocalDrafts.length === 0) ? (
          <EmptyState
            icon="packageBox"
            title={t('loads:empty.draftsTitle')}
            description={t('loads:empty.draftsDesc')}
            actionLabel={t('loads:empty.createCta')}
            onAction={() => navigate('/loads/new')}
          />
        ) : state.visibleOfficialItems.length > 0 ? (
          <div className="shipper-surface-card overflow-hidden rounded-[16px] border border-line-subtle bg-surface">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] border-collapse text-start">
                <thead>
                  <tr className="border-b border-line-subtle bg-surface-subtle text-[12px] font-bold text-ink-muted">
                    <th className="w-10 px-3 py-3 text-center">
                      <input
                        type="checkbox"
                        aria-label={t('loads:multiPublish.selectAllReadyAria')}
                        checked={allReadySelected}
                        disabled={visibleReadyItems.length === 0}
                        onChange={toggleSelectAllReady}
                        className="h-4 w-4 cursor-pointer accent-primary disabled:opacity-40"
                      />
                    </th>
                    <th className="px-4 py-3 text-start">{t('loads:table.loadNumber')}</th>
                    <th className="px-4 py-3 text-start">{t('loads:table.route')}</th>
                    <th className="px-4 py-3 text-start">{t('loads:table.cargo')}</th>
                    <th className="px-4 py-3 text-start">{t('loads:table.pricing')}</th>
                    <th className="px-4 py-3 text-start">{t('loads:table.readiness')}</th>
                    <th className="px-4 py-3 text-start">{t('loads:table.updatedAt')}</th>
                    <th className="px-4 py-3 text-end">{t('loads:table.actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line-subtle text-[13.5px]">
                  {state.visibleOfficialItems.map((item) => {
                    const localOverride = state.localByOfficialId.get(item.loadId);
                    const originLabel = resolveStopDisplayLabel(
                      {
                        regionId: item.originRegionId,
                        cityId: item.originCityId,
                        hubId: item.originHubId,
                        customCityName: item.originCustomCityName,
                      },
                      state.catalogs,
                      lang,
                    );
                    const destLabel = resolveStopDisplayLabel(
                      {
                        regionId: item.destinationRegionId,
                        cityId: item.destinationCityId,
                        hubId: item.destinationHubId,
                        customCityName: item.destinationCustomCityName,
                      },
                      state.catalogs,
                      lang,
                    );
                    const category = state.catalogs?.cargo.cargoCategories.find(
                      (c) => c.cargoCategoryId === item.primaryCargoCategoryId,
                    );
                    const cargoName = category
                      ? lang === 'en'
                        ? category.nameEn
                        : category.nameAr
                      : (item.customCargoCategoryName ??
                        t('loads:table.notSpecified'));

                    return (
                      <tr key={item.loadId} className="hover:bg-surface-subtle/60">
                        <td className="px-3 py-3.5 text-center align-middle">
                          <input
                            type="checkbox"
                            aria-label={t('loads:multiPublish.selectRowAria', {
                              number: item.publicLoadNumber || item.loadId.slice(0, 8),
                            })}
                            disabled={!item.isReadyToPublish}
                            checked={selectedIds.includes(item.loadId)}
                            onChange={() => toggleRowSelection(item)}
                            className="h-4 w-4 cursor-pointer accent-primary disabled:cursor-not-allowed disabled:opacity-30"
                          />
                        </td>
                        <td className="px-4 py-3.5 align-middle">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-bold text-ink" dir="ltr">
                              {item.publicLoadNumber || item.loadId.slice(0, 8)}
                            </span>
                            {item.creationBatchId && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-info-soft px-2 py-0.5 text-[10.5px] font-bold text-info-strong">
                                <AppIcon name="layers" size="xs" />
                                #{item.batchSequenceNumber ?? 1}
                              </span>
                            )}
                          </div>
                          {item.shipperReferenceNumber && (
                            <div className="text-[11.5px] text-ink-muted">
                              {item.shipperReferenceNumber}
                            </div>
                          )}
                        </td>

                        <td className="px-4 py-3.5 align-middle">
                          <div className="font-semibold text-ink">
                            {item.stopCount >= 2
                              ? `${originLabel} ← ${destLabel}`
                              : t('loads:table.notSpecified')}
                          </div>
                          <div className="text-[11.5px] text-ink-muted">
                            {t('loads:table.stopsCount', { count: item.stopCount })}
                          </div>
                        </td>

                        <td className="px-4 py-3.5 align-middle">
                          <div className="font-semibold text-ink">{cargoName}</div>
                          <div className="text-[12px] text-ink-muted tabular-nums">
                            {item.estimatedTotalWeightKg
                              ? `${item.estimatedTotalWeightKg.toLocaleString()} ${t('common:units.kg')}`
                              : '—'}
                          </div>
                        </td>

                        <td className="px-4 py-3.5 align-middle">
                          {item.isNegotiable ? (
                            <span className="text-[12.5px] font-semibold text-ink-secondary">
                              {t('loads:table.negotiable')}
                            </span>
                          ) : (
                            <span dir="ltr" className="font-bold text-ink tabular-nums">
                              {item.freightPriceAmount ?? '—'} {item.loadCurrency ?? ''}
                            </span>
                          )}
                        </td>

                        <td className="px-4 py-3.5 align-middle">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <StatusBadge
                              label={
                                item.isReadyToPublish
                                  ? t('loads:table.readyBadge')
                                  : t('loads:table.incompleteBadge')
                              }
                              tone={item.isReadyToPublish ? 'success' : 'warning'}
                              showDot
                            />
                            {localOverride && (
                              <StatusBadge
                                label={t('loads:table.hasLocalBadge')}
                                tone="info"
                              />
                            )}
                          </div>
                          {!item.isReadyToPublish && item.readinessIssues && item.readinessIssues.length > 0 && (
                            <p className="mt-1 max-w-[260px] text-[11.5px] font-medium text-warning-strong">
                              {item.readinessIssues
                                .slice(0, 2)
                                .map((code) => t(`loads:readinessIssues.${code}`, { defaultValue: code }))
                                .join(' · ')}
                              {item.readinessIssues.length > 2 ? ` +${item.readinessIssues.length - 2}` : ''}
                            </p>
                          )}
                        </td>

                        <td className="px-4 py-3.5 align-middle">
                          <span className="text-[12px] text-ink-muted tabular-nums">
                            {formatCompactDateTime(item.updatedAtUtc, lang)}
                          </span>
                        </td>

                        <td className="px-4 py-3.5 align-middle">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => navigate(`/loads/drafts/${item.loadId}`)}
                              className="shipper-btn-press inline-flex min-h-[36px] cursor-pointer items-center rounded-[10px] border border-primary-border bg-primary-soft px-3 text-[12.5px] font-bold text-primary-text hover:bg-primary/15"
                            >
                              {t('common:actions.open')}
                            </button>
                            <button
                              type="button"
                              disabled={state.duplicatingId === item.loadId}
                              onClick={() => void state.handleDuplicateDraft(item)}
                              className="shipper-btn-press inline-flex min-h-[36px] cursor-pointer items-center rounded-[10px] border border-line bg-surface px-2.5 text-[12.5px] font-semibold text-ink-secondary hover:border-primary/50 hover:text-primary-text disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              {state.duplicatingId === item.loadId
                                ? t('loads:table.duplicatingBtn')
                                : t('loads:table.duplicateBtn')}
                            </button>
                            <button
                              type="button"
                              onClick={() => state.setDeleteTarget(item)}
                              className="shipper-btn-press inline-flex min-h-[36px] cursor-pointer items-center rounded-[10px] border border-danger-border bg-danger-subtle px-2.5 text-[12.5px] font-semibold text-danger-strong hover:bg-danger-soft"
                            >
                              {t('common:actions.delete')}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {(state.page > 1 || state.hasNextPage) && (
              <div className="flex items-center justify-between border-t border-line-subtle px-4 py-3">
                <button
                  type="button"
                  disabled={state.page <= 1}
                  onClick={() => state.setPage((p) => Math.max(1, p - 1))}
                  className="shipper-btn-press inline-flex min-h-[36px] cursor-pointer items-center rounded-[10px] border border-line bg-surface px-3 text-[12.5px] font-semibold text-ink disabled:opacity-40"
                >
                  {t('common:actions.previous')}
                </button>
                <span dir="ltr" className="text-[12.5px] font-bold text-ink-muted tabular-nums">
                  {state.page}
                </span>
                <button
                  type="button"
                  disabled={!state.hasNextPage}
                  onClick={() => state.setPage((p) => p + 1)}
                  className="shipper-btn-press inline-flex min-h-[36px] cursor-pointer items-center rounded-[10px] border border-line bg-surface px-3 text-[12.5px] font-semibold text-ink disabled:opacity-40"
                >
                  {t('common:actions.next')}
                </button>
              </div>
            )}
          </div>
        ) : null}
      </div>

      <ConfirmDialog
        open={state.deleteTarget !== null}
        tone="danger"
        title={t('loads:dialogs.deleteTitle')}
        description={t('loads:dialogs.deleteDesc', {
          number: state.deleteTarget?.publicLoadNumber ?? '',
        })}
        confirmLabel={t('common:actions.delete')}
        cancelLabel={t('common:actions.cancel')}
        busy={state.busy}
        onConfirm={() => void state.handleConfirmDelete()}
        onCancel={() => state.setDeleteTarget(null)}
      />

      <ConfirmDialog
        open={state.discardLocalTarget !== null}
        tone="warning"
        title={t('loads:dialogs.discardOnlyTitle')}
        description={t('loads:dialogs.discardOnlyDesc')}
        confirmLabel={t('common:actions.confirm')}
        cancelLabel={t('common:actions.cancel')}
        onConfirm={() => void state.handleConfirmDiscardLocal()}
        onCancel={() => state.setDiscardLocalTarget(null)}
      />

      <SequentialMultiPublishModal
        open={multiPublishOpen}
        items={multiPublishItems ?? []}
        catalogs={state.catalogs}
        isCommercial={isCommercial}
        actor={{ actorUserId, ownerAccountId, profileType }}
        lang={lang}
        onClose={(didPublishAny) => {
          setMultiPublishOpen(false);
          if (didPublishAny) {
            state.refresh();
          }
        }}
        onRunningChange={setMultiPublishRunning}
        onRunFinished={(result) => {
          setMultiPublishRunning(false);
          setMultiPublishResult(result);
          setSelectedItemsByIdState((previous) => {
            const next = { ...previous };
            for (const loadId of result.succeededLoadIds) delete next[loadId];
            return next;
          });
          state.refresh();
          setToastMsg(
            result.failed > 0
              ? t('loads:multiPublish.resultSummaryPartial', result)
              : t('loads:multiPublish.allPublishedToast', { count: result.succeeded }),
          );
        }}
      />

      {toastMsg && (
        <div
          role="status"
          className="fixed bottom-4 start-4 z-40 flex items-center gap-2 rounded-[12px] border border-success-border bg-success-soft px-4 py-2.5 text-[13px] font-bold text-success-strong shadow-md"
        >
          <AppIcon name="check" size="xs" />
          <span>{toastMsg}</span>
          <button
            type="button"
            onClick={() => setToastMsg(null)}
            aria-label={t('common:actions.close')}
            className="cursor-pointer rounded p-0.5 hover:bg-surface/60"
          >
            <AppIcon name="close" size="xs" />
          </button>
        </div>
      )}

      <ToastBanner
        toasts={state.toasts}
        dismissAriaLabel={t('common:actions.close')}
        onDismiss={state.dismissToast}
        onPause={state.pauseToast}
        onResume={state.resumeToast}
      />
    </ShipperShell>
  );
}
