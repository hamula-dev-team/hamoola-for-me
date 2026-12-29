import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import {
  StatusBadge,
  type StatusBadgeTone,
} from '../../../shared/components/ui/StatusBadge.tsx';
import type { PartnerCatalogBundle } from '../types/catalogs.types.ts';
import type { BidDto } from '../types/marketplace.types.ts';
import {
  formatMoneyAmount,
  formatUtcTimestamp,
  type UiLang,
} from '../utils/marketplaceFormatting.ts';

export interface BidCardProps {
  bid: BidDto;
  lang: UiLang;
  catalogs: PartnerCatalogBundle | null;
  onRevise: (bid: BidDto) => void;
  onWithdraw: (bid: BidDto) => void;
}

function getBidTone(status: string): StatusBadgeTone {
  if (status === 'Accepted') return 'success';
  if (status === 'Pending') return 'info';
  if (status === 'DisqualifiedByAdmin' || status === 'Rejected') {
    return 'danger';
  }
  return 'neutral';
}

function getCycleTone(status: string | null | undefined): StatusBadgeTone {
  if (status === 'Published') return 'success';
  if (status === 'Suspended' || status === 'Awarded') return 'warning';
  if (status === 'BiddingExpired' || status === 'BiddingClosed' || status === 'ClosedByAdmin') {
    return 'neutral';
  }
  return 'neutral';
}

