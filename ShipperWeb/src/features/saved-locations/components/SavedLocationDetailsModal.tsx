import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { CenteredModal } from '../../../shared/components/ui/CenteredModal.tsx';
import { StatusBadge } from '../../../shared/components/ui/StatusBadge.tsx';
import type { SavedLocationDto } from '../types/savedLocations.types.ts';
import {
  formatSavedLocationDate,
  resolveSavedLocationAccessPointLabel,
  resolveSavedLocationAreaLabel,
  resolveSavedLocationContactParts,
  resolveSavedLocationDistrictLabel,
  type SavedLocationGeoLookups,
} from '../utils/savedLocationDisplay.ts';

export interface SavedLocationDetailsModalProps {
  item: SavedLocationDto | null;
  lang: 'ar' | 'en';
  lookups: SavedLocationGeoLookups;
  isArchived: boolean;
  saving: boolean;
  onClose: () => void;
  onEdit: (item: SavedLocationDto) => void;
  onArchive: (item: SavedLocationDto) => void;
  onRestore: (item: SavedLocationDto) => void;
  onQuickPin: (
    item: SavedLocationDto,
    patch: {
      isFavorite?: boolean;
      isDefaultPickup?: boolean;
      isDefaultDropoff?: boolean;
    },
  ) => void;
}

