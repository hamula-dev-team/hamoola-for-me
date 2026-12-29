import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { ConfirmDialog } from '../../../shared/components/ui/ConfirmDialog.tsx';
import { SlideOverDrawer } from '../../../shared/components/ui/SlideOverDrawer.tsx';
import { StatusBadge } from '../../../shared/components/ui/StatusBadge.tsx';
import { validateAdminReason } from '../schemas/loadsMarketplaceValidation.ts';
import {
  formatMoney,
  type HoldCategory,
  type LoadOperationRecordDto,
  type MarketplaceFieldError,
} from '../types/loadsMarketplace.types.ts';

export interface LoadInspectDrawerProps {
  load: LoadOperationRecordDto | null;
  role: 'SuperAdmin' | 'Admin' | 'FinanceAdmin';
  decimalsMap: Record<string, number>;
  busy: boolean;
  serverError: string | null;
  onPlaceHold: (
    load: LoadOperationRecordDto,
    holdCategory: Extract<HoldCategory, 'Operational' | 'Financial'>,
    reasonNotes: string,
  ) => void;
  onLiftHold: (
    load: LoadOperationRecordDto,
    holdId: string,
    concurrencyVersion: number,
    liftNotes: string,
  ) => void;
  onCloseCycle: (
    load: LoadOperationRecordDto,
    publishingCycleId: string,
    concurrencyVersion: number,
    notes: string,
  ) => void;
  onDisqualifyBid: (
    load: LoadOperationRecordDto,
    bidId: string,
    bidVersion: number,
    reason: string,
  ) => void;
  onQuarantineAttachment: (
    load: LoadOperationRecordDto,
    attachmentId: string,
    reason: string,
  ) => void;
  onClose: () => void;
}

type DrawerSubtab = 'summaryHolds' | 'cyclesBids' | 'attachmentsAudit';

type PendingConfirmAction =
  | {
      kind: 'placeHold';
      holdCategory: Extract<HoldCategory, 'Operational' | 'Financial'>;
    }
  | { kind: 'liftHold'; holdId: string; version: number }
  | { kind: 'closeCycle'; cycleId: string; version: number }
  | { kind: 'disqualifyBid'; bidId: string; version: number }
  | null;