export function BidCard({
  bid,
  lang,
  catalogs,
  onRevise,
  onWithdraw,
}: BidCardProps) {
  const { t } = useTranslation('marketplace');
  const [showRevisions, setShowRevisions] = useState(false);

  const originLabel = lang === 'en' ? (bid.originDisplayEn || bid.originDisplayAr) : (bid.originDisplayAr || bid.originDisplayEn);
  const destinationLabel = lang === 'en' ? (bid.destinationDisplayEn || bid.destinationDisplayAr) : (bid.destinationDisplayAr || bid.destinationDisplayEn);
  const hasRouteSummary = Boolean(originLabel || destinationLabel || bid.publicLoadNumber);
  const cycleStatusLabel = bid.cycleStatus
    ? t(`myBids.cycleStatuses.${bid.cycleStatus}`, { defaultValue: bid.cycleStatus })
    : null;

  const vehicleSpecDisplay = useMemo(() => {
    const parts: string[] = [];
    if (bid.proposedTruckTypeId && catalogs) {
      const truck = catalogs.trucks.find(
        (tr) => tr.truckTypeId === bid.proposedTruckTypeId,
      );
      if (truck) parts.push(lang === 'en' ? truck.nameEn : truck.nameAr);
    }
    if (bid.proposedBodyTypeId && catalogs) {
      const body = catalogs.bodies.find(
        (b) => b.bodyTypeId === bid.proposedBodyTypeId,
      );
      if (body) parts.push(lang === 'en' ? body.nameEn : body.nameAr);
    }
    if (bid.proposedTrailerTypeId && catalogs) {
      const trailer = catalogs.trailers.find(
        (tr) => tr.trailerTypeId === bid.proposedTrailerTypeId,
      );
      if (trailer) parts.push(lang === 'en' ? trailer.nameEn : trailer.nameAr);
    }
    if (bid.proposedVehicleSummary) {
      parts.push(bid.proposedVehicleSummary);
    }
    return parts.join(' • ');
  }, [bid, catalogs, lang]);

  const isPending = bid.bidStatus === 'Pending';
  const statusLabel = t(`myBids.statuses.${bid.bidStatus}`, {
    defaultValue: bid.bidStatus,
  });
  const phaseLabel = t(`myBids.phases.${bid.submittedInPhase}`, {
    defaultValue: bid.submittedInPhase,
  });

  return (
    <article className="partner-surface-card space-y-3.5 rounded-[16px] border border-line-subtle bg-surface p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge
              label={statusLabel}
              tone={getBidTone(bid.bidStatus)}
              showDot
              pulseDot={isPending}
            />
            {bid.publicLoadNumber && (
              <span
                dir="ltr"
                className="inline-flex items-center rounded-[8px] border border-primary-border bg-primary-soft px-2.5 py-0.5 text-[12px] font-bold text-primary-text tabular-nums"
              >
                {bid.publicLoadNumber}
              </span>
            )}
            {cycleStatusLabel && (
              <StatusBadge
                label={cycleStatusLabel}
                tone={getCycleTone(bid.cycleStatus)}
              />
            )}
            <StatusBadge
              label={t('myBids.card.version', { version: bid.bidVersion })}
              tone="neutral"
            />
            <StatusBadge label={phaseLabel} tone="neutral" />
            {bid.isEdited && (
              <StatusBadge
                label={t('myBids.card.editedBadge')}
                tone="warning"
              />
            )}
          </div>

          {hasRouteSummary && (originLabel || destinationLabel) && (
            <div className="flex flex-wrap items-center gap-2 text-[14px] font-bold text-ink">
              <AppIcon name="mapPin" size="xs" className="shrink-0 text-primary-text" />
              <span>{originLabel || '—'}</span>
              <span aria-hidden="true" className="text-ink-muted">
                {lang === 'ar' ? '←' : '→'}
              </span>
              <span>{destinationLabel || '—'}</span>
            </div>
          )}
        </div>

        <div className="text-end">
          <p className="text-[11px] font-semibold text-ink-muted">
            {t('myBids.card.bidAmount')}
          </p>
          <p
            dir="ltr"
            className="text-[19px] font-extrabold text-primary-text tabular-nums"
          >
            {formatMoneyAmount(bid.offeredAmount, bid.loadCurrency, lang)}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 rounded-[12px] border border-line-subtle bg-surface-subtle p-3.5 text-[12.5px] sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <span className="block text-[11px] font-semibold text-ink-muted">
            {t('myBids.card.biddingDeadline')}
          </span>
          <span dir="ltr" className="font-semibold text-ink tabular-nums">
            {formatUtcTimestamp(bid.biddingDeadlineUtc, lang)}
          </span>
        </div>

        <div>
          <span className="block text-[11px] font-semibold text-ink-muted">
            {t('myBids.card.submittedAt')}
          </span>
          <span dir="ltr" className="font-semibold text-ink tabular-nums">
            {formatUtcTimestamp(bid.createdAtUtc, lang)}
          </span>
        </div>

        <div>
          <span className="block text-[11px] font-semibold text-ink-muted">
            {t('myBids.card.lastRevised')}
          </span>
          <span dir="ltr" className="font-semibold text-ink tabular-nums">
            {formatUtcTimestamp(bid.lastRevisedAtUtc, lang)}
          </span>
        </div>

        <div>
          <span className="block text-[11px] font-semibold text-ink-muted">
            {t('myBids.card.vehicleLabel')}
          </span>
          <span className="font-semibold text-ink">
            {vehicleSpecDisplay || '—'}
          </span>
        </div>
      </div>

      {bid.driverNotes && (
        <p className="text-[13px] text-ink-body">
          <span className="font-bold text-ink-secondary">
            {t('myBids.card.notesLabel')}:{' '}
          </span>
          {bid.driverNotes}
        </p>
      )}

      {bid.moderationReason && (
        <div className="flex items-start gap-2 rounded-[12px] border border-danger-border bg-danger-subtle p-3 text-[12.5px] font-semibold text-danger-strong">
          <AppIcon name="shieldWarning" size="sm" className="mt-0.5 shrink-0" />
          <div>
            <span className="font-bold">{t('myBids.card.moderationReason')}: </span>
            <span>{bid.moderationReason}</span>
          </div>
        </div>
      )}

      {bid.withdrawalReason && (
        <div className="rounded-[12px] border border-line-subtle bg-surface-subtle p-3 text-[12.5px] font-semibold text-ink-secondary">
          <span className="font-bold">{t('myBids.card.withdrawalReason')}: </span>
          <span>{bid.withdrawalReason}</span>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-line-subtle pt-3">
        <div className="flex flex-wrap items-center gap-2">
          <Link
            to={`/marketplace/loads/${encodeURIComponent(bid.publishingCycleId)}`}
            className="partner-btn-press inline-flex min-h-[38px] items-center gap-1.5 rounded-[10px] border border-line bg-surface px-3 text-[12.5px] font-semibold text-ink-secondary hover:border-primary/50 hover:text-primary-text"
          >
            <AppIcon name="eye" size="xs" />
            <span>{t('myBids.card.viewLoad')}</span>
          </Link>

          {bid.revisions.length > 0 && (
            <button
              type="button"
              aria-expanded={showRevisions}
              onClick={() => setShowRevisions((prev) => !prev)}
              className="partner-btn-press inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-[10px] border border-line-subtle bg-surface-subtle px-3 text-[12.5px] font-semibold text-ink-secondary hover:border-primary/50 hover:text-primary-text"
            >
              <AppIcon name="clock" size="xs" />
              <span>
                {showRevisions
                  ? t('myBids.card.hideRevisions')
                  : t('myBids.card.showRevisions', {
                      count: bid.revisions.length,
                    })}
              </span>
            </button>
          )}
        </div>

        {isPending && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onWithdraw(bid)}
              className="partner-btn-press inline-flex min-h-[42px] cursor-pointer items-center gap-1.5 rounded-[12px] border border-danger-border bg-danger-subtle px-3.5 text-[13px] font-bold text-danger-strong hover:bg-danger hover:text-on-accent"
            >
              <AppIcon name="close" size="xs" />
              <span>{t('myBids.card.withdraw')}</span>
            </button>

            <button
              type="button"
              onClick={() => onRevise(bid)}
              className="partner-btn-press inline-flex min-h-[42px] cursor-pointer items-center gap-1.5 rounded-[12px] bg-primary px-4 text-[13px] font-bold text-on-accent hover:bg-primary-hover"
            >
              <AppIcon name="edit" size="xs" />
              <span>{t('myBids.card.revise')}</span>
            </button>
          </div>
        )}
      </div>

      {showRevisions && bid.revisions.length > 0 && (
        <section className="space-y-2 rounded-[12px] border border-line-subtle bg-surface-subtle p-3.5">
          <h3 className="text-[12.5px] font-bold text-ink-secondary">
            {t('myBids.revisions.heading')}
          </h3>
          <ol className="space-y-2">
            {bid.revisions.map((rev) => (
              <li
                key={rev.revisionId}
                className="rounded-[10px] border border-line-subtle bg-surface p-3 text-[12.5px]"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-primary-soft px-2 py-0.5 text-[11px] font-bold text-primary-text">
                      {t('myBids.revisions.revisionBadge', {
                        num: rev.revisionNumber,
                      })}
                    </span>
                    <span className="text-[11.5px] font-semibold text-ink-muted tabular-nums">
                      {t('myBids.revisions.versionTransition', {
                        prev: rev.previousVersion,
                        next: rev.newVersion,
                      })}
                    </span>
                  </div>
                  <span dir="ltr" className="text-[11.5px] text-ink-muted tabular-nums">
                    {formatUtcTimestamp(rev.revisedAtUtc, lang)}
                  </span>
                </div>

                <div className="mt-1.5 flex flex-wrap items-center gap-3 font-bold">
                  <span dir="ltr" className="text-ink-muted line-through tabular-nums">
                    {formatMoneyAmount(
                      rev.previousAmount,
                      bid.loadCurrency,
                      lang,
                    )}
                  </span>
                  <span aria-hidden="true" className="text-ink-muted">
                    {lang === 'ar' ? '←' : '→'}
                  </span>
                  <span dir="ltr" className="text-primary-text tabular-nums">
                    {formatMoneyAmount(rev.newAmount, bid.loadCurrency, lang)}
                  </span>
                </div>

                {rev.changedFields.length > 0 && (() => {
                  const localizedFields = rev.changedFields
                    .map((field) =>
                      t(`myBids.revisions.fields.${field}`, { defaultValue: '' }),
                    )
                    .filter((label) => label.length > 0);
                  if (localizedFields.length === 0) return null;
                  return (
                    <p className="mt-1 text-[11.5px] text-ink-muted">
                      {t('myBids.revisions.changedFields')}:{' '}
                      <span className="font-semibold text-ink-secondary">
                        {localizedFields.join('، ')}
                      </span>
                    </p>
                  );
                })()}

                {rev.changeReason && (
                  <p className="mt-1 text-[12px] font-semibold text-ink-secondary">
                    {rev.changeReason}
                  </p>
                )}
              </li>
            ))}
          </ol>
        </section>
      )}
    </article>
  );
}
