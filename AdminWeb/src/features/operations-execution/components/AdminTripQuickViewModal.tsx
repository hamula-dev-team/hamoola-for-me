import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { CenteredModal } from '../../../shared/components/ui/CenteredModal.tsx';
import { StatusBadge } from '../../../shared/components/ui/StatusBadge.tsx';
import type { TripAssignmentSummaryDto } from '../types/execution.types.ts';

function formatCleanUtc(iso: string | null | undefined): string {
  if (!iso) return '—';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '—';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${dt.getFullYear()}/${pad(dt.getMonth() + 1)}/${pad(dt.getDate())} ${pad(dt.getHours())}:${pad(dt.getMinutes())}`;
}

function formatMoney(amount: number, currency: string): string {
  const decimals = currency === 'YER' ? 0 : 2;
  return `${amount.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: 2,
  })} ${currency}`;
}

export interface AdminTripQuickViewModalProps {
  trip: TripAssignmentSummaryDto | null;
  isEn: boolean;
  onClose: () => void;
}

export function AdminTripQuickViewModal({
  trip,
  isEn,
  onClose,
}: AdminTripQuickViewModalProps) {
  const { t } = useTranslation(['execution', 'common']);

  if (!trip) return null;

  const arrow = isEn ? '→' : '←';
  const origin = isEn ? trip.originDisplayEn : trip.originDisplayAr;
  const dest = isEn ? trip.destinationDisplayEn : trip.destinationDisplayAr;

  return (
    <CenteredModal
      open={Boolean(trip)}
      title={trip.publicLoadNumber}
      subtitle={origin || dest ? `${origin ?? '—'} ${arrow} ${dest ?? '—'}` : undefined}
      size="lg"
      closeAriaLabel={t('common:actions.close')}
      onClose={onClose}
      footer={
        <div className="flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[38px] cursor-pointer rounded-[10px] border border-line bg-surface px-4 text-[12.5px] font-bold text-ink hover:bg-surface-subtle"
          >
            {t('common:actions.close')}
          </button>
          <Link
            to={`/operations/loads-marketplace/${trip.loadId}?tab=execution`}
            onClick={onClose}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-[10px] bg-primary px-4 text-[12.5px] font-bold text-on-accent hover:bg-primary-hover"
          >
            <span>{t('execution:openLoad')}</span>
          </Link>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge
            tone={
              trip.executionStatus === 'Completed'
                ? 'success'
                : trip.executionStatus === 'PendingAssignment'
                  ? 'warning'
                  : 'info'
            }
            label={t(`execution:statuses.${trip.executionStatus}`, {
              defaultValue: trip.executionStatus,
            })}
          />
          {trip.hasActiveException && (
            <StatusBadge tone="danger" label={t('execution:activeExceptionBadge')} />
          )}
          {(trip.hasOpenDispute || trip.hasActiveReversal) && (
            <StatusBadge tone="warning" label={isEn ? 'Payout Hold' : 'تعليق صرف'} />
          )}
        </div>

        {trip.hasActiveException && trip.latestExceptionSummary && (
          <div className="flex items-start gap-2.5 rounded-[12px] border border-danger-border bg-danger-soft p-3.5 text-[13px] text-danger-strong">
            <AppIcon name="alertTriangle" size="sm" className="mt-0.5 shrink-0" />
            <div>
              <p className="font-extrabold">{t('execution:activeExceptionBadge')}</p>
              <p className="mt-0.5 leading-relaxed">{trip.latestExceptionSummary}</p>
            </div>
          </div>
        )}

        <dl className="grid gap-3 rounded-[14px] border border-line-subtle bg-surface-subtle p-4 text-[13px] sm:grid-cols-2">
          <div>
            <dt className="text-[11.5px] font-bold text-ink-muted">
              {isEn ? 'Shipper' : 'الشاحن'}
            </dt>
            <dd className="mt-0.5 font-bold text-ink">{trip.ownerDisplayName}</dd>
          </div>
          <div>
            <dt className="text-[11.5px] font-bold text-ink-muted">
              {isEn ? 'Carrier' : 'شريك النقل'}
            </dt>
            <dd className="mt-0.5 font-bold text-ink">{trip.providerDisplayName}</dd>
          </div>
          <div>
            <dt className="text-[11.5px] font-bold text-ink-muted">
              {isEn ? 'Driver & Plate' : 'السائق واللوحة'}
            </dt>
            <dd className="mt-0.5 flex flex-wrap items-center gap-1.5 font-bold text-ink">
              {trip.assignedDriverName ? (
                <>
                  <span>{trip.assignedDriverName}</span>
                  {trip.assignedVehiclePlate && (
                    <bdi dir="ltr" className="rounded bg-surface px-1.5 py-0.5 font-mono text-[12px] text-ink-secondary">
                      {trip.assignedVehiclePlate}
                    </bdi>
                  )}
                </>
              ) : (
                <span className="text-ink-muted">—</span>
              )}
            </dd>
          </div>
          <div>
            <dt className="text-[11.5px] font-bold text-ink-muted">
              {t('execution:cols.schedule', { defaultValue: isEn ? 'Pickup Window' : 'موعد التحميل' })}
            </dt>
            <dd className="mt-0.5 font-mono text-[12.5px] font-bold tabular-nums text-ink">
              <bdi dir="ltr">{formatCleanUtc(trip.pickupWindowStartUtc ?? trip.updatedAtUtc)}</bdi>
            </dd>
          </div>
          <div>
            <dt className="text-[11.5px] font-bold text-ink-muted">
              {t('execution:cols.payout')}
            </dt>
            <dd className="mt-0.5 font-mono text-[14px] font-extrabold tabular-nums text-primary-text">
              <bdi dir="ltr">{formatMoney(trip.estimatedNetPayoutAmount, trip.currencyCode)}</bdi>
            </dd>
          </div>
        </dl>
      </div>
    </CenteredModal>
  );
}
