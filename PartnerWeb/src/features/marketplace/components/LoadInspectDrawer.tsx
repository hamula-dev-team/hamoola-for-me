import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { StatusBadge } from '../../../shared/components/ui/StatusBadge.tsx';
import {
  useEscapeLayer,
  useFocusRestore,
} from '../../../shared/keyboard/useEscapeLayer.ts';
import {
  parseLoadSnapshotPayload,
  type MarketplaceLoadSummaryDto,
  type SnapshotStopPayload,
} from '../types/marketplace.types.ts';
import {
  formatMoneyAmount,
  formatNumeric,
  formatUtcTimestamp,
  resolveSnapshotStopTitle,
  type UiLang,
} from '../utils/marketplaceFormatting.ts';

export interface LoadInspectDrawerProps {
  load: MarketplaceLoadSummaryDto | null;
  lang: UiLang;
  onClose: () => void;
  onBid?: (load: MarketplaceLoadSummaryDto) => void;
}

export function LoadInspectDrawer({
  load,
  lang,
  onClose,
  onBid,
}: LoadInspectDrawerProps) {
  const { t } = useTranslation('marketplace');
  const open = Boolean(load);

  useEscapeLayer({ active: open, onDismiss: onClose });
  useFocusRestore(open);

  const snapshot = useMemo(
    () => (load ? parseLoadSnapshotPayload(load.snapshotPayloadJson) : null),
    [load],
  );

  const orderedStops = useMemo<SnapshotStopPayload[]>(() => {
    if (!snapshot) return [];
    if (snapshot.stops.length > 0) {
      return [...snapshot.stops].sort(
        (a, b) => (a.sequenceOrder ?? 0) - (b.sequenceOrder ?? 0),
      );
    }
    const fallback: SnapshotStopPayload[] = [];
    if (snapshot.origin) fallback.push(snapshot.origin);
    if (snapshot.destination) fallback.push(snapshot.destination);
    return fallback;
  }, [snapshot]);

  if (!load) return null;

  const hasFixedAmount =
    typeof load.freightPriceAmount === 'number' &&
    Number.isFinite(load.freightPriceAmount);

  return (
    <div
      className="partner-backdrop-in fixed inset-0 z-50 flex justify-end bg-scrim backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label={t('drawer.title')}
      onClick={onClose}
    >
      <aside
        onClick={(e) => e.stopPropagation()}
        className="partner-drawer-panel flex h-full w-full max-w-2xl flex-col border-s border-line-subtle bg-surface shadow-2xl"
      >
        <header className="flex items-start justify-between gap-3 border-b border-line-subtle px-5 py-4">
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span
                dir="ltr"
                className="rounded-[8px] border border-line-subtle bg-surface-subtle px-2.5 py-1 font-mono text-[13px] font-bold text-ink"
              >
                {load.publicLoadNumber}
              </span>
              <StatusBadge
                label={t(`search.pricingModes.${load.pricingMode}`, {
                  defaultValue: load.pricingMode,
                })}
                tone={load.pricingMode === 'OpenBidding' ? 'info' : 'success'}
                showDot
              />
              <StatusBadge
                label={t(`search.audiences.${load.audience}`, {
                  defaultValue: load.audience,
                })}
                tone="neutral"
              />
            </div>
            <h2 className="text-[16.5px] font-bold text-ink">
              {t('drawer.title')}
            </h2>
          </div>

          <button
            type="button"
            autoFocus
            onClick={onClose}
            aria-label={t('drawer.close')}
            className="inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-[10px] text-ink-muted hover:bg-canvas hover:text-ink"
          >
            <AppIcon name="close" size="sm" />
          </button>
        </header>

        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
          <div className="flex items-start gap-2.5 rounded-[12px] border border-info-border bg-info-soft p-3 text-[12.5px] font-semibold text-info-strong">
            <AppIcon name="lock" size="sm" className="mt-0.5 shrink-0" />
            <span>{t('drawer.privacyNotice')}</span>
          </div>

          <section className="space-y-2.5">
            <h3 className="text-[13px] font-bold text-ink-secondary">
              {t('drawer.summaryHeading')}
            </h3>
            <div className="grid grid-cols-2 gap-3 rounded-[14px] border border-line-subtle bg-surface-subtle p-3.5 sm:grid-cols-3">
              <div>
                <p className="text-[11.5px] font-semibold text-ink-muted">
                  {t('search.filters.pricingMode')}
                </p>
                <p dir="ltr" className="mt-0.5 text-[14px] font-bold text-ink tabular-nums">
                  {hasFixedAmount
                    ? formatMoneyAmount(
                        load.freightPriceAmount,
                        load.loadCurrency,
                        lang,
                      )
                    : t('search.card.openBiddingPrice')}
                </p>
              </div>

              <div>
                <p className="text-[11.5px] font-semibold text-ink-muted">
                  {t('drawer.itemWeight')}
                </p>
                <p dir="ltr" className="mt-0.5 text-[14px] font-bold text-ink tabular-nums">
                  {formatNumeric(load.estimatedTotalWeightKg, lang, 0)}{' '}
                  {t('search.card.weightUnit')}
                </p>
              </div>

              <div>
                <p className="text-[11.5px] font-semibold text-ink-muted">
                  {t('search.card.stopsCount', { count: load.stopCount })}
                </p>
                <p dir="ltr" className="mt-0.5 text-[14px] font-bold text-ink tabular-nums">
                  {typeof load.estimatedDistanceKm === 'number'
                    ? `${formatNumeric(load.estimatedDistanceKm, lang, 0)} ${t('search.card.distanceUnit')}`
                    : '—'}
                </p>
              </div>

              <div className="col-span-2 sm:col-span-2">
                <p className="text-[11.5px] font-semibold text-ink-muted">
                  {t('search.card.pickupWindow')}
                </p>
                <p dir="ltr" className="mt-0.5 text-[13px] font-semibold text-ink tabular-nums">
                  {formatUtcTimestamp(load.pickupWindowStartUtc, lang)} —{' '}
                  {formatUtcTimestamp(load.pickupWindowEndUtc, lang)}
                </p>
              </div>

              <div>
                <p className="text-[11.5px] font-semibold text-ink-muted">
                  {t('search.card.publishedAt')}
                </p>
                <p dir="ltr" className="mt-0.5 text-[13px] font-semibold text-ink tabular-nums">
                  {formatUtcTimestamp(load.publishedAtUtc, lang)}
                </p>
              </div>
            </div>
          </section>

          <section className="space-y-2.5">
            <h3 className="text-[13px] font-bold text-ink-secondary">
              {t('drawer.routeHeading')}
            </h3>
            <ol className="space-y-2.5">
              {orderedStops.map((stop, index) => {
                const stopType = stop.locationType ?? (index === 0 ? 'Origin' : 'Destination');
                const stopTypeLabel = t(`drawer.stopTypes.${stopType}`, {
                  defaultValue: stopType,
                });
                return (
                  <li
                    key={`${stop.sequenceOrder ?? index}-${stopType}`}
                    className="flex items-start justify-between gap-3 rounded-[12px] border border-line-subtle bg-surface-subtle p-3"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="inline-flex h-6 min-w-[24px] items-center justify-center rounded-full bg-primary-soft px-1.5 text-[11.5px] font-bold text-primary-text tabular-nums">
                          {stop.sequenceOrder ?? index + 1}
                        </span>
                        <span className="text-[12px] font-bold text-ink-muted">
                          {stopTypeLabel}
                        </span>
                      </div>
                      <p className="text-[14px] font-bold text-ink">
                        {resolveSnapshotStopTitle(stop, lang)}
                      </p>
                    </div>

                    {typeof stop.latitude === 'number' &&
                      typeof stop.longitude === 'number' && (
                        <div className="shrink-0 text-end">
                          <span className="block text-[11px] font-medium text-ink-muted">
                            {t('drawer.coordinatesLabel')}
                          </span>
                          <span
                            dir="ltr"
                            className="font-mono text-[11.5px] font-semibold text-ink-secondary tabular-nums"
                          >
                            {stop.latitude.toFixed(4)},{' '}
                            {stop.longitude.toFixed(4)}
                          </span>
                        </div>
                      )}
                  </li>
                );
              })}
            </ol>
          </section>

          <section className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-[13px] font-bold text-ink-secondary">
                {t('drawer.itemsHeading')}
              </h3>
              {snapshot && snapshot.cargoPhotos.length > 0 && (
                <span className="rounded-full bg-canvas px-2.5 py-0.5 text-[11.5px] font-semibold text-ink-secondary">
                  {t('drawer.photosCount', {
                    count: snapshot.cargoPhotos.length,
                  })}
                </span>
              )}
            </div>

            {!snapshot || snapshot.items.length === 0 ? (
              <p className="rounded-[12px] border border-dashed border-line p-4 text-center text-[13px] text-ink-muted">
                {t('drawer.noItems')}
              </p>
            ) : (
              <ul className="space-y-2">
                {snapshot.items.map((item) => (
                  <li
                    key={item.itemOrder}
                    className="rounded-[12px] border border-line-subtle bg-surface-subtle p-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-[13.5px] font-bold text-ink">
                        {item.itemDescription}
                      </p>
                      <StatusBadge
                        label={
                          item.isStackable
                            ? t('drawer.stackableYes')
                            : t('drawer.stackableNo')
                        }
                        tone={item.isStackable ? 'success' : 'neutral'}
                      />
                    </div>
                    <div className="mt-2 flex flex-wrap gap-4 text-[12px] font-semibold text-ink-secondary">
                      <span>
                        {t('drawer.itemQuantity')}:{' '}
                        <span dir="ltr" className="tabular-nums">
                          {formatNumeric(item.quantity, lang, 0)}{' '}
                          {item.customPackagingUnitName ||
                            item.packagingUnitCode}
                        </span>
                      </span>
                      <span>
                        {t('drawer.itemWeight')}:{' '}
                        <span dir="ltr" className="tabular-nums">
                          {formatNumeric(item.totalItemWeightKg, lang, 1)}{' '}
                          {t('search.card.weightUnit')}
                        </span>
                      </span>
                      {typeof item.unitVolumeCbm === 'number' && (
                        <span>
                          {t('drawer.itemVolume')}:{' '}
                          <span dir="ltr" className="tabular-nums">
                            {formatNumeric(item.unitVolumeCbm, lang, 2)}{' '}
                            {t('drawer.volumeUnit')}
                          </span>
                        </span>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <footer className="flex flex-wrap items-center justify-end gap-2.5 border-t border-line-subtle bg-surface-subtle px-5 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="partner-btn-press inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-[12px] border border-line bg-surface px-5 text-[13.5px] font-bold text-ink hover:border-primary hover:text-primary-text"
          >
            {t('drawer.close')}
          </button>

          {load.pricingMode === 'OpenBidding' && onBid && (
            <button
              type="button"
              onClick={() => onBid(load)}
              className="partner-btn-press inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-[12px] bg-primary px-5 text-[13.5px] font-bold text-on-accent hover:bg-primary-hover"
            >
              <AppIcon name="coins" size="sm" />
              <span>{t('drawer.submitBid')}</span>
            </button>
          )}
        </footer>
      </aside>
    </div>
  );
}
