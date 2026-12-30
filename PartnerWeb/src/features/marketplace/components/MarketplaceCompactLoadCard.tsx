import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { StatusBadge } from '../../../shared/components/ui/StatusBadge.tsx';
import type { MarketplaceLoadSummaryDto } from '../types/marketplace.types.ts';
import {
  formatMoneyAmount,
  formatNumeric,
  formatUtcTimestamp,
  type UiLang,
} from '../utils/marketplaceFormatting.ts';

export interface MarketplaceCompactLoadCardProps {
  load: MarketplaceLoadSummaryDto;
  lang: UiLang;
  active?: boolean;
  comparing?: boolean;
  compareDisabled?: boolean;
  onHover?: (cycleId: string | null) => void;
  onSelect?: (load: MarketplaceLoadSummaryDto) => void;
  onToggleCompare?: (load: MarketplaceLoadSummaryDto) => void;
  onInspect: (load: MarketplaceLoadSummaryDto) => void;
  onBid?: (load: MarketplaceLoadSummaryDto) => void;
}

function computeReadinessCount(load: MarketplaceLoadSummaryDto): number {
  let score = 0;
  if ((load.cargoPhotoCount ?? 0) > 0) score += 1;
  if ((load.itemSummaries?.length ?? 0) > 0) score += 1;
  if ((load.handlingRequirements?.length ?? 0) > 0) score += 1;
  return score;
}

