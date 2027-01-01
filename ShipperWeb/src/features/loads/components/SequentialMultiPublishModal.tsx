import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ShipperApiError,
  type RequestActorContext,
} from '../../../shared/api/httpClient.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { SearchableSelect } from '../../../shared/components/ui/SearchableSelect.tsx';
import { StatusBadge } from '../../../shared/components/ui/StatusBadge.tsx';
import { useEscapeLayer, useFocusRestore } from '../../../shared/keyboard/useEscapeLayer.ts';
import { shipperIndexedDb } from '../../../shared/storage/shipperIndexedDb.ts';
import { formatCurrencyLabel } from '../../../shared/utils/currencyLabels.ts';
import { shipperWalletApi } from '../../wallet/api/walletApi.ts';
import type { WalletRecordDto } from '../../wallet/types/wallet.types.ts';
import { loadShipperCatalogBundle } from '../api/publicCatalogsApi.ts';
import { shipperLoadsApi } from '../api/shipperLoadsApi.ts';
import type {
  LoadListItemDto,
  PublicGovernancePolicyItem,
  ShipperCatalogBundle,
} from '../types/loads.types.ts';
import {
  buildSequentialPublishPlan,
  initializeSequentialStates,
  runSequentialMultiPublish,
  summarizePlanByCurrency,
  type SequentialPublishAudience,
  type SequentialPublishItemState,
} from '../utils/sequentialMultiPublish.ts';

const EMPTY_ITEM_STATES: SequentialPublishItemState[] = [];

export interface SequentialMultiPublishModalProps {
  open: boolean;
  items: LoadListItemDto[];
  catalogs: ShipperCatalogBundle | null;
  isCommercial: boolean;
  actor: RequestActorContext;
  lang: 'ar' | 'en';
  onClose: (didPublishAny: boolean) => void;
  onRunningChange?: (running: boolean) => void;
  onRunFinished?: (result: {
    succeeded: number;
    failed: number;
    total: number;
    succeededLoadIds: string[];
  }) => void;
}

