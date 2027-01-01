import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  PartnerApiError,
  type PartnerActorHeadersContext,
} from '../../../shared/api/httpClient.ts';
import { usePartnerSession } from '../../../shared/auth/partnerSessionContext.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { PartnerShell } from '../../../shared/components/layout/PartnerShell.tsx';
import { EmptyState } from '../../../shared/components/ui/EmptyState.tsx';
import { StatusBadge } from '../../../shared/components/ui/StatusBadge.tsx';
import { ToastBanner } from '../../../shared/components/ui/ToastBanner.tsx';
import { useToastNotifications } from '../../../shared/hooks/useToastNotifications.ts';
import {
  useEscapeLayer,
  useFocusRestore,
} from '../../../shared/keyboard/useEscapeLayer.ts';
import {
  getAwardOperationalLocations,
  getMarketplaceLoadDetails,
  instantBookMarketplaceCycle,
  listMyMarketplaceAwards,
} from '../api/marketplaceApi.ts';
import { fetchPartnerCatalogBundle } from '../api/publicCatalogsApi.ts';
import { MarketplaceAttachmentsPanel } from '../components/MarketplaceAttachmentsPanel.tsx';
import { SubmitBidModal } from '../components/SubmitBidModal.tsx';
import type { PartnerCatalogBundle } from '../types/catalogs.types.ts';
import type {
  MarketplaceLoadSummaryDto,
  OperationalLocationRevealDto,
} from '../types/marketplace.types.ts';
import {
  formatMoneyAmount,
  formatNumeric,
  formatUtcTimestamp,
  type UiLang,
} from '../utils/marketplaceFormatting.ts';
import { clearBidDraft, readBidDraft } from '../utils/bidDraftStorage.ts';
import {
  buildSecurityDepositWalletUrl,
  resolveSecurityDepositBlockInfo,
  type MarketplaceSecurityDepositBlockInfo,
} from '../utils/securityDepositErrors.ts';

type DetailState = 'loading' | 'ready' | 'notFound' | 'forbidden' | 'failed';

function SummaryValue({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <p className="text-[12px] font-semibold text-ink-muted">{label}</p>
      <div className="mt-1 text-[14px] font-bold text-ink">{children}</div>
    </div>
  );
}

