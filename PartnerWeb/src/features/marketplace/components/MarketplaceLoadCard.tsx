import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import {
  StatusBadge,
  type StatusBadgeTone,
} from '../../../shared/components/ui/StatusBadge.tsx';
import type { MarketplaceLoadSummaryDto } from '../types/marketplace.types.ts';
import {
  formatMoneyAmount,
  formatNumeric,
  formatUtcTimestamp,
  type UiLang,
} from '../utils/marketplaceFormatting.ts';

export interface MarketplaceLoadCardProps {
  load: MarketplaceLoadSummaryDto;
  lang: UiLang;
  onInspect: (load: MarketplaceLoadSummaryDto) => void;
  onBid?: (load: MarketplaceLoadSummaryDto) => void;
}

function getPricingTone(pricingMode: string): StatusBadgeTone {
  return pricingMode === 'OpenBidding' ? 'info' : 'success';
}

export function MarketplaceLoadCard({
  load,
  lang,
  onInspect,
  onBid,
}: MarketplaceLoadCardProps) {
  const { t } = useTranslation('marketplace');

  const originLabel =
    (lang === 'en' ? load.originDisplayEn : load.originDisplayAr) ||
    t('search.card.exactPinLabel');
  const destLabel =
    (lang === 'en' ? load.destinationDisplayEn : load.destinationDisplayAr) ||
    t('search.card.exactPinLabel');
  const originGate =
    lang === 'en' ? load.originAccessPointNameEn : load.originAccessPointNameAr;
  const destGate =
    lang === 'en' ? load.destinationAccessPointNameEn : load.destinationAccessPointNameAr;

  const pricingLabel = t(`search.pricingModes.${load.pricingMode}`, {
    defaultValue: load.pricingMode,
  });
  const audienceLabel = t(`search.audiences.${load.audience}`, {
    defaultValue: load.audience,
  });
  const ownBidStatusLabel = load.ownBidStatus
    ? t(`myBids.statuses.${load.ownBidStatus}`, {
        defaultValue: t('search.card.ownBidStatus'),
      })
    : null;
  const canSubmitBid =
    load.pricingMode === 'OpenBidding' &&
    onBid &&
    !['Pending', 'Accepted', 'DisqualifiedByAdmin'].includes(
      load.ownBidStatus ?? '',
    );

  const hasFixedAmount =
    typeof load.freightPriceAmount === 'number' &&
    Number.isFinite(load.freightPriceAmount);

  return (
    <article className="partner-surface-card flex flex-col justify-between gap-4 rounded-[16px] border border-line-subtle bg-surface p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span
              dir="ltr"
              className="rounded-[8px] border border-line-subtle bg-surface-subtle px-2.5 py-1 font-mono text-[12.5px] font-bold text-ink"
            >
              {load.publicLoadNumber}
            </span>
            <StatusBadge
              label={pricingLabel}
              tone={getPricingTone(load.pricingMode)}
              showDot
            />
            <StatusBadge label={audienceLabel} tone="neutral" />
            {ownBidStatusLabel && (
              <StatusBadge
                label={`${t('search.card.ownBidStatus')}: ${ownBidStatusLabel}`}
                tone={load.ownBidStatus === 'Pending' ? 'info' : 'neutral'}
              />
            )}
          </div>
        </div>

        <div className="min-w-[140px] text-end">
          {hasFixedAmount ? (
            <>
              <p className="text-[11.5px] font-semibold text-ink-muted">
                {load.pricingMode === 'OpenBidding'
                  ? t('search.card.indicativeBudget')
                  : t('search.card.fixedPrice')}
              </p>
              <p dir="ltr" className="mt-0.5 text-[18px] font-extrabold text-primary-text tabular-nums">
                {formatMoneyAmount(load.freightPriceAmount, load.loadCurrency, lang)}
              </p>
            </>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-copper-border bg-copper-soft px-3 py-1 text-[12px] font-bold text-copper">
              <AppIcon name="coins" size="xs" />
              <span>
                {load.pricingMode === 'OpenBidding'
                  ? t('search.card.openBiddingPrice')
                  : t('search.card.priceUnavailable')}
              </span>
            </span>
          )}
        </div>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 rounded-[14px] border border-primary-border/60 bg-primary-soft/50 p-3.5 sm:gap-4 sm:p-4">
        <div className="min-w-0">
          <p className="text-[11.5px] font-semibold text-ink-muted">
            {t('search.card.originLabel')}
          </p>
          <p className="mt-1 truncate text-[15px] font-extrabold text-ink sm:text-[16px]">
            {originLabel}
          </p>
          {(originGate || load.originIsExactPinOnly) && (
            <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11.5px] font-semibold text-ink-secondary">
              {originGate && <span>{originGate}</span>}
              {load.originIsExactPinOnly && (
                <span className="inline-flex items-center gap-1 rounded-full bg-surface px-2 py-0.5 text-[10.5px] font-bold text-primary-text">
                  <AppIcon name="mapPin" size="xs" />
                  {t('search.card.exactPinBadge')}
                </span>
              )}
            </p>
          )}
        </div>

        <AppIcon name="chevronRight" size="sm" className="text-primary-text rtl:rotate-180" />

        <div className="min-w-0">
          <p className="text-[11.5px] font-semibold text-ink-muted">
            {t('search.card.destinationLabel')}
          </p>
          <p className="mt-1 truncate text-[15px] font-extrabold text-ink sm:text-[16px]">
            {destLabel}
          </p>
          {(destGate || load.destinationIsExactPinOnly) && (
            <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11.5px] font-semibold text-ink-secondary">
              {destGate && <span>{destGate}</span>}
              {load.destinationIsExactPinOnly && (
                <span className="inline-flex items-center gap-1 rounded-full bg-surface px-2 py-0.5 text-[10.5px] font-bold text-primary-text">
                  <AppIcon name="mapPin" size="xs" />
                  {t('search.card.exactPinBadge')}
                </span>
              )}
            </p>
          )}
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {load.cargoCategory?.[lang] && (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-line-subtle bg-surface-subtle px-2.5 py-1 text-[12px] font-semibold text-ink-secondary">
            <AppIcon name="packageBox" size="xs" />
            {load.cargoCategory[lang]}
          </span>
        )}
        {load.cargoItemTypes && load.cargoItemTypes.length > 0 && (
          <span className="inline-flex items-center gap-1 rounded-full border border-primary-border/60 bg-primary-soft px-2.5 py-1 text-[11.5px] font-bold text-primary-text">
            {load.cargoItemTypes
              .slice(0, 2)
              .map((it) => (lang === 'en' ? it.displayEn : it.displayAr))
              .join(' · ')}
            {load.cargoItemTypes.length > 2 ? ` +${load.cargoItemTypes.length - 2}` : ''}
          </span>
        )}
        {load.truckType?.[lang] && (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-line-subtle bg-surface-subtle px-2.5 py-1 text-[12px] font-semibold text-ink-secondary">
            <AppIcon name="truck" size="xs" />
            {load.truckType[lang]}
          </span>
        )}
        {(load.bodyType?.[lang] || load.trailerType?.[lang]) && (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-primary-border bg-primary-soft px-2.5 py-1 text-[12px] font-semibold text-primary-text">
            {load.bodyType?.[lang] ?? load.trailerType?.[lang]}
          </span>
        )}
        {typeof load.requiredTempMinC === 'number' && (
          <span dir="ltr" className="inline-flex items-center gap-1 rounded-full border border-info-border bg-info-soft px-2.5 py-1 text-[12px] font-bold text-info-strong tabular-nums">
            {typeof load.requiredTempMaxC === 'number'
              ? t('search.card.tempRangeBadge', { min: load.requiredTempMinC, max: load.requiredTempMaxC })
              : t('search.card.tempMinBadge', { min: load.requiredTempMinC })}
          </span>
        )}
        {load.isRestrictedOrHazardous && (
          <span className="inline-flex items-center gap-1 rounded-full border border-danger-border bg-danger-subtle px-2.5 py-1 text-[12px] font-bold text-danger-strong">
            <AppIcon name="alertTriangle" size="xs" />
            {t('search.card.restrictedHazmatBadge')}
          </span>
        )}
        {load.requiresSpecialPermit && (
          <span className="inline-flex items-center gap-1 rounded-full border border-copper-border bg-copper-soft px-2.5 py-1 text-[12px] font-bold text-copper">
            <AppIcon name="shieldWarning" size="xs" />
            {t('search.card.specialPermitBadge')}
          </span>
        )}
        {(load.cargoPhotoCount ?? 0) > 0 && (
          <span className="inline-flex items-center gap-1 rounded-full border border-line-subtle bg-surface-subtle px-2.5 py-1 text-[12px] font-semibold text-ink-secondary tabular-nums">
            {t('search.card.photosCountBadge', { count: load.cargoPhotoCount })}
          </span>
        )}
        {(load.handlingRequirements?.length ?? 0) > 0 && (
          <span className="inline-flex items-center gap-1 rounded-full border border-line-subtle bg-surface-subtle px-2.5 py-1 text-[12px] font-semibold text-ink-secondary">
            <AppIcon name="shield-check" size="xs" />
            {t('search.card.handlingCountBadge', { count: load.handlingRequirements!.length })}
          </span>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line-subtle pt-3">
        <div className="flex flex-wrap items-center gap-4 text-[12.5px] font-semibold text-ink-secondary">
          <span className="inline-flex items-center gap-1.5">
            <AppIcon name="scale" size="xs" className="text-ink-muted" />
            <span dir="ltr" className="tabular-nums">
              {formatNumeric(load.estimatedTotalWeightKg, lang, 0)}{' '}
              {t('search.card.weightUnit')}
            </span>
          </span>

          {typeof load.estimatedTotalVolumeCbm === 'number' && (
            <span className="inline-flex items-center gap-1.5">
              <AppIcon name="packageBox" size="xs" className="text-ink-muted" />
              <span dir="ltr" className="tabular-nums">
                {formatNumeric(load.estimatedTotalVolumeCbm, lang, 2)}{' '}
                {t('details.volumeUnit')}
              </span>
            </span>
          )}

          <span className="inline-flex items-center gap-1.5">
            <AppIcon name="truck" size="xs" className="text-ink-muted" />
            <span>{t('search.card.stopsCount', { count: load.stopCount })}</span>
          </span>

          {typeof load.estimatedDistanceKm === 'number' && load.estimatedDistanceKm > 0 && (
            <span className="inline-flex items-center gap-1.5">
              <AppIcon name="mapPin" size="xs" className="text-ink-muted" />
              <span dir="ltr" className="tabular-nums">
                {formatNumeric(load.estimatedDistanceKm, lang, 0)}{' '}
                {t('search.card.distanceUnit')}
              </span>
            </span>
          )}

          <span className="inline-flex items-center gap-1.5">
            <AppIcon name="calendar" size="xs" className="text-ink-muted" />
            <span>{t('search.card.pickupWindow')}:</span>
            <span dir="ltr" className="tabular-nums">
              {formatUtcTimestamp(load.pickupWindowStartUtc, lang)}
            </span>
          </span>

          {load.biddingDeadlineUtc && (
            <span className="inline-flex items-center gap-1.5">
              <AppIcon name="clock" size="xs" className="text-ink-muted" />
              <span>{t('search.card.biddingDeadline')}:</span>
              <span dir="ltr" className="tabular-nums">
                {formatUtcTimestamp(load.biddingDeadlineUtc, lang)}
              </span>
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onInspect(load)}
            className="partner-btn-press inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-[12px] border border-primary-border bg-primary-soft px-4 text-[13.5px] font-bold text-primary-text hover:bg-primary/15"
          >
            <AppIcon name="fileText" size="sm" />
            <span>{t('search.card.inspectDetails')}</span>
          </button>

          {canSubmitBid && (
            <button
              type="button"
              onClick={() => onBid(load)}
              className="partner-btn-press inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-[12px] bg-primary px-4 text-[13.5px] font-bold text-on-accent hover:bg-primary-hover"
            >
              <AppIcon name="coins" size="sm" />
              <span>{t('details.submitBid')}</span>
            </button>
          )}
        </div>
      </div>

      {load.pricingMode === 'FixedPriceInstantBook' && (
        load.instantBookBlockedForReview ? (
          <p className="flex items-start gap-2 rounded-[10px] border border-warning-border bg-warning-soft px-3 py-2.5 text-[12px] font-semibold text-warning-strong">
            <AppIcon name="alertTriangle" size="xs" className="mt-0.5 shrink-0" />
            <span>{t('search.card.instantBookReviewRequired')}</span>
          </p>
        ) : (
          <p className="flex items-start gap-2 rounded-[10px] border border-success-border bg-success-soft/60 px-3 py-2.5 text-[12px] font-semibold text-success-strong">
            <AppIcon name="check" size="xs" className="mt-0.5 shrink-0" />
            <span>
              {t(
                load.requiresDisclosureAcknowledgement
                  ? 'search.card.instantBookDisclosureHint'
                  : 'search.card.instantBookReadyHint',
              )}
            </span>
          </p>
        )
      )}
    </article>
  );
}