export function SequentialMultiPublishModal({
  open,
  items,
  catalogs,
  isCommercial,
  actor,
  lang,
  onClose,
  onRunningChange,
  onRunFinished,
}: SequentialMultiPublishModalProps) {
  const { t } = useTranslation(['loads', 'common']);
  const [catalogOverride, setCatalogOverride] = useState<{
    batchSignature: string;
    baseCatalogs: ShipperCatalogBundle | null;
    catalogs: ShipperCatalogBundle;
  } | null>(null);
  const [retryingFee, setRetryingFee] = useState(false);
  const [wallets, setWallets] = useState<WalletRecordDto[] | null>(null);
  const [walletError, setWalletError] = useState(false);
  const [audienceChoice, setAudienceChoice] = useState<{
    ownerAccountId: string;
    batchSignature: string;
    audience: SequentialPublishAudience;
  } | null>(null);
  const [running, setRunning] = useState(false);
  const [itemStatesByOwner, setItemStatesByOwner] = useState<
    Record<string, SequentialPublishItemState[]>
  >({});
  const itemStates = itemStatesByOwner[actor.ownerAccountId] ?? EMPTY_ITEM_STATES;
  const setItemStates = (
    update:
      | SequentialPublishItemState[]
      | ((previous: SequentialPublishItemState[]) => SequentialPublishItemState[]),
  ) => {
    setItemStatesByOwner((previous) => {
      const current = previous[actor.ownerAccountId] ?? [];
      const next = typeof update === 'function' ? update(current) : update;
      return { ...previous, [actor.ownerAccountId]: next };
    });
  };
  const batchSignature = useMemo(
    () => items.map((item) => `${item.loadId}:${item.rowVersion}`).sort().join('|'),
    [items],
  );
  const activeCatalogs =
    catalogOverride?.batchSignature === batchSignature && catalogOverride.baseCatalogs === catalogs
      ? catalogOverride.catalogs
      : catalogs;

  useEffect(() => {
    if (!open) return;

    const controller = new AbortController();
    shipperWalletApi
      .listMyWallets(actor, controller.signal)
      .then((res) => {
        setWallets(res);
        setWalletError(false);
      })
      .catch(() => {
        setWallets(null);
        setWalletError(true);
      });

    return () => controller.abort();
  }, [actor, catalogs, isCommercial, open]);

  const ownerCommissionRate = useMemo<number | null>(() => {
    const matched = activeCatalogs?.governance?.commissionRates?.find(
      (r) => r.actorRoleCode === (isCommercial ? 'CommercialShipper' : 'IndividualShipper'),
    );
    return typeof matched?.ownerCommissionRate === 'number' &&
      Number.isFinite(matched.ownerCommissionRate)
      ? matched.ownerCommissionRate
      : null;
  }, [activeCatalogs, isCommercial]);

  const allowedAudiences = useMemo<PublicGovernancePolicyItem[]>(() => {
    const list = activeCatalogs?.governance?.audiencePolicies ?? [];
    return list.filter(
      (p) => p.isActive && (isCommercial ? p.allowedForCommercialShipper : p.allowedForIndividualShipper),
    );
  }, [activeCatalogs, isCommercial]);

  const stateByLoadId = useMemo(
    () => new Map(itemStates.map((state) => [state.loadId, state])),
    [itemStates],
  );
  const batchDefaultAudience = useMemo<SequentialPublishAudience | null>(() => {
    const unresolvedAudiences = items
      .map((item) => stateByLoadId.get(item.loadId))
      .filter((state) => state?.status === 'failed' && state.keepIdempotencyKey)
      .map((state) => state?.audience)
      .filter((value): value is SequentialPublishAudience => value !== null && value !== undefined);
    const unresolvedUnique = [...new Set(unresolvedAudiences)];

    const savedAudiences = [...new Set(
      items
        .map((item) => item.draftAudience)
        .filter((value): value is SequentialPublishAudience => value !== null && value !== undefined),
    )];
    const savedUnique = savedAudiences.filter((value) =>
      allowedAudiences.some((option) => option.code === value),
    );
    const defaultAud = allowedAudiences.find((p) =>
      isCommercial ? p.isDefaultForCommercialShipper : p.isDefaultForIndividualShipper,
    )?.code;
    const policyDefault =
      defaultAud === 'AllProviders' ||
      defaultAud === 'IndependentDriversOnly' ||
      defaultAud === 'TransportPartnersOnly'
        ? defaultAud
        : allowedAudiences.length === 1
          ? allowedAudiences[0].code as SequentialPublishAudience
          : null;

    if (unresolvedUnique.length === 1) {
      return unresolvedUnique[0];
    }
    if (unresolvedUnique.length > 1) return null;
    if (savedUnique.length === 1 && savedAudiences.length === 1) return savedUnique[0];
    return policyDefault;
  }, [allowedAudiences, isCommercial, items, stateByLoadId]);
  const userAudienceChoice =
    audienceChoice?.ownerAccountId === actor.ownerAccountId &&
    audienceChoice.batchSignature === batchSignature &&
    allowedAudiences.some((option) => option.code === audienceChoice.audience)
      ? audienceChoice.audience
      : null;
  const effectiveAudience = userAudienceChoice ?? batchDefaultAudience;

  const plan = useMemo(() => {
    if (ownerCommissionRate === null) return [];
    return buildSequentialPublishPlan(items, ownerCommissionRate);
  }, [items, ownerCommissionRate]);

  const currencyTotals = useMemo(() => summarizePlanByCurrency(plan), [plan]);

  const walletByCurrency = useMemo(() => {
    const map = new Map<string, number>();
    for (const w of wallets ?? []) {
      map.set(w.currencyCode.toUpperCase(), w.availableBalance);
    }
    return map;
  }, [wallets]);

  const hasInsufficientForAnyCurrency = useMemo(
    () =>
      wallets !== null &&
      currencyTotals.some((tot) => {
        if (tot.totalRequiredHold === null || tot.totalRequiredHold <= 0) return false;
        const avail = walletByCurrency.get(tot.currencyCode) ?? 0;
        return avail < tot.totalRequiredHold;
      }),
    [currencyTotals, walletByCurrency, wallets],
  );

  const currentStates = useMemo(() => {
    const initialized = initializeSequentialStates(plan);
    return plan.map((row, index) => {
      const existing = stateByLoadId.get(row.loadId);
      return existing?.rowVersion === row.rowVersion ? existing : initialized[index];
    });
  }, [plan, stateByLoadId]);
  const hasAmbiguousFailures = currentStates.some(
    (state) => state.status === 'failed' && state.keepIdempotencyKey,
  );

  const succeededCount = useMemo(
    () => currentStates.filter((s) => s.status === 'succeeded').length,
    [currentStates],
  );
  const failedCount = useMemo(
    () => currentStates.filter((s) => s.status === 'failed').length,
    [currentStates],
  );
  const doneCount = succeededCount + failedCount;
  const hasStarted = currentStates.some((state) => state.status !== 'pending');
  const canChooseAudience =
    !running &&
    (!hasStarted || (failedCount > 0 && !hasAmbiguousFailures));
  const hasOpenBiddingRows = plan.some((row) => row.pricingMode === 'OpenBidding');

  useEscapeLayer({
    active: open,
    canDismiss: true,
    onDismiss: () => onClose(hasStarted || running),
  });
  useFocusRestore(open);

  if (!open || items.length === 0) return null;

  const handleRetryCommission = async () => {
    setRetryingFee(true);
    try {
      const refreshed = await loadShipperCatalogBundle(true);
      setCatalogOverride({ batchSignature, baseCatalogs: catalogs, catalogs: refreshed });
    } catch {
      // Keep unavailable state visible; never fall back to 0%.
    } finally {
      setRetryingFee(false);
    }
  };

  const executeRun = async (initialStates: SequentialPublishItemState[]) => {
    if (
      plan.length === 0 ||
      running ||
      effectiveAudience === null
    ) {
      return;
    }
    setRunning(true);
    onRunningChange?.(true);

    const finalStates = await runSequentialMultiPublish({
      plan,
      currentStates: initialStates,
      audience: effectiveAudience,
      publishOne: async (req) => {
        const res = await shipperLoadsApi.publish(
          req.loadId,
          {
            pricingMode: req.pricingMode,
            audience: req.audience,
            distributionScope: 'OpenMarketplaceOnly',
            biddingDeadlineUtc: null,
            idempotencyKey: req.idempotencyKey,
            rowVersion: req.rowVersion,
          },
          actor,
        );
        await shipperIndexedDb.deleteByOfficialLoadId(actor.ownerAccountId, req.loadId);
        return res;
      },
      formatError: (err) => {
        if (err instanceof ShipperApiError) {
          return err.message || t(`common:errors.${err.kind}`);
        }
        return t('common:errors.serverError');
      },
      onStateChange: (next) => {
        setItemStates((previous) => {
          const merged = new Map(previous.map((state) => [state.loadId, state]));
          for (const state of next) merged.set(state.loadId, state);
          return [...merged.values()];
        });
      },
    });

    setRunning(false);
    onRunningChange?.(false);
    onRunFinished?.({
      succeeded: finalStates.filter((state) => state.status === 'succeeded').length,
      failed: finalStates.filter((state) => state.status === 'failed').length,
      total: finalStates.length,
      succeededLoadIds: finalStates
        .filter((state) => state.status === 'succeeded')
        .map((state) => state.loadId),
    });
  };

  const ratePctLabel =
    ownerCommissionRate !== null
      ? `${Number((ownerCommissionRate * 100).toFixed(2))}%`
      : null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t('loads:multiPublish.modalTitle')}
      onClick={() => onClose(hasStarted || running)}
      className="shipper-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-scrim p-4 backdrop-blur-[1px]"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-[20px] border border-line-subtle bg-surface shadow-2xl"
      >
        <header className="flex items-start justify-between gap-3 border-b border-line-subtle px-5 py-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-[17px] font-bold text-ink">
                {t('loads:multiPublish.modalTitle')}
              </h2>
              <span className="rounded-full bg-primary-soft px-2.5 py-0.5 text-[11.5px] font-bold text-primary-text">
                {t('loads:multiPublish.itemCountBadge', { count: items.length })}
              </span>
            </div>
            <p className="mt-1 text-[12.5px] leading-relaxed text-ink-muted">
              {t('loads:multiPublish.modalSubtitle')}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onClose(hasStarted || running)}
            aria-label={t('common:actions.close')}
            className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-[10px] border border-line-subtle bg-surface text-ink-muted hover:text-ink disabled:opacity-40"
          >
            <AppIcon name="close" size="sm" />
          </button>
        </header>

        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {ownerCommissionRate === null ? (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-warning-border bg-warning-soft px-4 py-3 text-[13px] font-semibold text-warning-strong"
            >
              <span>{t('loads:multiPublish.commissionUnavailable')}</span>
              <button
                type="button"
                disabled={retryingFee}
                onClick={() => void handleRetryCommission()}
                className="shipper-btn-press cursor-pointer rounded-[10px] border border-warning-border bg-surface px-3 py-1.5 text-[12px] font-bold text-warning-strong disabled:opacity-50"
              >
                {t('loads:multiPublish.commissionRetry')}
              </button>
            </div>
          ) : (
            <>
              <section className="rounded-[12px] border border-line-subtle bg-surface-subtle/50 px-4 py-3">
                <label
                  htmlFor="multi-publish-audience"
                  className="mb-1 block text-[12.5px] font-bold text-ink-secondary"
                >
                  {t('loads:multiPublish.audienceLabel')}
                </label>
                {allowedAudiences.length === 0 ? (
                  <div role="alert" className="flex flex-wrap items-center justify-between gap-3">
                    <span className="text-[12.5px] font-semibold text-warning-strong">
                      {t('loads:multiPublish.audienceUnavailable')}
                    </span>
                    <button
                      type="button"
                      disabled={retryingFee}
                      onClick={() => void handleRetryCommission()}
                      className="shipper-btn-press cursor-pointer rounded-[10px] border border-warning-border bg-surface px-3 py-1.5 text-[12px] font-bold text-warning-strong disabled:opacity-50"
                    >
                      {t('loads:multiPublish.audienceRetry')}
                    </button>
                  </div>
                ) : allowedAudiences.length === 1 ? (
                  <div className="rounded-[10px] border border-line bg-surface px-3 py-2 text-[13px] font-bold text-ink">
                    {t('loads:multiPublish.audienceOnlyAllowed', {
                      audience: lang === 'en' ? allowedAudiences[0].nameEn : allowedAudiences[0].nameAr,
                    })}
                  </div>
                ) : (
                  <SearchableSelect
                    id="multi-publish-audience"
                    value={effectiveAudience ?? ''}
                    disabled={!canChooseAudience}
                    onValueChange={(v) => setAudienceChoice({
                      ownerAccountId: actor.ownerAccountId,
                      batchSignature,
                      audience: v as SequentialPublishAudience,
                    })}
                    className="shipper-input px-3 text-[13px]"
                  >
                    <option value="">{t('loads:multiPublish.audienceChoose')}</option>
                    {allowedAudiences.map((a) => (
                      <option key={a.code} value={a.code}>
                        {lang === 'en' ? a.nameEn : a.nameAr}
                      </option>
                    ))}
                  </SearchableSelect>
                )}
                <p className="mt-1.5 text-[12px] leading-relaxed text-ink-muted">
                  {t('loads:multiPublish.audienceApplyCount', { count: items.length })}
                </p>
                {effectiveAudience === null && allowedAudiences.length > 1 && (
                  <p className="mt-1 text-[12px] font-semibold text-warning-strong">
                    {t('loads:multiPublish.audienceChoose')}
                  </p>
                )}
                {hasAmbiguousFailures && (
                  <p className="mt-1 text-[12px] font-semibold text-warning-strong">
                    {t('loads:multiPublish.ambiguousAudienceLocked')}
                  </p>
                )}
              </section>

              {hasOpenBiddingRows && ratePctLabel && (
                <p className="rounded-[10px] border border-info-border bg-info-soft px-3.5 py-2.5 text-[12.5px] font-medium leading-relaxed text-info-strong">
                  {t('loads:editor.pricing.commissionOpenBiddingHint', { rate: ratePctLabel })}
                </p>
              )}

              {/* Totals per currency (never mix currencies) */}
              <div className="space-y-2.5">
                {currencyTotals.map((tot) => {
                  const label = formatCurrencyLabel(tot.currencyCode, lang);
                  const avail = walletByCurrency.get(tot.currencyCode);
                  const short =
                    tot.totalRequiredHold !== null &&
                    tot.totalRequiredHold > 0 &&
                    typeof avail === 'number' &&
                    avail < tot.totalRequiredHold;

                  return (
                    <div
                      key={tot.currencyCode}
                      className={`rounded-[14px] border p-3.5 ${
                        short
                          ? 'border-warning-border bg-warning-soft/35'
                          : 'border-primary-border bg-primary-soft/30'
                      }`}
                    >
                      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[12px]">
                        <span className="font-bold text-ink">
                          {label} · {t('loads:multiPublish.itemCountBadge', { count: tot.count })}
                          {ratePctLabel ? ` · ${t('loads:editor.pricing.commissionFeeLabel', { rate: ratePctLabel })}` : ''}
                        </span>
                        {typeof avail === 'number' ? (
                          <span className={`font-semibold tabular-nums ${short ? 'text-warning-strong' : 'text-ink-secondary'}`}>
                            {t('loads:multiPublish.walletAvailableLabel')}:{' '}
                            <span dir="ltr" className="font-mono font-bold">
                              {avail.toLocaleString()} {label}
                            </span>
                          </span>
                        ) : walletError ? (
                          <span className="text-ink-muted">
                            {t('loads:multiPublish.walletUnavailableHint')}
                          </span>
                        ) : null}
                      </div>

                      <dl className="grid grid-cols-1 gap-2 sm:grid-cols-3 text-[12.5px]">
                        <div className="rounded-[10px] border border-line-subtle bg-surface px-3 py-2">
                          <dt className="text-ink-muted">{t('loads:multiPublish.totalFreightLabel')}</dt>
                          <dd dir="ltr" className="mt-0.5 font-mono font-bold text-ink tabular-nums">
                            {tot.totalFreight === null ? '—' : `${tot.totalFreight.toLocaleString()} ${label}`}
                          </dd>
                        </div>
                        <div className="rounded-[10px] border border-line-subtle bg-surface px-3 py-2">
                          <dt className="text-ink-muted">{t('loads:multiPublish.totalFeesLabel')}</dt>
                          <dd dir="ltr" className="mt-0.5 font-mono font-bold text-ink-secondary tabular-nums">
                            {tot.totalServiceFees === null ? '—' : `${tot.totalServiceFees.toLocaleString()} ${label}`}
                          </dd>
                        </div>
                        <div className="rounded-[10px] border border-primary-border bg-surface px-3 py-2">
                          <dt className="font-semibold text-primary-text">
                            {t('loads:multiPublish.totalHoldLabel')}
                          </dt>
                          <dd dir="ltr" className="mt-0.5 font-mono font-extrabold text-primary-text tabular-nums">
                            {tot.totalRequiredHold === null ? '—' : `${tot.totalRequiredHold.toLocaleString()} ${label}`}
                          </dd>
                        </div>
                      </dl>
                    </div>
                  );
                })}
              </div>

              {hasInsufficientForAnyCurrency && !hasStarted && (
                <div
                  role="status"
                  className="flex items-center gap-2 rounded-[10px] border border-warning-border bg-warning-soft px-3.5 py-2.5 text-[12.5px] font-semibold text-warning-strong"
                >
                  <AppIcon name="alertTriangle" size="xs" className="shrink-0" />
                  <span>{t('loads:multiPublish.insufficientBalanceWarning')}</span>
                </div>
              )}

              {hasStarted && (
                <div
                  role="status"
                  aria-live="polite"
                  className={`flex flex-wrap items-center justify-between gap-2 rounded-[12px] border px-4 py-2.5 text-[13px] font-bold ${
                    running
                      ? 'border-info-border bg-info-soft text-info-strong'
                      : failedCount > 0
                        ? 'border-warning-border bg-warning-soft text-warning-strong'
                        : 'border-success-border bg-success-soft text-success-strong'
                  }`}
                >
                  <span>
                    {running
                      ? t('loads:multiPublish.publishingProgress', {
                          done: doneCount,
                          total: plan.length,
                        })
                      : failedCount > 0
                        ? t('loads:multiPublish.resultSummaryPartial', {
                            succeeded: succeededCount,
                            failed: failedCount,
                            total: plan.length,
                          })
                        : t('loads:multiPublish.resultSummarySuccess', {
                            succeeded: succeededCount,
                            total: plan.length,
                          })}
                  </span>
                </div>
              )}

              {running && (
                <p className="text-[12.5px] font-medium text-ink-muted">
                  {t('loads:multiPublish.closeKeepsRunningHint')}
                </p>
              )}

              {/* Per-load itemized breakdown & live status */}
              <div className="overflow-x-auto rounded-[12px] border border-line-subtle">
                <table className="w-full min-w-[560px] border-collapse text-start text-[12.5px]">
                  <thead>
                    <tr className="border-b border-line-subtle bg-surface-subtle text-[11.5px] font-bold text-ink-muted">
                      <th className="px-3 py-2.5 text-start">{t('loads:multiPublish.colLoad')}</th>
                      <th className="px-3 py-2.5 text-start">{t('loads:multiPublish.colMode')}</th>
                      <th className="px-3 py-2.5 text-start">{t('loads:multiPublish.colFreight')}</th>
                      <th className="px-3 py-2.5 text-start">{t('loads:multiPublish.colFee')}</th>
                      <th className="px-3 py-2.5 text-start">{t('loads:multiPublish.colHoldNow')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line-subtle">
                    {plan.map((row) => {
                      const st = stateByLoadId.get(row.loadId);
                      const currencyLabel = formatCurrencyLabel(row.loadCurrency, lang);
                      return (
                        <tr key={row.loadId}>
                          <td className="px-3 py-2.5 align-top">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span dir="ltr" className="font-mono font-bold text-ink">
                                {row.publicLoadNumber}
                              </span>
                              {st && (
                                <StatusBadge
                                  label={t(
                                    st.status === 'succeeded'
                                      ? 'loads:multiPublish.statusSucceeded'
                                      : st.status === 'failed'
                                        ? 'loads:multiPublish.statusFailed'
                                        : st.status === 'publishing'
                                          ? 'loads:multiPublish.statusPublishing'
                                          : 'loads:multiPublish.statusPending',
                                  )}
                                  tone={
                                    st.status === 'succeeded'
                                      ? 'success'
                                      : st.status === 'failed'
                                        ? 'danger'
                                        : st.status === 'publishing'
                                          ? 'info'
                                          : 'neutral'
                                  }
                                />
                              )}
                            </div>
                            {st?.status === 'failed' && st.errorMessage && (
                              <p className="mt-1 text-[11.5px] font-semibold text-danger-strong">
                                {st.errorMessage}
                              </p>
                            )}
                          </td>
                          <td className="px-3 py-2.5 align-top text-ink-secondary">
                            {t(
                              row.pricingMode === 'OpenBidding'
                                ? 'loads:editor.pricing.negotiable'
                                : 'loads:editor.pricing.fixedPrice',
                            )}
                          </td>
                          <td dir="ltr" className="px-3 py-2.5 align-top font-mono font-semibold text-ink tabular-nums">
                            {row.freightAmount !== null
                              ? `${row.freightAmount.toLocaleString()} ${currencyLabel}`
                              : '—'}
                          </td>
                          <td dir="ltr" className="px-3 py-2.5 align-top font-mono text-ink-secondary tabular-nums">
                            {row.serviceFeeAmount !== null
                              ? `${row.serviceFeeAmount.toLocaleString()} ${currencyLabel}`
                              : '—'}
                          </td>
                          <td className="px-3 py-2.5 align-top">
                            {row.requiredHoldAmount === null ? (
                              <span className="font-mono text-ink-muted">—</span>
                            ) : row.requiredHoldAmount > 0 ? (
                              <span dir="ltr" className="font-mono font-bold text-primary-text tabular-nums">
                                {row.requiredHoldAmount.toLocaleString()} {currencyLabel}
                              </span>
                            ) : (
                              <span className="inline-flex rounded-full bg-success-soft px-2 py-0.5 text-[11px] font-bold text-success-strong">
                                {t('loads:multiPublish.zeroHoldPill')}
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>

        <footer className="flex flex-wrap items-center justify-end gap-2.5 border-t border-line-subtle bg-surface-subtle/50 px-5 py-3.5">
          <button
            type="button"
            onClick={() => onClose(hasStarted || running)}
            className="shipper-btn-press inline-flex min-h-[42px] cursor-pointer items-center rounded-[12px] border border-line bg-surface px-4 text-[13px] font-bold text-ink hover:border-primary disabled:opacity-50"
          >
            {hasStarted
              ? running
                ? t('loads:multiPublish.closeAndContinueBtn')
                : t('loads:multiPublish.closeAndRefreshBtn')
              : t('loads:multiPublish.cancelBtn')}
          </button>

          {!hasStarted && ownerCommissionRate !== null && (
            <button
              type="button"
              disabled={
                running ||
                plan.length === 0 ||
                effectiveAudience === null ||
                allowedAudiences.length === 0
              }
              onClick={() => void executeRun(initializeSequentialStates(plan))}
              className="shipper-btn-press inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-[12px] bg-primary px-5 text-[13.5px] font-bold text-on-accent hover:bg-primary-hover disabled:opacity-50"
            >
              <AppIcon name="checkDouble" size="xs" />
              <span>
                {t('loads:multiPublish.confirmStartBtn', { count: plan.length })}
              </span>
            </button>
          )}

          {hasStarted && !running && failedCount > 0 && (
            <button
              type="button"
              disabled={
                effectiveAudience === null ||
                allowedAudiences.length === 0
              }
              onClick={() => void executeRun(currentStates)}
              className="shipper-btn-press inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-[12px] bg-warning px-5 text-[13.5px] font-bold text-on-accent hover:bg-warning-hover"
            >
              <AppIcon name="refresh" size="xs" />
              <span>
                {t('loads:multiPublish.retryFailedBtn', { count: failedCount })}
              </span>
            </button>
          )}
        </footer>
      </div>
    </div>
  );
}