export function MarketplaceLoadDetailsPage() {
  const { i18n, t } = useTranslation(['marketplace', 'common']);
  const lang: UiLang = i18n.language === 'en' ? 'en' : 'ar';
  const { publishingCycleId = '' } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { actorUserId, partnerAccountId, accountType, actorRole } = usePartnerSession();
  const { toasts, pushToast, dismissToast, pauseToast, resumeToast } = useToastNotifications();
  const [load, setLoad] = useState<MarketplaceLoadSummaryDto | null>(null);
  const [catalogs, setCatalogs] = useState<PartnerCatalogBundle | null>(null);
  const [state, setState] = useState<DetailState>('loading');
  const [resolvedCycleId, setResolvedCycleId] = useState<string | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);
  const [biddingLoad, setBiddingLoad] = useState<MarketplaceLoadSummaryDto | null>(null);
  const [confirmInstantBook, setConfirmInstantBook] = useState(false);
  const [instantBookDisclosureAck, setInstantBookDisclosureAck] = useState(false);
  const [bookingBusy, setBookingBusy] = useState(false);
  const [depositBlock, setDepositBlock] =
    useState<MarketplaceSecurityDepositBlockInfo | null>(null);
  const [loadClosedDraftNotice, setLoadClosedDraftNotice] = useState(false);
  const [revealedLocations, setRevealedLocations] =
    useState<OperationalLocationRevealDto | null>(null);
  const [livePhotoCount, setLivePhotoCount] = useState<number | null>(null);
  const instantBookKeyRef = useRef<string | null>(null);
  const draftCheckedRef = useRef<string | null>(null);

  useFocusRestore(confirmInstantBook);
  useEscapeLayer({
    active: confirmInstantBook,
    canDismiss: !bookingBusy,
    onDismiss: () => setConfirmInstantBook(false),
  });

  const actor = useMemo<PartnerActorHeadersContext>(
    () => ({ actorUserId, partnerAccountId, accountType, actorRole }),
    [actorRole, accountType, actorUserId, partnerAccountId],
  );

  const returnToSearch = `/marketplace/loads${location.search}`;
  const visibleState: DetailState =
    resolvedCycleId === publishingCycleId ? state : 'loading';

  useEffect(() => {
    const controller = new AbortController();
    fetchPartnerCatalogBundle(actor, controller.signal)
      .then(setCatalogs)
      .catch((error: unknown) => {
        if ((error as Error).name !== 'AbortError') setCatalogs(null);
      });
    return () => controller.abort();
  }, [actor]);

  useEffect(() => {
    const controller = new AbortController();
    getMarketplaceLoadDetails(publishingCycleId, actor, controller.signal)
      .then((result) => {
        if (controller.signal.aborted) return;
        setLoad(result);
        setState('ready');
        setResolvedCycleId(publishingCycleId);
        // Check if returning from security deposit replenishment with a saved bid draft.
        if (draftCheckedRef.current !== publishingCycleId) {
          draftCheckedRef.current = publishingCycleId;
          const savedDraft = readBidDraft(actor.partnerAccountId, publishingCycleId);
          if (savedDraft) {
            const isOpen =
              result.pricingMode === 'OpenBidding' &&
              !['Pending', 'Accepted', 'DisqualifiedByAdmin'].includes(
                result.ownBidStatus ?? '',
              );
            if (isOpen) {
              // Restore draft into modal for review — NEVER auto-submit.
              setBiddingLoad(result);
            } else {
              clearBidDraft(actor.partnerAccountId, publishingCycleId);
              setLoadClosedDraftNotice(true);
            }
          }
        }
      })
      .catch((error: unknown) => {
        if ((error as Error).name === 'AbortError') return;
        setLoad(null);
        setState(
          error instanceof PartnerApiError && error.kind === 'notFound'
            ? 'notFound'
            : error instanceof PartnerApiError && error.kind === 'forbidden'
              ? 'forbidden'
              : 'failed',
        );
        setResolvedCycleId(publishingCycleId);
      });
    return () => controller.abort();
  }, [actor, publishingCycleId, refreshTick]);

  // Auto-check whether the authenticated partner holds an ActiveEscrowFunded award for exact reveal.
  useEffect(() => {
    const targetLoadId = load?.loadId;
    if (!targetLoadId) return;
    const controller = new AbortController();
    listMyMarketplaceAwards('ActiveEscrowFunded', actor, controller.signal)
      .then((awards) => {
        const match = awards.find((a) => a.loadId === targetLoadId);
        if (!match || controller.signal.aborted) {
          setRevealedLocations(null);
          return null;
        }
        return getAwardOperationalLocations(match.awardId, actor, controller.signal);
      })
      .then((reveal) => {
        if (!controller.signal.aborted && reveal) setRevealedLocations(reveal);
      })
      .catch(() => {
        if (!controller.signal.aborted) setRevealedLocations(null);
      });
    return () => controller.abort();
  }, [actor, load?.loadId]);

  const triggerReload = useCallback(() => {
    setState('loading');
    setRefreshTick((value) => value + 1);
  }, []);

  const canSubmitBid = Boolean(
    load &&
      load.pricingMode === 'OpenBidding' &&
      !['Pending', 'Accepted', 'DisqualifiedByAdmin'].includes(load.ownBidStatus ?? ''),
  );
  const canInstantBook = Boolean(
    load &&
      load.pricingMode === 'FixedPriceInstantBook' &&
      !load.instantBookBlockedForReview &&
      typeof load.freightPriceAmount === 'number' &&
      load.freightPriceAmount > 0,
  );
  const providerCommissionRate =
    typeof catalogs?.providerCommissionRate === 'number' &&
    Number.isFinite(catalogs.providerCommissionRate)
      ? catalogs.providerCommissionRate
      : null;
  const instantBookGross = load?.freightPriceAmount ?? 0;
  const instantBookCommission =
    providerCommissionRate !== null
      ? Math.round(instantBookGross * providerCommissionRate * 100) / 100
      : null;
  const instantBookNet =
    instantBookCommission !== null
      ? Math.max(0, Math.round((instantBookGross - instantBookCommission) * 100) / 100)
      : null;
  const commissionRatePct =
    providerCommissionRate !== null
      ? `${Number((providerCommissionRate * 100).toFixed(2))}%`
      : null;

  const handleInstantBookConfirm = async () => {
    if (!load || bookingBusy) return;
    if (load.requiresDisclosureAcknowledgement && !instantBookDisclosureAck) {
      pushToast('error', t('marketplace:disclosure.requiredError'));
      return;
    }
    setBookingBusy(true);
    setDepositBlock(null);
    try {
      if (!instantBookKeyRef.current) {
        instantBookKeyRef.current =
          typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
            ? crypto.randomUUID()
            : `instant-book-${load.publishingCycleId}-${Date.now()}`;
      }
      await instantBookMarketplaceCycle(
        load.publishingCycleId,
        {
          expectedCycleVersion: load.cycleVersion ?? 1,
          vehicleId: null,
          idempotencyKey: instantBookKeyRef.current,
          disclosureAcknowledged: Boolean(load.requiresDisclosureAcknowledgement && instantBookDisclosureAck),
          disclosureSnapshotHash: load.requiresDisclosureAcknowledgement ? (load.disclosureSnapshotHash ?? null) : null,
        },
        actor,
      );
      instantBookKeyRef.current = null;
      setConfirmInstantBook(false);
      pushToast('success', t('marketplace:awards.instantBookSuccess'));
      navigate('/marketplace/my-bids');
    } catch (error: unknown) {
      setConfirmInstantBook(false);
      if (error instanceof PartnerApiError) {
        const block = resolveSecurityDepositBlockInfo(error.code);
        if (block) {
          instantBookKeyRef.current = null;
          setDepositBlock(block);
          pushToast('error', t(block.i18nKey));
        } else {
          if (
            error.code === 'Marketplace.Disclosure.SnapshotMismatch'
            || error.code === 'Marketplace.Disclosure.SnapshotHashRequired'
          ) {
            instantBookKeyRef.current = null;
            setInstantBookDisclosureAck(false);
            triggerReload();
          } else if (
            error.httpStatus === 400
            || error.httpStatus === 403
            || error.httpStatus === 404
            || error.httpStatus === 409
            || error.httpStatus === 422
          ) {
            instantBookKeyRef.current = null;
          }
          pushToast('error', error.message || t(`common:errors.${error.kind}`));
        }
      } else {
        pushToast('error', t('common:errors.apiUnavailable'));
      }
    } finally {
      setBookingBusy(false);
    }
  };
  const pricingLabel = load
    ? t(`marketplace:search.pricingModes.${load.pricingMode}`, {
        defaultValue: t('marketplace:details.title'),
      })
    : '';
  const audienceLabel = load
    ? t(`marketplace:search.audiences.${load.audience}`, {
        defaultValue: t('marketplace:details.title'),
      })
    : '';

  return (
    <PartnerShell
      breadcrumb={[
        t('common:nav.items.marketplaceLoads'),
        load?.publicLoadNumber ?? t('marketplace:details.title'),
      ]}
    >
      <div className="space-y-5">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to={returnToSearch}
              className="partner-btn-press inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-[12px] border border-line bg-surface px-4 text-[13.5px] font-bold text-ink hover:border-primary hover:text-primary-text"
            >
              <AppIcon name="chevronRight" size="sm" flipInRtl />
              <span>{t('marketplace:details.backToResults')}</span>
            </Link>
            {canSubmitBid && load && (
              <button
                type="button"
                onClick={() => setBiddingLoad(load)}
                className="partner-btn-press inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-[12px] bg-primary px-4 text-[13.5px] font-bold text-on-accent hover:bg-primary-hover"
              >
                <AppIcon name="coins" size="sm" />
                <span>{t('marketplace:details.submitBid')}</span>
              </button>
            )}
            {canInstantBook && load && (
              <button
                type="button"
                onClick={() => setConfirmInstantBook(true)}
                disabled={bookingBusy || Boolean(depositBlock?.canFundDeposit)}
                className="partner-btn-press inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-[12px] bg-primary px-4 text-[13.5px] font-bold text-on-accent hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
              >
                <AppIcon name="check" size="sm" />
                <span>{t('marketplace:awards.instantBookBtn')}</span>
              </button>
            )}
          </div>
        </header>

        {visibleState === 'loading' ? (
          <div className="space-y-4" aria-live="polite">
            <div className="h-28 animate-pulse rounded-[16px] border border-line-subtle bg-surface" />
            <div className="grid gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(280px,1fr)]">
              <div className="h-72 animate-pulse rounded-[16px] border border-line-subtle bg-surface" />
              <div className="h-72 animate-pulse rounded-[16px] border border-line-subtle bg-surface" />
            </div>
          </div>
        ) : visibleState === 'notFound' ? (
          <EmptyState
            icon="packageBox"
            title={t('marketplace:details.notFoundTitle')}
            description={t('marketplace:details.notFoundDescription')}
            actionLabel={t('marketplace:details.backToResults')}
            onAction={() => navigate(returnToSearch)}
          />
        ) : visibleState === 'forbidden' ? (
          <EmptyState
            icon="shieldWarning"
            title={t('marketplace:details.forbiddenTitle')}
            description={t('marketplace:details.forbiddenDescription')}
            actionLabel={t('marketplace:details.backToResults')}
            onAction={() => navigate(returnToSearch)}
          />
        ) : visibleState === 'failed' || !load ? (
          <EmptyState
            icon="alertTriangle"
            title={t('marketplace:details.errorTitle')}
            description={t('marketplace:details.errorDescription')}
            actionLabel={t('marketplace:details.retry')}
            onAction={triggerReload}
            secondaryLabel={t('marketplace:details.backToResults')}
            onSecondaryAction={() => navigate(returnToSearch)}
          />
        ) : (
          <>
            <section className="partner-surface-card rounded-[16px] border border-line-subtle bg-surface p-4 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span dir="ltr" className="rounded-[8px] border border-line-subtle bg-surface-subtle px-2.5 py-1 font-mono text-[13px] font-bold text-ink">
                      {load.publicLoadNumber}
                    </span>
                    <StatusBadge label={pricingLabel} tone={load.pricingMode === 'OpenBidding' ? 'info' : 'success'} showDot />
                    {(load.hasPublishPreHold || load.pricingMode === 'FixedPriceInstantBook') && (
                      <StatusBadge
                        label={t('marketplace:search.mapFirst.preHoldBadge')}
                        tone="success"
                      />
                    )}
                    <StatusBadge label={audienceLabel} tone="neutral" />
                    {load.ownBidStatus && (
                      <StatusBadge
                        label={`${t('marketplace:search.card.ownBidStatus')}: ${t(`marketplace:myBids.statuses.${load.ownBidStatus}`, { defaultValue: load.ownBidStatus })}`}
                        tone={load.ownBidStatus === 'Pending' ? 'info' : 'neutral'}
                      />
                    )}
                  </div>
                  <h1 className="text-[20px] font-extrabold tracking-tight text-ink sm:text-[24px]">
                    {t('marketplace:details.title')}
                  </h1>
                  <p className="text-[14px] font-semibold text-ink-secondary">
                    {(lang === 'en' ? load.originDisplayEn : load.originDisplayAr) || t('marketplace:search.card.exactPinLabel')}
                    <span className="px-2 text-primary-text">→</span>
                    {(lang === 'en' ? load.destinationDisplayEn : load.destinationDisplayAr) || t('marketplace:search.card.exactPinLabel')}
                  </p>
                </div>
              </div>
            </section>

            <div className="flex items-start gap-2.5 rounded-[12px] border border-info-border bg-info-soft p-3.5 text-[13px] font-semibold text-info-strong">
              <AppIcon name="lock" size="sm" className="mt-0.5 shrink-0" />
              <span>{t('marketplace:details.privacyNotice')}</span>
            </div>

            {loadClosedDraftNotice && (
              <div
                role="status"
                className="flex items-start gap-2.5 rounded-[12px] border border-warning-border bg-warning-soft p-3.5 text-[13px] font-semibold text-warning-strong"
              >
                <AppIcon name="info" size="sm" className="mt-0.5 shrink-0" />
                <span>{t('marketplace:bidding.securityDepositErrors.loadClosedAfterReturn')}</span>
              </div>
            )}

            {depositBlock && (
              <div
                role="alert"
                className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-danger-border bg-danger-subtle p-3.5 text-[13px] text-danger-strong"
              >
                <div className="flex items-start gap-2.5">
                  <AppIcon name="shield-alert" size="sm" className="mt-0.5 shrink-0" />
                  <div className="space-y-0.5">
                    <p className="font-bold">{t(depositBlock.i18nKey)}</p>
                    {depositBlock.canFundDeposit && (
                      <p className="text-[12px] font-medium text-ink-secondary">
                        {t('marketplace:bidding.securityDepositErrors.contextPreservedHint')}
                      </p>
                    )}
                  </div>
                </div>
                {depositBlock.canFundDeposit ? (
                  <Link
                    to={buildSecurityDepositWalletUrl(
                      load.loadCurrency,
                      `${location.pathname}${location.search}`,
                    )}
                    className="partner-btn-press inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-[10px] bg-primary px-3.5 text-[12.5px] font-bold text-on-accent hover:bg-primary-hover"
                  >
                    <AppIcon name="shield-check" size="xs" />
                    <span>{t('marketplace:bidding.securityDepositErrors.goToDeposit')}</span>
                  </Link>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setDepositBlock(null);
                      triggerReload();
                    }}
                    className="partner-btn-press inline-flex min-h-[38px] shrink-0 cursor-pointer items-center gap-1.5 rounded-[10px] border border-line bg-surface px-3.5 text-[12.5px] font-bold text-ink hover:border-primary/50"
                  >
                    <AppIcon name="refresh" size="xs" />
                    <span>{t('marketplace:details.retry')}</span>
                  </button>
                )}
              </div>
            )}

            {load.isRestrictedOrHazardous && (
              <div className="flex items-start gap-2.5 rounded-[12px] border border-danger-border bg-danger-subtle p-3.5 text-[13px] font-semibold text-danger-strong">
                <AppIcon name="alertTriangle" size="sm" className="mt-0.5 shrink-0" />
                <span>{t('marketplace:disclosure.bannerNotice')}</span>
              </div>
            )}

            {load.pricingMode === 'FixedPriceInstantBook' && load.instantBookBlockedForReview && (
              <div className="flex items-start gap-2.5 rounded-[12px] border border-warning-border bg-warning-soft p-3.5 text-[13px] font-semibold text-warning-strong">
                <AppIcon name="shieldWarning" size="sm" className="mt-0.5 shrink-0" />
                <span>{t('marketplace:search.card.instantBookReviewRequired')}</span>
              </div>
            )}

            {load.pricingMode === 'FixedPriceInstantBook' && canInstantBook && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-primary/30 bg-primary-soft/50 p-3.5 text-[13px] font-semibold text-ink">
                <div className="flex items-center gap-2.5">
                  <AppIcon name="check" size="sm" className="shrink-0 text-primary-text" />
                  <span>
                    {t('marketplace:awards.instantBookConfirmDesc', {
                      loadNumber: load.publicLoadNumber,
                      amount: formatMoneyAmount(load.freightPriceAmount ?? 0, load.loadCurrency, lang),
                    })}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setConfirmInstantBook(true)}
                  disabled={bookingBusy || Boolean(depositBlock?.canFundDeposit)}
                  className="partner-btn-press inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-[10px] bg-primary px-3.5 text-[12.5px] font-bold text-on-accent hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <span>{t('marketplace:awards.instantBookBtn')}</span>
                </button>
              </div>
            )}

            <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(280px,1fr)]">
              <div className="space-y-4">
                <section className="partner-surface-card space-y-3 rounded-[16px] border border-line-subtle bg-surface p-4 sm:p-5">
                  <h2 className="text-[15px] font-bold text-ink">{t('marketplace:details.routeHeading')}</h2>
                  <ol className="space-y-3">
                    {load.routeStops.map((stop, index) => {
                      const stopType = stop.locationType ?? (index === 0 ? 'Origin' : 'Destination');
                      const displayStopType =
                        stopType === 'Pickup' && (index === 0 || stop.sequenceOrder === 1)
                          ? 'Origin'
                          : stopType;
                      const isOriginStop = index === 0;
                      const isDestStop = index === load.routeStops.length - 1;
                      const gateName = isOriginStop
                        ? (lang === 'en' ? load.originAccessPointNameEn : load.originAccessPointNameAr)
                        : isDestStop
                          ? (lang === 'en' ? load.destinationAccessPointNameEn : load.destinationAccessPointNameAr)
                          : null;
                      const exactPinOnly = isOriginStop
                        ? Boolean(load.originIsExactPinOnly)
                        : isDestStop
                          ? Boolean(load.destinationIsExactPinOnly)
                          : false;
                      return (
                        <li key={`${stop.sequenceOrder}-${stopType}`} className="flex items-start gap-3 rounded-[12px] border border-line-subtle bg-surface-subtle p-3.5">
                          <span className="inline-flex h-8 min-w-8 items-center justify-center rounded-full bg-primary-soft px-2 text-[12px] font-bold text-primary-text tabular-nums">
                            {stop.sequenceOrder}
                          </span>
                          <div className="min-w-0 space-y-1">
                            <p className="text-[12px] font-bold text-ink-muted">
                              {t(`marketplace:details.stopTypes.${displayStopType}`, { defaultValue: displayStopType })}
                            </p>
                            <p className="mt-0.5 text-[15px] font-bold text-ink">
                              {(lang === 'en' ? stop.displayEn : stop.displayAr) || t('marketplace:search.card.exactPinLabel')}
                            </p>
                            {(gateName || exactPinOnly) && (
                              <div className="flex flex-wrap items-center gap-2 text-[12px] font-semibold text-ink-secondary">
                                {gateName && (
                                  <span className="inline-flex items-center gap-1 rounded-full border border-line bg-surface px-2.5 py-0.5">
                                    <AppIcon name="mapPin" size="xs" className="text-primary-text" />
                                    {gateName}
                                  </span>
                                )}
                                {exactPinOnly && (
                                  <span className="inline-flex items-center gap-1 rounded-full bg-primary-soft px-2.5 py-0.5 text-[11px] font-bold text-primary-text">
                                    {t('marketplace:search.card.exactPinBadge')}
                                  </span>
                                )}
                              </div>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                </section>

                <section className="partner-surface-card space-y-4 rounded-[16px] border border-line-subtle bg-surface p-4 sm:p-5">
                  <h2 className="text-[15px] font-bold text-ink">{t('marketplace:details.itemsHeading')}</h2>
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    <SummaryValue label={t('marketplace:details.cargoCategory')}>
                      {load.cargoCategory?.[lang] || '—'}
                    </SummaryValue>
                    <SummaryValue label={t('marketplace:search.filters.truckType')}>
                      {load.truckType?.[lang] || '—'}
                    </SummaryValue>
                    {load.bodyType?.[lang] && (
                      <SummaryValue label={t('marketplace:details.bodyType')}>
                        {load.bodyType[lang]}
                      </SummaryValue>
                    )}
                    {load.trailerType?.[lang] && (
                      <SummaryValue label={t('marketplace:details.trailerType')}>
                        {load.trailerType[lang]}
                      </SummaryValue>
                    )}
                    {(typeof load.requiredTempMinC === 'number' || load.tempControlMode) && (
                      <SummaryValue label={t('marketplace:details.temperatureControl')}>
                        <span className="inline-flex flex-wrap items-center gap-1.5">
                          {typeof load.requiredTempMinC === 'number' && (
                            <span dir="ltr" className="tabular-nums">
                              {typeof load.requiredTempMaxC === 'number'
                                ? t('marketplace:search.card.tempRangeBadge', { min: load.requiredTempMinC, max: load.requiredTempMaxC })
                                : t('marketplace:search.card.tempMinBadge', { min: load.requiredTempMinC })}
                            </span>
                          )}
                          {load.tempControlMode && (
                            <span className="text-[12px] font-semibold text-ink-secondary">
                              {t(`marketplace:details.tempModes.${load.tempControlMode}`, { defaultValue: load.tempControlMode })}
                            </span>
                          )}
                        </span>
                      </SummaryValue>
                    )}
                    {load.requiresSpecialPermit && (
                      <SummaryValue label={t('marketplace:details.specialPermit')}>
                        <StatusBadge label={t('marketplace:details.specialPermitRequired')} tone="warning" showDot />
                      </SummaryValue>
                    )}
                  </div>
                  {(load.cargoItemTypes?.length ?? 0) > 0 && (
                    <div className="space-y-2 border-t border-line-subtle pt-3">
                      <p className="text-[12.5px] font-bold text-ink-secondary">
                        {t('marketplace:details.cargoItemTypesHeading')}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {load.cargoItemTypes!.map((it) => (
                          <span
                            key={it.cargoItemTypeId}
                            className="inline-flex items-center gap-1.5 rounded-full border border-primary-border/60 bg-primary-soft px-3 py-1 text-[12.5px] font-semibold text-primary-text"
                          >
                            <span>{lang === 'en' ? it.displayEn : it.displayAr}</span>
                            {it.hsCodePrefix && (
                              <span dir="ltr" className="rounded bg-surface px-1.5 py-0.5 font-mono text-[10.5px] font-bold text-ink-secondary">
                                HS {it.hsCodePrefix}
                              </span>
                            )}
                            {it.requiresSpecialHandlingNotice && (
                              <AppIcon name="alertTriangle" size="xs" className="text-warning" />
                            )}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                  {(load.itemSummaries?.length ?? 0) > 0 && (
                    <div className="space-y-2 border-t border-line-subtle pt-3">
                      <p className="text-[12.5px] font-bold text-ink-secondary">
                        {t('marketplace:details.itemSummariesHeading')}
                      </p>
                      <ul className="space-y-2">
                        {load.itemSummaries!.map((item) => (
                          <li
                            key={item.itemOrder}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-line-subtle bg-surface-subtle px-3 py-2 text-[12.5px]"
                          >
                            <div className="flex flex-wrap items-center gap-2 font-semibold text-ink">
                              <span className="rounded bg-surface px-1.5 py-0.5 text-[11px] font-bold text-ink-muted tabular-nums">
                                #{item.itemOrder}
                              </span>
                              <span>
                                {(lang === 'en' ? item.cargoItemTypeNameEn : item.cargoItemTypeNameAr) ||
                                  t('marketplace:details.itemCatalogFallback')}
                              </span>
                              {item.hsCodePrefix && (
                                <span dir="ltr" className="rounded bg-surface px-1.5 py-0.5 font-mono text-[10.5px] font-bold text-ink-secondary">
                                  HS {item.hsCodePrefix}
                                </span>
                              )}
                              {item.isRestrictedOrHazardous && (
                                <StatusBadge label={t('marketplace:search.card.restrictedHazmatBadge')} tone="danger" />
                              )}
                            </div>
                            <div className="flex flex-wrap items-center gap-3 text-[12px] font-semibold text-ink-secondary tabular-nums">
                              {typeof item.quantity === 'number' && (
                                <span>
                                  {t('marketplace:details.itemQuantity')}: {formatNumeric(item.quantity, lang, 0)}
                                  {item.packagingUnitCode
                                    ? ` (${t(`marketplace:details.packagingUnits.${item.packagingUnitCode.toUpperCase()}`, {
                                        defaultValue: item.packagingUnitCode,
                                      })})`
                                    : ''}
                                </span>
                              )}
                              {typeof item.totalItemWeightKg === 'number' && (
                                <span dir="ltr">
                                  {formatNumeric(item.totalItemWeightKg, lang, 0)} {t('marketplace:search.card.weightUnit')}
                                </span>
                              )}
                              <span>
                                {t(item.isStackable ? 'marketplace:details.stackableYes' : 'marketplace:details.stackableNo')}
                              </span>
                            </div>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {(load.handlingRequirements?.length ?? 0) > 0 && (
                    <div className="space-y-2 border-t border-line-subtle pt-3">
                      <p className="text-[12.5px] font-bold text-ink-secondary">
                        {t('marketplace:details.handlingRequirementsHeading')}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {load.handlingRequirements!.map((req) => (
                          <span
                            key={req.requirementId}
                            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[12.5px] font-semibold ${
                              req.isMandatory
                                ? 'border-copper-border bg-copper-soft text-copper'
                                : 'border-line-subtle bg-surface-subtle text-ink-secondary'
                            }`}
                          >
                            {req.isMandatory && <AppIcon name="lock" size="xs" />}
                            <span>{lang === 'en' ? req.displayEn : req.displayAr}</span>
                            {req.isMandatory && (
                              <span className="rounded-full bg-surface px-1.5 py-0.5 text-[10.5px] font-bold text-copper">
                                {t('marketplace:details.mandatoryBadge')}
                              </span>
                            )}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </section>
              </div>

              <section className="partner-surface-card space-y-4 rounded-[16px] border border-line-subtle bg-surface p-4 sm:p-5">
                <h2 className="text-[15px] font-bold text-ink">{t('marketplace:details.summaryHeading')}</h2>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
                  <SummaryValue label={t(typeof load.freightPriceAmount === 'number' ? (load.pricingMode === 'OpenBidding' ? 'marketplace:search.card.indicativeBudget' : 'marketplace:search.card.fixedPrice') : 'marketplace:search.filters.pricingMode')}>
                    {typeof load.freightPriceAmount === 'number'
                      ? formatMoneyAmount(load.freightPriceAmount, load.loadCurrency, lang)
                      : t(load.pricingMode === 'OpenBidding' ? 'marketplace:search.card.openBiddingPrice' : 'marketplace:search.card.priceUnavailable')}
                  </SummaryValue>
                  <SummaryValue label={t('marketplace:details.itemWeight')}>
                    <span dir="ltr" className="tabular-nums">{formatNumeric(load.estimatedTotalWeightKg, lang, 0)} {t('marketplace:search.card.weightUnit')}</span>
                  </SummaryValue>
                  {typeof load.estimatedDistanceKm === 'number' && load.estimatedDistanceKm > 0 && (
                    <SummaryValue label={t('marketplace:details.estimatedDistance')}>
                      <span dir="ltr" className="tabular-nums">{formatNumeric(load.estimatedDistanceKm, lang, 0)} {t('marketplace:search.card.distanceUnit')}</span>
                    </SummaryValue>
                  )}
                  {((livePhotoCount ?? load.cargoPhotoCount) ?? 0) > 0 && (
                    <SummaryValue label={t('marketplace:details.photosLabel')}>
                      <span className="tabular-nums">
                        {t('marketplace:details.photosCount', {
                          count: livePhotoCount ?? load.cargoPhotoCount ?? 0,
                        })}
                      </span>
                    </SummaryValue>
                  )}
                  <SummaryValue label={t('marketplace:details.itemVolume')}>
                    <span dir="ltr" className="tabular-nums">
                      {typeof load.estimatedTotalVolumeCbm === 'number'
                        ? `${formatNumeric(load.estimatedTotalVolumeCbm, lang, 2)} ${t('marketplace:details.volumeUnit')}`
                        : '—'}
                    </span>
                  </SummaryValue>
                  <SummaryValue label={t('marketplace:search.card.pickupWindow')}>
                    <span dir="ltr" className="text-[13px] tabular-nums">
                      {formatUtcTimestamp(load.pickupWindowStartUtc, lang)} — {formatUtcTimestamp(load.pickupWindowEndUtc, lang)}
                    </span>
                  </SummaryValue>
                  <SummaryValue label={t('marketplace:search.card.publishedAt')}>
                    <span dir="ltr" className="text-[13px] tabular-nums">{formatUtcTimestamp(load.publishedAtUtc, lang)}</span>
                  </SummaryValue>
                  {load.biddingDeadlineUtc && (
                    <SummaryValue label={t('marketplace:search.card.biddingDeadline')}>
                      <span dir="ltr" className="text-[13px] tabular-nums">{formatUtcTimestamp(load.biddingDeadlineUtc, lang)}</span>
                    </SummaryValue>
                  )}
                </div>
              </section>
            </div>

            {/* Real Cargo Photos (Clean) + Supporting Documents (Unlocked post-ActiveEscrowFunded) */}
            <MarketplaceAttachmentsPanel
              loadId={load.loadId}
              actor={actor}
              hasFundedAward={Boolean(revealedLocations)}
              onPhotoCountLoaded={setLivePhotoCount}
            />

            {/* Exact Operational Location Reveal (exclusively after ActiveEscrowFunded) */}
            {revealedLocations && revealedLocations.stops.length > 0 && (
              <section className="partner-surface-card space-y-3 rounded-[16px] border border-success-border bg-success-soft/30 p-4 sm:p-5">
                <div className="flex items-center gap-2 text-success-strong">
                  <AppIcon name="pinUnlocked" size="sm" />
                  <h2 className="text-[15px] font-bold">
                    {t('marketplace:details.reveal.title')}
                  </h2>
                </div>
                <div className="grid gap-3 md:grid-cols-2">
                  {revealedLocations.stops.map((stop) => {
                    const hasCoords =
                      typeof stop.latitude === 'number' && typeof stop.longitude === 'number';
                    return (
                      <div
                        key={`${stop.sequenceOrder}-${stop.locationType}`}
                        className="space-y-1.5 rounded-[12px] border border-line-subtle bg-surface p-3.5 text-[13px]"
                      >
                        <p className="font-bold text-ink">
                          #{stop.sequenceOrder} ·{' '}
                          {t(
                            `marketplace:details.stopTypes.${
                              stop.locationType === 'Pickup' && stop.sequenceOrder === 1
                                ? 'Origin'
                                : stop.locationType
                            }`,
                            {
                              defaultValue: stop.locationType,
                            },
                          )}
                        </p>
                        {stop.facilityName && (
                          <p className="font-semibold text-ink-secondary">{stop.facilityName}</p>
                        )}
                        {stop.addressLine && <p className="text-ink-muted">{stop.addressLine}</p>}
                        {stop.locationLandmarkNotes && (
                          <p className="text-ink-muted">{stop.locationLandmarkNotes}</p>
                        )}
                        {(stop.contactName || stop.contactPhone) && (
                          <p className="text-[12.5px] font-semibold text-ink">
                            {stop.contactName}{' '}
                            {stop.contactPhone && (
                              <span dir="ltr" className="ms-1 font-mono text-primary-text">
                                {stop.contactPhone}
                              </span>
                            )}
                          </p>
                        )}
                        {hasCoords && (
                          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line-subtle pt-2">
                            <span dir="ltr" className="font-mono text-[11.5px] text-ink-muted tabular-nums">
                              {stop.latitude!.toFixed(6)}, {stop.longitude!.toFixed(6)}
                            </span>
                            <a
                              href={`https://www.google.com/maps/search/?api=1&query=${stop.latitude},${stop.longitude}`}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 rounded-[8px] bg-primary px-2.5 py-1 text-[11.5px] font-bold text-on-accent"
                            >
                              <AppIcon name="mapPin" size="xs" />
                              {t('marketplace:details.reveal.openNavigation')}
                            </a>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            )}
          </>
        )}
      </div>

      <SubmitBidModal
        key={biddingLoad?.publishingCycleId ?? 'closed'}
        load={biddingLoad}
        lang={lang}
        catalogs={catalogs}
        actor={actor}
        onClose={() => setBiddingLoad(null)}
        onRefreshTerms={() => {
          triggerReload();
        }}
        onSubmitted={() => {
          setBiddingLoad(null);
          pushToast('success', t('marketplace:bidding.submitSuccess'));
          triggerReload();
        }}
      />
      {confirmInstantBook && load && (
        <div
          className="partner-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-scrim p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          onClick={() => {
            if (!bookingBusy) setConfirmInstantBook(false);
          }}
        >
          <div
            className="partner-modal-panel max-h-[calc(100vh-2rem)] w-full max-w-md overflow-y-auto rounded-[20px] border border-line bg-surface p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-[17px] font-bold text-ink">
              {t('marketplace:awards.instantBookConfirmTitle')}
            </h3>
            <p className="mt-2 text-[13.5px] leading-relaxed text-ink-secondary">
              {t('marketplace:awards.instantBookConfirmDesc', {
                loadNumber: load.publicLoadNumber,
                amount: formatMoneyAmount(load.freightPriceAmount ?? 0, load.loadCurrency, lang),
              })}
            </p>
            <div className="mt-3.5 space-y-2 rounded-[12px] border border-line-subtle bg-surface-subtle p-3 text-[12.5px]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-ink-muted">{t('marketplace:search.card.fixedPrice')}</span>
                <span dir="ltr" className="font-mono font-bold text-ink tabular-nums">
                  {formatMoneyAmount(instantBookGross, load.loadCurrency, lang)}
                </span>
              </div>
              {providerCommissionRate !== null && instantBookCommission !== null && instantBookNet !== null && commissionRatePct !== null ? (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-ink-muted">
                      {t('marketplace:bidding.commissionPreviewLabel', { rate: commissionRatePct })}
                    </span>
                    <span dir="ltr" className="font-mono font-bold text-ink-secondary tabular-nums">
                      − {formatMoneyAmount(instantBookCommission, load.loadCurrency, lang)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 border-t border-line-subtle pt-2">
                    <span className="font-bold text-success-strong">
                      {t('marketplace:bidding.netPayoutPreviewLabel')}
                    </span>
                    <span dir="ltr" className="font-mono font-extrabold text-success-strong tabular-nums">
                      {formatMoneyAmount(instantBookNet, load.loadCurrency, lang)}
                    </span>
                  </div>
                </>
              ) : (
                <div
                  role="alert"
                  className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-warning-border bg-warning-soft px-3 py-2 text-[12px] font-semibold text-warning-strong"
                >
                  <span>{t('marketplace:bidding.commissionUnavailable')}</span>
                  <button
                    type="button"
                    onClick={() => triggerReload()}
                    className="cursor-pointer rounded-[8px] border border-warning-border bg-surface px-2.5 py-1 text-[11.5px] font-bold text-warning-strong hover:bg-surface-subtle"
                  >
                    {t('marketplace:bidding.commissionRetry')}
                  </button>
                </div>
              )}
            </div>
            {load.requiresDisclosureAcknowledgement && (
              <label className="mt-3.5 flex cursor-pointer items-start gap-2.5 rounded-[12px] border border-danger-border bg-danger-subtle p-3 text-[12.5px] font-semibold text-danger-strong">
                <input
                  type="checkbox"
                  checked={instantBookDisclosureAck}
                  disabled={bookingBusy}
                  onChange={(e) => setInstantBookDisclosureAck(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-primary"
                />
                <span>{t('marketplace:disclosure.checkboxLabel')}</span>
              </label>
            )}
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmInstantBook(false)}
                disabled={bookingBusy}
                className="partner-btn-press min-h-[42px] cursor-pointer rounded-[12px] border border-line bg-surface px-4 text-[13.5px] font-bold text-ink disabled:opacity-50"
              >
                {t('common:actions.cancel')}
              </button>
              <button
                type="button"
                onClick={() => void handleInstantBookConfirm()}
                disabled={
                  bookingBusy ||
                  providerCommissionRate === null ||
                  (Boolean(load.requiresDisclosureAcknowledgement) && !instantBookDisclosureAck)
                }
                className="partner-btn-press min-h-[42px] cursor-pointer rounded-[12px] bg-primary px-4 text-[13.5px] font-bold text-on-accent hover:bg-primary-hover disabled:opacity-50"
              >
                {t('marketplace:awards.instantBookConfirmAction')}
              </button>
            </div>
          </div>
        </div>
      )}

      <ToastBanner
        toasts={toasts}
        dismissAriaLabel={t('common:actions.close')}
        onDismiss={dismissToast}
        onPause={pauseToast}
        onResume={resumeToast}
      />
    </PartnerShell>
  );
}