export function MarketplaceCompactLoadCard({
  load,
  lang,
  active = false,
  comparing = false,
  compareDisabled = false,
  onHover,
  onSelect,
  onToggleCompare,
  onInspect,
  onBid,
}: MarketplaceCompactLoadCardProps) {
  const { t } = useTranslation('marketplace');

  const originLabel =
    (lang === 'en' ? load.originDisplayEn : load.originDisplayAr) ||
    t('search.card.exactPinLabel');
  const destLabel =
    (lang === 'en' ? load.destinationDisplayEn : load.destinationDisplayAr) ||
    t('search.card.exactPinLabel');
  const pricingLabel = t(`search.pricingModes.${load.pricingMode}`, {
    defaultValue: load.pricingMode,
  });

  const canSubmitBid =
    load.pricingMode === 'OpenBidding' &&
    onBid &&
    !['Pending', 'Accepted', 'DisqualifiedByAdmin'].includes(load.ownBidStatus ?? '');

  const hasAmount =
    typeof load.freightPriceAmount === 'number' && Number.isFinite(load.freightPriceAmount);
  const hasDistance =
    typeof load.estimatedDistanceKm === 'number' && load.estimatedDistanceKm > 0;
  const ratePerKm =
    hasAmount && hasDistance
      ? Math.round((load.freightPriceAmount! / load.estimatedDistanceKm!) * 10) / 10
      : null;

  const readinessScore = computeReadinessCount(load);
  const isPrivateOrigin = Boolean(load.originIsPrivateLocation);

  return (
    <article
      onMouseEnter={() => onHover?.(load.publishingCycleId)}
      onMouseLeave={() => onHover?.(null)}
      onClick={() => onSelect?.(load)}
      className={`group flex cursor-pointer flex-col justify-between gap-2.5 rounded-[14px] border bg-surface p-3.5 transition-all duration-150 ${
        active
          ? 'border-primary shadow-md ring-2 ring-primary/15'
          : 'border-line-subtle hover:border-primary/50 hover:shadow-sm'
      }`}
    >
      {/* Row 1: Load Code + Pricing Badge + Compare */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span
            dir="ltr"
            className="rounded-[7px] bg-surface-subtle px-2 py-0.5 font-mono text-[11px] font-bold text-ink tabular-nums"
          >
            {load.publicLoadNumber}
          </span>
          <StatusBadge
            label={pricingLabel}
            tone={load.pricingMode === 'OpenBidding' ? 'info' : 'success'}
            showDot
          />
          {(load.hasPublishPreHold || load.pricingMode === 'FixedPriceInstantBook') && (
            <span
              className="inline-flex items-center gap-1 rounded-full border border-success-border bg-success-soft px-2 py-0.5 text-[10.5px] font-bold text-success-strong"
              title={t('search.mapFirst.preHoldHint')}
            >
              <AppIcon name="shield-check" size="xs" />
              {t('search.mapFirst.preHoldBadge')}
            </span>
          )}
          {readinessScore >= 2 && (
            <span
              className="inline-flex items-center gap-1 rounded-full bg-success-soft px-2 py-0.5 text-[10.5px] font-bold text-success-strong"
              title={t('search.mapFirst.readinessHint')}
            >
              <AppIcon name="check" size="xs" />
              {t('search.mapFirst.readyBadge')}
            </span>
          )}
        </div>

        {onToggleCompare && (
          <label
            onClick={(e) => e.stopPropagation()}
            className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-[7px] border border-line-subtle bg-surface-subtle px-2 py-0.5 text-[10.5px] font-bold text-ink-secondary hover:border-primary"
          >
            <input
              type="checkbox"
              checked={comparing}
              disabled={!comparing && compareDisabled}
              onChange={() => onToggleCompare(load)}
              className="h-3.5 w-3.5 accent-primary"
            />
            <span>{t('search.mapFirst.compareShort')}</span>
          </label>
        )}
      </div>

      {/* Row 2: Route & Approximate Distance */}
      <div className="rounded-[10px] border border-line-subtle bg-surface-subtle px-3 py-2">
        <div className="flex items-center gap-1.5 text-[13.5px] font-extrabold text-ink">
          <span className="truncate">{originLabel}</span>
          <AppIcon name="chevronRight" size="xs" className="shrink-0 text-primary-text rtl:rotate-180" />
          <span className="truncate">{destLabel}</span>
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] font-semibold text-ink-muted">
          {isPrivateOrigin ? (
            <span className="inline-flex items-center gap-1 text-warning-strong">
              <AppIcon name="pinLocked" size="xs" />
              {t('search.mapFirst.privateOriginBadge')}
            </span>
          ) : hasDistance ? (
            <span dir="ltr" className="tabular-nums" title={t('search.mapFirst.approxDistanceHint')}>
              ~{formatNumeric(load.estimatedDistanceKm, lang, 0)} {t('search.card.distanceUnit')} ({t('search.mapFirst.approxShort')})
            </span>
          ) : null}
          {(load.cargoPhotoCount ?? 0) > 0 && (
            <span className="inline-flex items-center gap-1 text-primary-text tabular-nums">
              <AppIcon name="eye" size="xs" />
              {t('search.card.photosCountBadge', { count: load.cargoPhotoCount })}
            </span>
          )}
        </div>
      </div>

      {/* Row 3: Truck / Weight / Flags */}
      <div className="flex flex-wrap items-center gap-1.5 text-[11.5px] font-semibold text-ink-secondary">
        {load.truckType?.[lang] && (
          <span className="inline-flex items-center gap-1 rounded-full bg-surface-subtle px-2 py-0.5">
            <AppIcon name="truck" size="xs" className="text-ink-muted" />
            {load.truckType[lang]}
          </span>
        )}
        <span dir="ltr" className="rounded-full bg-surface-subtle px-2 py-0.5 tabular-nums">
          {formatNumeric(load.estimatedTotalWeightKg / 1000, lang, 1)} {t('search.mapFirst.tonUnit')}
        </span>
        {load.isRestrictedOrHazardous && (
          <span className="inline-flex items-center gap-1 rounded-full bg-danger-subtle px-2 py-0.5 text-[10.5px] font-bold text-danger-strong">
            <AppIcon name="alertTriangle" size="xs" />
            {t('search.card.restrictedHazmatBadge')}
          </span>
        )}
        {typeof load.requiredTempMinC === 'number' && (
          <span dir="ltr" className="rounded-full bg-info-soft px-2 py-0.5 text-[10.5px] font-bold text-info-strong tabular-nums">
            {load.requiredTempMinC}°C
          </span>
        )}
      </div>

      {/* Row 4: Price + Rate/Km + Pickup Date */}
      <div className="flex items-end justify-between gap-2 border-t border-line-subtle pt-2.5">
        <div className="min-w-0">
          {hasAmount ? (
            <>
              <p dir="ltr" className="truncate text-[15px] font-extrabold text-primary-text tabular-nums">
                {formatMoneyAmount(load.freightPriceAmount, load.loadCurrency, lang)}
              </p>
              {ratePerKm !== null && (
                <p dir="ltr" className="text-[10.5px] font-semibold text-ink-muted tabular-nums">
                  {formatNumeric(ratePerKm, lang, 1)} {load.loadCurrency}/{t('search.card.distanceUnit')}
                </p>
              )}
            </>
          ) : (
            <p className="text-[12px] font-bold text-copper">
              {t('search.card.openBiddingPrice')}
            </p>
          )}
        </div>
        <span dir="ltr" className="shrink-0 text-[10.5px] font-medium text-ink-muted tabular-nums">
          {formatUtcTimestamp(load.pickupWindowStartUtc, lang)}
        </span>
      </div>

      {/* Row 5: Two Clean Actions Only */}
      <div className="grid grid-cols-2 gap-2" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          onClick={() => onInspect(load)}
          className="partner-btn-press inline-flex min-h-[38px] cursor-pointer items-center justify-center gap-1.5 rounded-[10px] border border-primary-border bg-primary-soft px-2.5 text-[12px] font-bold text-primary-text hover:bg-primary/15"
        >
          <AppIcon name="fileText" size="xs" />
          <span>{t('search.card.inspectDetails')}</span>
        </button>
        {canSubmitBid ? (
          <button
            type="button"
            onClick={() => onBid(load)}
            className="partner-btn-press inline-flex min-h-[38px] cursor-pointer items-center justify-center gap-1.5 rounded-[10px] bg-primary px-2.5 text-[12px] font-bold text-on-accent hover:bg-primary-hover"
          >
            <AppIcon name="coins" size="xs" />
            <span>{t('details.submitBid')}</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => onInspect(load)}
            className="partner-btn-press inline-flex min-h-[38px] cursor-pointer items-center justify-center gap-1.5 rounded-[10px] bg-surface-subtle px-2.5 text-[12px] font-bold text-ink hover:bg-primary hover:text-on-accent"
          >
            <span>
              {load.pricingMode === 'FixedPriceInstantBook'
                ? t('search.mapFirst.bookOrInspect')
                : t('search.mapFirst.viewOffer')}
            </span>
          </button>
        )}
      </div>
    </article>
  );
}