export function LoadInspectDrawer({
  load,
  role,
  decimalsMap,
  busy,
  serverError,
  onPlaceHold,
  onLiftHold,
  onCloseCycle,
  onDisqualifyBid,
  onQuarantineAttachment,
  onClose,
}: LoadInspectDrawerProps) {
  const { t } = useTranslation(['loadsMarketplace', 'common']);

  const [subtab, setSubtab] = useState<DrawerSubtab>('summaryHolds');
  const [holdReason, setHoldReason] = useState('');
  const [cycleReason, setCycleReason] = useState('');
  const [selectedBidId, setSelectedBidId] = useState<string | null>(null);
  const [bidReason, setBidReason] = useState('');
  const [selectedAttachmentId, setSelectedAttachmentId] = useState<
    string | null
  >(null);
  const [attachmentReason, setAttachmentReason] = useState('');
  const [fieldError, setFieldError] = useState<MarketplaceFieldError | null>(
    null,
  );
  const [confirmAction, setConfirmAction] =
    useState<PendingConfirmAction>(null);

  const canManageOperational = role === 'SuperAdmin' || role === 'Admin';
  const canManageFinancial = role === 'SuperAdmin' || role === 'FinanceAdmin';
  const isFinanceOnly = role === 'FinanceAdmin';

  const activeHolds = (load?.holds ?? []).filter((h) => h.isActive);
  const cycles = load?.cycles ?? (load?.activeCycle ? [load.activeCycle] : []);
  const bids = load?.bids ?? [];
  const attachments = load?.attachments ?? [];
  const statusHistory = load?.statusHistory ?? [];

  const handleRequestPlaceHold = (
    category: Extract<HoldCategory, 'Operational' | 'Financial'>,
  ) => {
    const err = validateAdminReason('holdReason', holdReason, 5);
    if (err) {
      setFieldError(err);
      return;
    }
    setFieldError(null);
    setConfirmAction({ kind: 'placeHold', holdCategory: category });
  };

  const handleRequestLiftHold = (holdId: string, version: number) => {
    const err = validateAdminReason('holdReason', holdReason, 5);
    if (err) {
      setFieldError(err);
      return;
    }
    setFieldError(null);
    setConfirmAction({ kind: 'liftHold', holdId, version });
  };

  const handleRequestCloseCycle = (cycleId: string, version: number) => {
    const err = validateAdminReason('cycleReason', cycleReason, 5);
    if (err) {
      setFieldError(err);
      return;
    }
    setFieldError(null);
    setConfirmAction({ kind: 'closeCycle', cycleId, version });
  };

  const handleRequestDisqualifyBid = (bidId: string, version: number) => {
    const err = validateAdminReason('bidReason', bidReason, 10);
    if (err) {
      setFieldError(err);
      return;
    }
    setFieldError(null);
    setConfirmAction({ kind: 'disqualifyBid', bidId, version });
  };

  const handleQuarantine = (attachmentId: string) => {
    if (!load) return;
    const err = validateAdminReason('attachmentReason', attachmentReason, 5);
    if (err) {
      setFieldError(err);
      return;
    }
    setFieldError(null);
    onQuarantineAttachment(load, attachmentId, attachmentReason);
  };

  const executeConfirmed = () => {
    if (!load || !confirmAction) return;
    if (confirmAction.kind === 'placeHold') {
      onPlaceHold(load, confirmAction.holdCategory, holdReason);
    } else if (confirmAction.kind === 'liftHold') {
      onLiftHold(load, confirmAction.holdId, confirmAction.version, holdReason);
    } else if (confirmAction.kind === 'closeCycle') {
      onCloseCycle(
        load,
        confirmAction.cycleId,
        confirmAction.version,
        cycleReason,
      );
    } else if (confirmAction.kind === 'disqualifyBid') {
      onDisqualifyBid(
        load,
        confirmAction.bidId,
        confirmAction.version,
        bidReason,
      );
    }
    setConfirmAction(null);
  };

  const currency = load?.currencyCode ?? 'SAR';
  const weightTon = load
    ? Math.round((load.estimatedTotalWeightKg / 1000) * 10) / 10
    : 0;

  return (
    <>
      <SlideOverDrawer
        open={Boolean(load)}
        maxWidthClass="max-w-[520px]"
        title={load ? `\u2066${load.publicLoadNumber}\u2069` : ''}
        subtitle={
          load
            ? `${load.ownerDisplayName} • ${t(
                `loadsMarketplace:sources.${load.loadSource}`,
              )}`
            : ''
        }
        closeAriaLabel={t('loadsMarketplace:drawer.closeAria')}
        onClose={onClose}
        footer={
          load ? (
            <Link
              to={`/operations/loads-marketplace/${encodeURIComponent(load.loadId)}`}
              onClick={onClose}
              className="btn-primary flex h-10 w-full items-center justify-center gap-2 text-[13px]"
            >
              <AppIcon name="maximize" size="xs" />
              <span>{t('loadsMarketplace:actions.openFullFile')}</span>
            </Link>
          ) : undefined
        }
      >
        {load && (
          <div className="space-y-5">
            {serverError && (
              <div
                role="alert"
                className="rounded-[12px] border border-danger-border bg-danger-soft px-3.5 py-2.5 text-[13px] font-semibold text-danger-strong"
              >
                {serverError}
              </div>
            )}

            {/* Inner Subtabs */}
            <div className="flex flex-wrap gap-1 border-b border-line-subtle">
              {(
                ['summaryHolds', 'cyclesBids', 'attachmentsAudit'] as const
              ).map((key) => {
                const isActive = subtab === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      setFieldError(null);
                      setSubtab(key);
                    }}
                    className={`cursor-pointer border-b-2 px-3 py-2 text-[12.5px] font-bold transition ${
                      isActive
                        ? 'border-primary text-primary-text'
                        : 'border-transparent text-ink-muted hover:text-ink'
                    }`}
                  >
                    {t(`loadsMarketplace:drawer.subtabs.${key}`)}
                  </button>
                );
              })}
            </div>

            {subtab === 'summaryHolds' && (
              <div className="space-y-4">
                {/* Summary Card */}
                <div className="rounded-[14px] border border-line-subtle bg-surface-subtle p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[12px] font-semibold text-ink-muted">
                      {t('loadsMarketplace:drawer.routeAndCargo')}
                    </span>
                    <StatusBadge
                      label={t(
                        `loadsMarketplace:loadStatuses.${load.loadStatus}`,
                      )}
                      tone={
                        load.loadStatus === 'Suspended'
                          ? 'warning'
                          : load.loadStatus === 'Disputed'
                            ? 'danger'
                            : 'info'
                      }
                      showDot
                    />
                  </div>
                  <div className="text-[15px] font-bold text-ink">
                    {load.originLabel} ← {load.destinationLabel}
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[13px] text-ink-secondary">
                    <span>
                      {load.cargoCategoryName} •{' '}
                      <span className="tabular-nums">
                        {t('loadsMarketplace:units.weightTon', {
                          value: weightTon,
                        })}
                      </span>
                      {load.truckSpecificationLabel
                        ? ` • ${load.truckSpecificationLabel}`
                        : ''}
                    </span>
                    <span dir="ltr" className="font-bold text-ink tabular-nums">
                      {typeof load.freightPriceAmount === 'number' &&
                      load.freightPriceAmount > 0
                        ? formatMoney(
                            load.freightPriceAmount,
                            decimalsMap,
                            currency,
                          )
                        : t('loadsMarketplace:pricingModes.OpenBidding')}
                    </span>
                  </div>
                </div>

                {/* Compliance_CR Read-Only Notice (Teammate Ownership Boundary) */}
                <div
                  className={`flex items-start gap-2.5 rounded-[12px] border px-3.5 py-2.5 text-[12.5px] font-medium ${
                    load.hasActiveComplianceHold || load.isCrValid === false
                      ? 'border-warning-border bg-warning-soft text-warning-strong'
                      : 'border-line-subtle bg-canvas text-ink-secondary'
                  }`}
                >
                  <AppIcon name="shieldCheck" size="xs" className="mt-0.5" />
                  <span>
                    {load.hasActiveComplianceHold || load.isCrValid === false
                      ? t('loadsMarketplace:badges.crExpiredNotice')
                      : t('loadsMarketplace:badges.crValid')}
                  </span>
                </div>

                {load.hasCustomCatalogValues && (
                  <div className="flex items-start gap-2.5 rounded-[12px] border border-copper-border bg-copper-soft px-3.5 py-2.5 text-[12.5px] font-semibold text-copper-text">
                    <AppIcon name="info" size="xs" className="mt-0.5" />
                    <span>
                      {load.customCatalogSummary ||
                        t('loadsMarketplace:badges.customCatalogNotice')}
                    </span>
                  </div>
                )}

                {/* Active Holds & Role-Isolated Controls */}
                <div className="space-y-3 rounded-[14px] border border-line-subtle bg-surface p-4">
                  <h3 className="text-[13.5px] font-bold text-ink">
                    {t('loadsMarketplace:drawer.activeHoldsTitle')}
                  </h3>

                  {activeHolds.length === 0 ? (
                    <p className="text-[12.5px] text-ink-muted">
                      {t('loadsMarketplace:drawer.noActiveHolds')}
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {activeHolds.map((h) => {
                        const canLiftThis =
                          role === 'SuperAdmin' ||
                          (h.holdCategory === 'Operational' &&
                            role === 'Admin') ||
                          (h.holdCategory === 'Financial' &&
                            role === 'FinanceAdmin');

                        return (
                          <div
                            key={h.holdId}
                            className="rounded-[12px] border border-warning-border bg-warning-soft/50 p-3 space-y-2"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <StatusBadge
                                label={t(
                                  `loadsMarketplace:holdCategories.${h.holdCategory}`,
                                )}
                                tone={
                                  h.holdCategory === 'Financial'
                                    ? 'danger'
                                    : 'warning'
                                }
                              />
                              <span className="text-[11.5px] text-ink-muted">
                                {h.placedByActorName ?? h.placedByRole}
                              </span>
                            </div>
                            <p className="text-[12.5px] text-ink-body">
                              {h.reasonNotes}
                            </p>
                            {canLiftThis && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  handleRequestLiftHold(
                                    h.holdId,
                                    h.concurrencyVersion,
                                  )
                                }
                                className="admin-btn-press inline-flex h-8 cursor-pointer items-center rounded-[8px] border border-line bg-surface px-3 text-[12px] font-bold text-ink hover:bg-surface-subtle disabled:opacity-50"
                              >
                                {h.holdCategory === 'Financial'
                                  ? t(
                                      'loadsMarketplace:actions.liftFinancialHold',
                                    )
                                  : t(
                                      'loadsMarketplace:actions.liftOperationalHold',
                                    )}
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Reason Box + Role-Isolated Place Hold Buttons */}
                  {(canManageOperational || canManageFinancial) && (
                    <div className="space-y-2.5 border-t border-line-subtle pt-3">
                      <label
                        htmlFor="load-hold-reason"
                        className="block text-[12.5px] font-semibold text-ink-secondary"
                      >
                        {t('loadsMarketplace:drawer.holdReasonLabel')}
                      </label>
                      <textarea
                        id="load-hold-reason"
                        rows={2}
                        value={holdReason}
                        onChange={(e) => {
                          setFieldError(null);
                          setHoldReason(e.target.value);
                        }}
                        placeholder={t(
                          'loadsMarketplace:drawer.holdReasonPlaceholder',
                        )}
                        className="admin-input resize-y py-2 text-[13px]"
                      />
                      {fieldError?.field === 'holdReason' && (
                        <p className="text-[12px] font-semibold text-danger">
                          {t(fieldError.messageKey)}
                        </p>
                      )}

                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {canManageOperational && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              handleRequestPlaceHold('Operational')
                            }
                            className="btn-warning-soft inline-flex h-10 items-center justify-center px-3 text-[12.5px] disabled:opacity-50"
                          >
                            {t('loadsMarketplace:actions.placeOperationalHold')}
                          </button>
                        )}
                        {canManageFinancial && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleRequestPlaceHold('Financial')}
                            className="btn-danger-soft inline-flex h-10 items-center justify-center px-3 text-[12.5px] disabled:opacity-50"
                          >
                            {t('loadsMarketplace:actions.placeFinancialHold')}
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {subtab === 'cyclesBids' && (
              <div className="space-y-4">
                {/* Cycles Section */}
                <div className="space-y-2.5">
                  <h3 className="text-[13.5px] font-bold text-ink">
                    {t('loadsMarketplace:drawer.cyclesTitle')}
                  </h3>
                  {cycles.map((cycle) => {
                    const isOpenCycle =
                      cycle.cycleStatus === 'Published' ||
                      cycle.cycleStatus === 'Suspended';
                    return (
                      <div
                        key={cycle.publishingCycleId}
                        className="rounded-[12px] border border-line-subtle bg-surface-subtle p-3.5 space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-ink">
                            #{cycle.cycleNumber} •{' '}
                            {t(
                              `loadsMarketplace:pricingModes.${cycle.pricingMode}`,
                            )}
                          </span>
                          <StatusBadge
                            label={t(
                              `loadsMarketplace:cycleStatuses.${cycle.cycleStatus}`,
                            )}
                            tone={
                              cycle.cycleStatus === 'Published'
                                ? 'info'
                                : cycle.cycleStatus === 'Awarded'
                                  ? 'success'
                                  : 'neutral'
                            }
                          />
                        </div>
                        {cycle.pricingMode === 'OpenBidding' && (
                          <p className="text-[12px] text-ink-muted">
                            {t('loadsMarketplace:drawer.antiSnipingCount', {
                              count: cycle.biddingExtensionCount,
                            })}
                          </p>
                        )}
                        {isOpenCycle && canManageOperational && (
                            <div className="space-y-2 border-t border-line-subtle pt-2.5">
                              <label
                                htmlFor={`cycle-close-${cycle.publishingCycleId}`}
                                className="block text-[12px] font-semibold text-ink-secondary"
                              >
                                {t(
                                  'loadsMarketplace:drawer.closeCycleReasonLabel',
                                )}
                              </label>
                              <input
                                id={`cycle-close-${cycle.publishingCycleId}`}
                                type="text"
                                value={cycleReason}
                                onChange={(e) => {
                                  setFieldError(null);
                                  setCycleReason(e.target.value);
                                }}
                                className="admin-input h-9 text-[12.5px]"
                              />
                              {fieldError?.field === 'cycleReason' && (
                                <p className="text-[12px] font-semibold text-danger">
                                  {t(fieldError.messageKey)}
                                </p>
                              )}
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  handleRequestCloseCycle(
                                    cycle.publishingCycleId,
                                    cycle.cycleVersion,
                                  )
                                }
                                className="admin-btn-press inline-flex h-9 w-full cursor-pointer items-center justify-center rounded-[9px] border border-danger-border bg-danger-soft px-3 text-[12.5px] font-bold text-danger-strong hover:opacity-90 disabled:opacity-50"
                              >
                                {t('loadsMarketplace:actions.closeCycle')}
                              </button>
                            </div>
                          )}
                      </div>
                    );
                  })}
                </div>

                {/* Bids Section (Revisions Masked for FinanceAdmin) */}
                <div className="space-y-2.5">
                  <h3 className="text-[13.5px] font-bold text-ink">
                    {t('loadsMarketplace:drawer.bidsTitle')}
                  </h3>
                  {isFinanceOnly && (
                    <p className="rounded-[10px] border border-line-subtle bg-canvas px-3 py-2 text-[12px] text-ink-muted">
                      {t('loadsMarketplace:drawer.bidRevisionsHiddenForFinance')}
                    </p>
                  )}
                  {bids.length === 0 ? (
                    <p className="text-[12.5px] text-ink-muted">
                      {t('loadsMarketplace:drawer.noBids')}
                    </p>
                  ) : (
                    bids.map((b) => (
                      <div
                        key={b.bidId}
                        className="rounded-[12px] border border-line-subtle bg-surface p-3 space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-ink">
                            {b.bidderDisplayName}
                          </span>
                          <span
                            dir="ltr"
                            className="font-bold text-primary-text tabular-nums"
                          >
                            {formatMoney(
                              b.offeredAmount,
                              decimalsMap,
                              b.currencyCode,
                            )}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <StatusBadge
                            label={t(
                              `loadsMarketplace:bidStatuses.${b.bidStatus}`,
                            )}
                            tone={
                              b.bidStatus === 'Accepted'
                                ? 'success'
                                : b.bidStatus === 'DisqualifiedByAdmin'
                                  ? 'danger'
                                  : 'neutral'
                            }
                          />
                          {!isFinanceOnly &&
                            b.isEdited &&
                            b.revisions &&
                            b.revisions.length > 0 && (
                              <span className="text-[11.5px] font-semibold text-ink-muted">
                                {t('loadsMarketplace:drawer.bidRevisionsCount', {
                                  count: b.revisions.length,
                                })}
                              </span>
                            )}
                        </div>
                        {!isFinanceOnly && b.revisions && b.revisions.length > 0 && (
                          <ul className="space-y-1 rounded-[9px] border border-line-subtle bg-surface-subtle px-2.5 py-2 text-[11.5px] text-ink-secondary">
                            {b.revisions.map((rev) => (
                              <li key={rev.revisionId} className="flex flex-wrap items-center justify-between gap-1">
                                <span>
                                  #{rev.revisionNumber}:{' '}
                                  <span dir="ltr" className="tabular-nums">{formatMoney(rev.previousAmount, decimalsMap, b.currencyCode)}</span>{' '}
                                  ←{' '}
                                  <span dir="ltr" className="font-bold text-ink tabular-nums">{formatMoney(rev.newAmount, decimalsMap, b.currencyCode)}</span>
                                </span>
                                {rev.changeReason && <span className="text-ink-muted">{rev.changeReason}</span>}
                              </li>
                            ))}
                          </ul>
                        )}
                        {canManageOperational && b.bidStatus === 'Pending' && (
                          <div className="space-y-2 border-t border-line-subtle pt-2">
                            {selectedBidId === b.bidId ? (
                              <>
                                <label
                                  htmlFor={`bid-disq-${b.bidId}`}
                                  className="block text-[12px] font-semibold text-ink-secondary"
                                >
                                  {t(
                                    'loadsMarketplace:drawer.disqualifyReasonLabel',
                                  )}
                                </label>
                                <input
                                  id={`bid-disq-${b.bidId}`}
                                  type="text"
                                  value={bidReason}
                                  onChange={(e) => {
                                    setFieldError(null);
                                    setBidReason(e.target.value);
                                  }}
                                  className="admin-input h-9 text-[12.5px]"
                                />
                                {fieldError?.field === 'bidReason' && (
                                  <p className="text-[12px] font-semibold text-danger">
                                    {t(fieldError.messageKey)}
                                  </p>
                                )}
                                <div className="flex gap-2">
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() =>
                                      handleRequestDisqualifyBid(
                                        b.bidId,
                                        b.bidVersion,
                                      )
                                    }
                                    className="admin-btn-press inline-flex h-8 cursor-pointer items-center rounded-[8px] bg-danger px-3 text-[12px] font-bold text-on-accent hover:bg-danger-hover disabled:opacity-50"
                                  >
                                    {t(
                                      'loadsMarketplace:actions.disqualifyBid',
                                    )}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setSelectedBidId(null);
                                      setFieldError(null);
                                    }}
                                    className="inline-flex h-8 cursor-pointer items-center rounded-[8px] border border-line px-3 text-[12px] font-semibold text-ink-muted"
                                  >
                                    {t('loadsMarketplace:actions.cancel')}
                                  </button>
                                </div>
                              </>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedBidId(b.bidId);
                                  setBidReason('');
                                  setFieldError(null);
                                }}
                                className="text-[12px] font-bold text-danger hover:underline cursor-pointer"
                              >
                                {t('loadsMarketplace:actions.disqualifyBid')}
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {subtab === 'attachmentsAudit' && (
              <div className="space-y-4">
                <div className="space-y-2.5">
                  <h3 className="text-[13.5px] font-bold text-ink">
                    {t('loadsMarketplace:drawer.attachmentsTitle')}
                  </h3>
                  {attachments.length === 0 ? (
                    <p className="text-[12.5px] text-ink-muted">
                      {t('loadsMarketplace:drawer.noAttachments')}
                    </p>
                  ) : (
                    attachments.map((att) => (
                      <div
                        key={att.attachmentId}
                        className="rounded-[12px] border border-line-subtle bg-surface p-3 space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate font-semibold text-ink">
                            {att.originalFileName}
                          </span>
                          <StatusBadge
                            label={t(
                              `loadsMarketplace:scanStatuses.${att.scanStatus}`,
                            )}
                            tone={
                              att.scanStatus === 'Clean'
                                ? 'success'
                                : att.scanStatus === 'Quarantined'
                                  ? 'danger'
                                  : 'warning'
                            }
                          />
                        </div>
                        {canManageOperational &&
                          att.scanStatus !== 'Quarantined' && (
                            <div className="space-y-2 pt-1">
                              {selectedAttachmentId === att.attachmentId ? (
                                <>
                                  <label
                                    htmlFor={`att-q-${att.attachmentId}`}
                                    className="block text-[12px] font-semibold text-ink-secondary"
                                  >
                                    {t(
                                      'loadsMarketplace:drawer.quarantineReasonLabel',
                                    )}
                                  </label>
                                  <input
                                    id={`att-q-${att.attachmentId}`}
                                    type="text"
                                    value={attachmentReason}
                                    onChange={(e) => {
                                      setFieldError(null);
                                      setAttachmentReason(e.target.value);
                                    }}
                                    className="admin-input h-9 text-[12.5px]"
                                  />
                                  {fieldError?.field === 'attachmentReason' && (
                                    <p className="text-[12px] font-semibold text-danger">
                                      {t(fieldError.messageKey)}
                                    </p>
                                  )}
                                  <div className="flex gap-2">
                                    <button
                                      type="button"
                                      disabled={busy}
                                      onClick={() =>
                                        handleQuarantine(att.attachmentId)
                                      }
                                      className="admin-btn-press inline-flex h-8 cursor-pointer items-center rounded-[8px] bg-danger px-3 text-[12px] font-bold text-on-accent hover:bg-danger-hover disabled:opacity-50"
                                    >
                                      {t(
                                        'loadsMarketplace:actions.quarantineAttachment',
                                      )}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setSelectedAttachmentId(null)
                                      }
                                      className="inline-flex h-8 cursor-pointer items-center rounded-[8px] border border-line px-3 text-[12px] font-semibold text-ink-muted"
                                    >
                                      {t('loadsMarketplace:actions.cancel')}
                                    </button>
                                  </div>
                                </>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedAttachmentId(att.attachmentId);
                                    setAttachmentReason('');
                                    setFieldError(null);
                                  }}
                                  className="cursor-pointer text-[12px] font-bold text-danger hover:underline"
                                >
                                  {t(
                                    'loadsMarketplace:actions.quarantineAttachment',
                                  )}
                                </button>
                              )}
                            </div>
                          )}
                      </div>
                    ))
                  )}
                </div>

                {/* Status History Timeline */}
                <div className="space-y-2.5">
                  <h3 className="text-[13.5px] font-bold text-ink">
                    {t('loadsMarketplace:drawer.statusHistoryTitle')}
                  </h3>
                  {statusHistory.length === 0 ? (
                    <p className="text-[12.5px] text-ink-muted">
                      {t('loadsMarketplace:drawer.noStatusHistory')}
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {statusHistory.map((item) => (
                        <div
                          key={item.historyId}
                          className="rounded-[10px] border border-line-subtle bg-surface-subtle px-3 py-2 text-[12.5px]"
                        >
                          <div className="flex items-center justify-between font-bold text-ink">
                            <span>
                              {item.fromStatus
                                ? `${t(
                                    `loadsMarketplace:loadStatuses.${item.fromStatus}`,
                                  )} ← `
                                : ''}
                              {t(
                                `loadsMarketplace:loadStatuses.${item.toStatus}`,
                              )}
                            </span>
                            <span className="text-[11px] font-medium text-ink-muted">
                              {item.actorRole}
                            </span>
                          </div>
                          {item.reasonNotes && (
                            <p className="mt-1 text-[12px] text-ink-secondary">
                              {item.reasonNotes}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </SlideOverDrawer>

      <ConfirmDialog
        open={Boolean(confirmAction)}
        tone={
          confirmAction?.kind === 'closeCycle' ||
          confirmAction?.kind === 'disqualifyBid'
            ? 'danger'
            : 'warning'
        }
        title={
          confirmAction?.kind === 'closeCycle'
            ? t('loadsMarketplace:actions.confirmCloseCycleTitle')
            : confirmAction?.kind === 'disqualifyBid'
              ? t('loadsMarketplace:actions.confirmDisqualifyBidTitle')
              : t('loadsMarketplace:actions.confirmHoldTitle')
        }
        description={
          confirmAction?.kind === 'closeCycle'
            ? t('loadsMarketplace:actions.confirmCloseCycleDesc')
            : confirmAction?.kind === 'disqualifyBid'
              ? t('loadsMarketplace:actions.confirmDisqualifyBidDesc')
              : t('loadsMarketplace:actions.confirmHoldDesc')
        }
        confirmLabel={t('loadsMarketplace:actions.confirmExecute')}
        cancelLabel={t('loadsMarketplace:actions.cancel')}
        busy={busy}
        onConfirm={executeConfirmed}
        onCancel={() => setConfirmAction(null)}
      />
    </>
  );
}