export function SavedLocationDetailsModal({
  item,
  lang,
  lookups,
  isArchived,
  saving,
  onClose,
  onEdit,
  onArchive,
  onRestore,
  onQuickPin,
}: SavedLocationDetailsModalProps) {
  const { t } = useTranslation(['savedLocations', 'common']);

  if (!item) return null;

  const areaPath = resolveSavedLocationAreaLabel(item, lookups, lang);
  const districtLabel = resolveSavedLocationDistrictLabel(item, lookups, lang);
  const accessPointLabel = resolveSavedLocationAccessPointLabel(
    item,
    lookups,
    lang,
  );
  const contact = resolveSavedLocationContactParts(item);
  const hasExactPin =
    item.latitude !== null &&
    item.longitude !== null &&
    (!item.coordinatePrecision || item.coordinatePrecision === 'ExactPin');
  const hasApproxCoords =
    item.latitude !== null && item.longitude !== null && !hasExactPin;
  const lastUsed = formatSavedLocationDate(item.lastUsedAtUtc, lang);
  const hoursText = item.is24Hours
    ? t('savedLocations:badges.hours24')
    : item.operatingHoursSummary?.trim() || null;

  return (
    <CenteredModal
      open={Boolean(item)}
      title={item.label}
      subtitle={item.facilityName || undefined}
      size="lg"
      closeAriaLabel={t('common:actions.close')}
      onClose={onClose}
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {!isArchived && (
              <>
                {item.locationRole !== 'Dropoff' && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() =>
                      onQuickPin(item, {
                        isDefaultPickup: !item.isDefaultPickup,
                      })
                    }
                    className={`min-h-[38px] cursor-pointer rounded-[10px] border px-3 text-[12px] font-bold transition disabled:opacity-60 ${
                      item.isDefaultPickup
                        ? 'border-success-border bg-success-soft text-success-strong'
                        : 'border-line bg-surface text-ink-secondary hover:border-primary hover:text-primary-text'
                    }`}
                  >
                    {item.isDefaultPickup
                      ? t('savedLocations:actions.clearDefaultPickup')
                      : t('savedLocations:actions.setDefaultPickup')}
                  </button>
                )}
                {item.locationRole !== 'Pickup' && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() =>
                      onQuickPin(item, {
                        isDefaultDropoff: !item.isDefaultDropoff,
                      })
                    }
                    className={`min-h-[38px] cursor-pointer rounded-[10px] border px-3 text-[12px] font-bold transition disabled:opacity-60 ${
                      item.isDefaultDropoff
                        ? 'border-warning-border bg-warning-soft text-warning-strong'
                        : 'border-line bg-surface text-ink-secondary hover:border-primary hover:text-primary-text'
                    }`}
                  >
                    {item.isDefaultDropoff
                      ? t('savedLocations:actions.clearDefaultDropoff')
                      : t('savedLocations:actions.setDefaultDropoff')}
                  </button>
                )}
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isArchived ? (
              <>
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[38px] cursor-pointer rounded-[10px] border border-line bg-surface px-4 text-[12.5px] font-bold text-ink hover:bg-surface-subtle"
                >
                  {t('common:actions.close')}
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => onRestore(item)}
                  className="min-h-[38px] cursor-pointer rounded-[10px] bg-primary px-4 text-[12.5px] font-bold text-on-accent hover:bg-primary-hover disabled:opacity-60"
                >
                  {t('savedLocations:actions.restore')}
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => onArchive(item)}
                  className="min-h-[38px] cursor-pointer rounded-[10px] border border-danger-border bg-danger-subtle px-3.5 text-[12.5px] font-bold text-danger-strong hover:bg-danger-soft"
                >
                  {t('savedLocations:actions.archive')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onEdit(item);
                  }}
                  className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-[10px] bg-primary px-4 text-[12.5px] font-bold text-on-accent hover:bg-primary-hover"
                >
                  <AppIcon name="edit" size="xs" />
                  <span>{t('savedLocations:actions.edit')}</span>
                </button>
              </>
            )}
          </div>
        </div>
      }
    >
      <div className="space-y-5">
        {/* Status & Usage Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge
              tone="info"
              label={t(`savedLocations:roles.${item.locationRole}`)}
            />
            {isArchived && (
              <StatusBadge
                tone="neutral"
                label={t('savedLocations:badges.archived')}
              />
            )}
            {!isArchived && item.isFavorite && (
              <StatusBadge
                tone="warning"
                label={`★ ${t('savedLocations:badges.favorite')}`}
              />
            )}
            {!isArchived && item.isDefaultPickup && (
              <StatusBadge
                tone="success"
                label={t('savedLocations:badges.defaultPickup')}
              />
            )}
            {!isArchived && item.isDefaultDropoff && (
              <StatusBadge
                tone="warning"
                label={t('savedLocations:badges.defaultDropoff')}
              />
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3 text-[12px] font-semibold text-ink-muted">
            <span className="tabular-nums">
              {t('savedLocations:badges.usageCount', {
                count: item.usageCount,
              })}
            </span>
            {lastUsed && (
              <span>
                {t('savedLocations:badges.lastUsed', { date: lastUsed })}
              </span>
            )}
          </div>
        </div>

        {/* Location & Address */}
        <section className="space-y-3 rounded-[14px] border border-line-subtle bg-surface-subtle p-4">
          <div className="flex items-center gap-2 text-[13px] font-extrabold text-ink">
            <AppIcon name="mapPin" size="sm" className="text-danger" />
            <h3>{t('savedLocations:details.locationSection')}</h3>
          </div>

          <dl className="grid gap-3 text-[13px] sm:grid-cols-2">
            <DetailField
              label={t('savedLocations:details.areaPath')}
              value={areaPath}
            />
            {districtLabel && (
              <DetailField
                label={t('savedLocations:details.district')}
                value={districtLabel}
              />
            )}
            {accessPointLabel && (
              <DetailField
                label={t('savedLocations:details.accessPoint')}
                value={accessPointLabel}
              />
            )}
            {item.addressLine && (
              <DetailField
                label={t('savedLocations:details.addressLine')}
                value={item.addressLine}
                fullWidth
              />
            )}
            {item.locationLandmarkNotes && (
              <DetailField
                label={t('savedLocations:details.landmark')}
                value={item.locationLandmarkNotes}
                fullWidth
              />
            )}
            <div className="sm:col-span-2">
              <dt className="text-[11.5px] font-bold text-ink-muted">
                {t('savedLocations:details.exactPinLabel')}
              </dt>
              <dd className="mt-1 flex flex-wrap items-center gap-2 text-[12.5px] text-ink-secondary">
                {hasExactPin ? (
                  <>
                    <span className="inline-flex items-center gap-1 rounded-full border border-danger-border bg-danger-soft px-2.5 py-0.5 text-[11.5px] font-bold text-danger-strong">
                      <AppIcon name="pinLocked" size="xs" />
                      <span>{t('savedLocations:badges.exactPinPrivate')}</span>
                    </span>
                    <bdi
                      dir="ltr"
                      className="font-mono text-[12px] text-ink tabular-nums"
                    >
                      ({item.latitude!.toFixed(5)}, {item.longitude!.toFixed(5)})
                    </bdi>
                  </>
                ) : hasApproxCoords ? (
                  <>
                    <span className="inline-flex items-center gap-1 rounded-full border border-warning-border bg-notice-soft px-2.5 py-0.5 text-[11.5px] font-bold text-warning-strong">
                      <AppIcon name="mapPin" size="xs" />
                      <span>
                        {t(
                          item.coordinatePrecision === 'HubCenter'
                            ? 'savedLocations:badges.precision.HubCenter'
                            : 'savedLocations:badges.precision.CityCenterApprox',
                        )}
                      </span>
                    </span>
                    <bdi
                      dir="ltr"
                      className="font-mono text-[12px] text-ink tabular-nums"
                    >
                      ({item.latitude!.toFixed(5)}, {item.longitude!.toFixed(5)})
                    </bdi>
                  </>
                ) : (
                  <span>{t('savedLocations:details.noPin')}</span>
                )}
              </dd>
            </div>
          </dl>
        </section>

        {/* Operations & Contact */}
        <section className="space-y-3 rounded-[14px] border border-line-subtle bg-surface-subtle p-4">
          <div className="flex items-center gap-2 text-[13px] font-extrabold text-ink">
            <AppIcon name="clock" size="sm" className="text-primary-text" />
            <h3>{t('savedLocations:details.operationsSection')}</h3>
          </div>

          <dl className="grid gap-3 text-[13px] sm:grid-cols-2">
            <DetailField
              label={t('savedLocations:details.hours')}
              value={
                hoursText ? (
                  <bdi dir={item.is24Hours ? undefined : 'ltr'} className="tabular-nums">
                    {hoursText}
                  </bdi>
                ) : (
                  t('savedLocations:details.notSpecified')
                )
              }
            />
            <DetailField
              label={t('savedLocations:details.appointmentMode')}
              value={t(`savedLocations:appointmentModes.${item.appointmentMode}`)}
            />
            <DetailField
              label={t('savedLocations:details.contactName')}
              value={contact.name ?? t('savedLocations:details.notSpecified')}
            />
            <DetailField
              label={t('savedLocations:details.contactPhone')}
              value={
                contact.phone ? (
                  <a
                    href={`tel:${contact.phone}`}
                    className="inline-flex items-center gap-1.5 font-mono text-primary-text hover:underline tabular-nums"
                  >
                    <AppIcon name="phone" size="xs" />
                    <bdi dir="ltr">{contact.phone}</bdi>
                  </a>
                ) : (
                  t('savedLocations:details.notSpecified')
                )
              }
            />
          </dl>
        </section>

        {/* Gate Capabilities & Instructions */}
        {(item.gateTags.length > 0 || item.gateInstructions) && (
          <section className="space-y-3 rounded-[14px] border border-line-subtle bg-surface-subtle p-4">
            <div className="flex items-center gap-2 text-[13px] font-extrabold text-ink">
              <AppIcon
                name="shieldCheck"
                size="sm"
                className="text-primary-text"
              />
              <h3>{t('savedLocations:details.gateSection')}</h3>
            </div>

            {item.gateTags.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {item.gateTags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-full border border-line bg-surface px-2.5 py-1 text-[12px] font-bold text-ink-secondary"
                  >
                    {t(`savedLocations:gateTags.${tag}`, {
                      defaultValue: tag,
                    })}
                  </span>
                ))}
              </div>
            )}

            {item.gateInstructions && (
              <p className="text-[13px] leading-relaxed whitespace-pre-line text-ink-secondary">
                {item.gateInstructions}
              </p>
            )}
          </section>
        )}
      </div>
    </CenteredModal>
  );
}

function DetailField({
  label,
  value,
  fullWidth = false,
}: {
  label: string;
  value: React.ReactNode;
  fullWidth?: boolean;
}) {
  return (
    <div className={fullWidth ? 'sm:col-span-2' : undefined}>
      <dt className="text-[11.5px] font-bold text-ink-muted">{label}</dt>
      <dd className="mt-0.5 leading-relaxed font-semibold text-ink">{value}</dd>
    </div>
  );
}
