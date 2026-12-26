import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { mapApiErrorMessage } from '../../../shared/api/httpClient.ts';
import { FormFieldShell } from '../../../shared/components/form/FormFieldShell.tsx';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { CenteredModal } from '../../../shared/components/ui/CenteredModal.tsx';
import { SearchableSelect } from '../../../shared/components/ui/SearchableSelect.tsx';
import { StatusBadge } from '../../../shared/components/ui/StatusBadge.tsx';
import { geographyApi } from '../api/geographyApi.ts';
import type {
  AccessPointKind,
  LogisticsHubAccessPointDto,
} from '../types/geography.types.ts';

const ACCESS_POINT_KINDS: readonly AccessPointKind[] = [
  'MainGate',
  'CargoGate',
  'CustomsGate',
  'ReceivingDock',
  'Other',
];

export interface LogisticsHubAccessPointsSectionProps {
  hubId: string;
  defaultLatitude: number;
  defaultLongitude: number;
  onNotify: (tone: 'success' | 'error', message: string) => void;
}

/**
 * Embedded 1:N physical gates / access points panel rendered inside the Logistics Hub workspace.
 * Enforces explicit approval (NeedsReview -> Verified) and a single active primary gate.
 */
export function LogisticsHubAccessPointsSection({
  hubId,
  defaultLatitude,
  defaultLongitude,
  onNotify,
}: LogisticsHubAccessPointsSectionProps) {
  const { t, i18n } = useTranslation(['geography', 'common']);
  const isEn = i18n.language.startsWith('en');

  const [items, setItems] = useState<LogisticsHubAccessPointDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<LogisticsHubAccessPointDto | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [kind, setKind] = useState<AccessPointKind>('CargoGate');
  const [nameAr, setNameAr] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [latitude, setLatitude] = useState(String(defaultLatitude));
  const [longitude, setLongitude] = useState(String(defaultLongitude));
  const [isPrimary, setIsPrimary] = useState(false);
  const [notes, setNotes] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await geographyApi.listAccessPoints(hubId);
      setItems(data);
    } catch (err) {
      onNotify('error', mapApiErrorMessage(err, t));
    } finally {
      setLoading(false);
    }
  }, [hubId, onNotify, t]);

  useEffect(() => {
    void load();
  }, [load]);

  const openCreate = () => {
    setEditing(null);
    setKind('CargoGate');
    setNameAr('');
    setNameEn('');
    setLatitude(String(defaultLatitude));
    setLongitude(String(defaultLongitude));
    setIsPrimary(items.length === 0);
    setNotes('');
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = (item: LogisticsHubAccessPointDto) => {
    setEditing(item);
    setKind(item.accessPointKind);
    setNameAr(item.nameAr);
    setNameEn(item.nameEn);
    setLatitude(String(item.latitude));
    setLongitude(String(item.longitude));
    setIsPrimary(item.isPrimary);
    setNotes(item.truckAccessNotes ?? '');
    setFormError(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const lat = Number(latitude);
    const lng = Number(longitude);
    if (!nameAr.trim() || !nameEn.trim()) {
      setFormError(t('geography:validation.nameRequired'));
      return;
    }
    if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180) {
      setFormError(t('geography:validation.invalidCoordinates'));
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        accessPointKind: kind,
        nameAr: nameAr.trim(),
        nameEn: nameEn.trim(),
        latitude: lat,
        longitude: lng,
        isPrimary,
        truckAccessNotes: notes.trim() || null,
        rowVersion: editing?.rowVersion,
      };
      if (editing) {
        await geographyApi.updateAccessPoint(hubId, editing.accessPointId, payload);
      } else {
        await geographyApi.createAccessPoint(hubId, payload);
      }
      setModalOpen(false);
      onNotify('success', t('geography:accessPoints.saved'));
      await load();
    } catch (err) {
      setFormError(mapApiErrorMessage(err, t));
    } finally {
      setSubmitting(false);
    }
  };

  const handleSetPrimary = async (item: LogisticsHubAccessPointDto) => {
    setBusyId(item.accessPointId);
    try {
      await geographyApi.setPrimaryAccessPoint(hubId, item.accessPointId);
      await load();
    } catch (err) {
      onNotify('error', mapApiErrorMessage(err, t));
    } finally {
      setBusyId(null);
    }
  };

  const handleVerify = async (item: LogisticsHubAccessPointDto) => {
    setBusyId(item.accessPointId);
    try {
      await geographyApi.verifyAccessPoint(
        hubId,
        item.accessPointId,
        'Verified',
        null,
        item.rowVersion,
      );
      onNotify('success', t('geography:accessPoints.verified'));
      await load();
    } catch (err) {
      onNotify('error', mapApiErrorMessage(err, t));
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleActive = async (item: LogisticsHubAccessPointDto) => {
    setBusyId(item.accessPointId);
    try {
      await geographyApi.toggleAccessPointActive(
        hubId,
        item.accessPointId,
        !item.isActive,
        item.rowVersion,
      );
      await load();
    } catch (err) {
      onNotify('error', mapApiErrorMessage(err, t));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="admin-surface-card space-y-4 rounded-[16px] border border-line-subtle bg-surface p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-[16px] font-bold text-ink">
            {t('geography:accessPoints.title')}
          </h2>
          <p className="mt-1 text-[12.5px] text-ink-muted">
            {t('geography:accessPoints.subtitle')}
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="admin-btn-press inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-[10px] bg-primary px-3.5 text-[13px] font-bold text-on-accent hover:bg-primary-hover"
        >
          <AppIcon name="plus" size="xs" />
          <span>{t('geography:accessPoints.add')}</span>
        </button>
      </div>

      {loading ? (
        <div className="h-20 animate-pulse rounded-[12px] bg-line-subtle" />
      ) : items.length === 0 ? (
        <p className="rounded-[12px] border border-dashed border-line bg-surface-subtle p-4 text-center text-[13px] text-ink-muted">
          {t('geography:accessPoints.empty')}
        </p>
      ) : (
        <div className="admin-table-shell">
          <table className="admin-data-table min-w-[680px]">
            <thead>
              <tr>
                <th scope="col" className="col-start">{t('geography:accessPoints.nameAr')}</th>
                <th scope="col">{t('geography:accessPoints.kind')}</th>
                <th scope="col">{t('geography:columns.coordinates')}</th>
                <th scope="col">{t('geography:columns.status')}</th>
                <th scope="col" className="col-sticky-end">{t('geography:columns.actions')}</th>
              </tr>
            </thead>
            <tbody>
              {items.map((ap) => {
                const isBusy = busyId === ap.accessPointId;
                return (
                  <tr key={ap.accessPointId}>
                    <td className="col-start">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-ink">
                          {isEn ? ap.nameEn : ap.nameAr}
                        </span>
                        {ap.isPrimary && ap.isActive && (
                          <StatusBadge label={t('geography:accessPoints.primary')} tone="info" />
                        )}
                      </div>
                    </td>
                    <td>
                      {t(`geography:accessPoints.kinds.${ap.accessPointKind}`, {
                        defaultValue: ap.accessPointKind,
                      })}
                    </td>
                    <td dir="ltr" className="font-mono text-[12px] tabular-nums">
                      {`${ap.latitude.toFixed(5)}, ${ap.longitude.toFixed(5)}`}
                    </td>
                    <td>
                      <div className="flex flex-wrap items-center justify-center gap-1.5">
                        <StatusBadge
                          label={
                            ap.isActive
                              ? t('geography:badges.active')
                              : t('geography:badges.inactive')
                          }
                          tone={ap.isActive ? 'success' : 'neutral'}
                          showDot
                        />
                        {ap.verificationStatus === 'NeedsReview' && (
                          <StatusBadge
                            label={t('geography:badges.needsReview')}
                            tone="warning"
                          />
                        )}
                      </div>
                    </td>
                    <td className="col-sticky-end">
                      <div className="inline-flex flex-wrap items-center justify-end gap-1.5 whitespace-nowrap">
                        {ap.verificationStatus === 'NeedsReview' && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleVerify(ap)}
                            className="inline-flex min-h-[34px] cursor-pointer items-center rounded-[9px] border border-success-border bg-success-soft px-2.5 text-[12px] font-bold text-success-strong"
                          >
                            {t('geography:actions.approve')}
                          </button>
                        )}
                        {ap.isActive && !ap.isPrimary && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleSetPrimary(ap)}
                            className="inline-flex min-h-[34px] cursor-pointer items-center rounded-[9px] border border-primary-border bg-primary-soft/60 px-2.5 text-[12px] font-bold text-primary-text"
                          >
                            {t('geography:accessPoints.setPrimary')}
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleToggleActive(ap)}
                          className="inline-flex min-h-[34px] cursor-pointer items-center rounded-[9px] border border-line-subtle bg-surface px-2.5 text-[12px] font-semibold text-ink-secondary"
                        >
                          {ap.isActive
                            ? t('common:actions.deactivate')
                            : t('common:actions.activate')}
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => openEdit(ap)}
                          className="inline-flex min-h-[34px] cursor-pointer items-center gap-1 rounded-[9px] border border-line bg-surface px-2.5 text-[12px] font-bold text-ink"
                        >
                          <AppIcon name="edit" size="xs" />
                          <span>{t('common:actions.edit')}</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <CenteredModal
        open={modalOpen}
        size="lg"
        title={
          editing
            ? t('geography:accessPoints.edit')
            : t('geography:accessPoints.add')
        }
        closeAriaLabel={t('geography:drawer.closeAria')}
        onClose={() => setModalOpen(false)}
        footer={
          <div className="flex items-center justify-end gap-2.5">
            <button
              type="button"
              disabled={submitting}
              onClick={() => setModalOpen(false)}
              className="min-h-[40px] cursor-pointer rounded-[10px] border border-line bg-surface px-4 text-[13.5px] font-semibold text-ink"
            >
              {t('common:actions.cancel')}
            </button>
            <button
              type="submit"
              form="hub-access-point-form"
              disabled={submitting}
              className="min-h-[40px] cursor-pointer rounded-[10px] bg-primary px-5 text-[13.5px] font-bold text-on-accent hover:bg-primary-hover disabled:opacity-60"
            >
              {editing ? t('common:actions.save') : t('common:actions.create')}
            </button>
          </div>
        }
      >
        <form
          id="hub-access-point-form"
          noValidate
          onSubmit={(e) => void handleSubmit(e)}
          className="space-y-3"
        >
          {formError && (
            <div
              role="alert"
              className="rounded-[10px] border border-danger-border bg-danger-soft px-3 py-2 text-[12.5px] font-semibold text-danger-strong"
            >
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <FormFieldShell id="ap-name-ar" label={t('geography:accessPoints.nameAr')}>
              <input
                id="ap-name-ar"
                type="text"
                dir="rtl"
                value={nameAr}
                onChange={(e) => setNameAr(e.target.value)}
                className="admin-input px-3 text-[13.5px]"
              />
            </FormFieldShell>
            <FormFieldShell id="ap-name-en" label={t('geography:accessPoints.nameEn')}>
              <input
                id="ap-name-en"
                type="text"
                dir="ltr"
                value={nameEn}
                onChange={(e) => setNameEn(e.target.value)}
                className="admin-input px-3 text-[13.5px]"
              />
            </FormFieldShell>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <FormFieldShell id="ap-kind" label={t('geography:accessPoints.kind')}>
              <SearchableSelect
                id="ap-kind"
                value={kind}
                onValueChange={(v) => setKind(v as AccessPointKind)}
                className="admin-input px-3 text-[13.5px]"
              >
                {ACCESS_POINT_KINDS.map((k) => (
                  <option key={k} value={k}>
                    {t(`geography:accessPoints.kinds.${k}`)}
                  </option>
                ))}
              </SearchableSelect>
            </FormFieldShell>
            <FormFieldShell id="ap-lat" label={t('geography:accessPoints.latitude')}>
              <input
                id="ap-lat"
                type="number"
                step="0.000001"
                dir="ltr"
                value={latitude}
                onChange={(e) => setLatitude(e.target.value)}
                className="admin-input px-3 text-[13.5px] tabular-nums"
              />
            </FormFieldShell>
            <FormFieldShell id="ap-lng" label={t('geography:accessPoints.longitude')}>
              <input
                id="ap-lng"
                type="number"
                step="0.000001"
                dir="ltr"
                value={longitude}
                onChange={(e) => setLongitude(e.target.value)}
                className="admin-input px-3 text-[13.5px] tabular-nums"
              />
            </FormFieldShell>
          </div>

          <FormFieldShell id="ap-notes" label={t('geography:accessPoints.truckAccessNotes')}>
            <textarea
              id="ap-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="admin-input min-h-[68px] p-2.5 text-[13px]"
            />
          </FormFieldShell>

          <label className="inline-flex cursor-pointer items-center gap-2 text-[13px] font-semibold text-ink">
            <input
              type="checkbox"
              checked={isPrimary}
              onChange={(e) => setIsPrimary(e.target.checked)}
              className="h-4 w-4 accent-primary"
            />
            <span>{t('geography:accessPoints.setPrimary')}</span>
          </label>
        </form>
      </CenteredModal>
    </section>
  );
}
