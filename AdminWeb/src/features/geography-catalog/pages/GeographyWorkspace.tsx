import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { mapApiErrorMessage } from '../../../shared/api/httpClient.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { AdminShell } from '../../../shared/components/layout/AdminShell.tsx';
import { ConfirmDialog } from '../../../shared/components/ui/ConfirmDialog.tsx';
import { useSaveShortcut } from '../../../shared/keyboard/usePortalShortcuts.ts';
import { ToastBanner } from '../../../shared/components/ui/ToastBanner.tsx';
import { useToastNotifications } from '../../../shared/hooks/useToastNotifications.ts';
import { GeographyFormBody } from '../components/GeographyFormDrawer.tsx';
import { LogisticsHubAccessPointsSection } from '../components/LogisticsHubAccessPointsSection.tsx';
import type { LogisticsHubDto } from '../types/geography.types.ts';
import { saveGeographyDrawerEntity } from '../services/geographyMutationService.ts';
import { loadGeographyWorkspace, type GeographyWorkspaceRequest } from '../utils/geographyWorkspace.ts';

type WorkspaceData = Awaited<ReturnType<typeof loadGeographyWorkspace>>;
interface Props {
  request: GeographyWorkspaceRequest;
  exitUrl: string;
  onSaved: (warning?: string | null) => void;
}

const titleKeys = {
  cities: ['drawer.createCity', 'drawer.editCity'],
  districts: ['drawer.createDistrict', 'drawer.editDistrict'],
  'logistics-hubs': ['drawer.createHub', 'drawer.editHub'],
} as const;

/** Full-page editing surface for spatial work. Catalog and boundary permissions remain unchanged. */
export function GeographyWorkspace({ request, exitUrl, onSaved }: Props) {
  const { t, i18n } = useTranslation(['geography', 'common']);
  const navigate = useNavigate();
  const { toasts, pushToast, dismissToast, pauseToast, resumeToast } = useToastNotifications();
  const [data, setData] = useState<WorkspaceData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const [dirty, setDirty] = useState(false);
  const dirtyRef = useRef(false);
  const [confirmExit, setConfirmExit] = useState(false);
  const exit = () => { dirtyRef.current = false; navigate(exitUrl, { replace: true }); };

  useEffect(() => {
    let active = true;
    void loadGeographyWorkspace(request).then((result) => {
      if (active) setData(result);
    }).catch((err: unknown) => {
      if (active) setError(err instanceof Error && err.message === 'Invalid workspace'
        ? t('workspace.invalid') : mapApiErrorMessage(err, t));
    });
    return () => { active = false; };
  }, [request, attempt, t]);

  const canNavigate = useCallback(() => {
    if (submittingRef.current) return false;
    if (!dirtyRef.current) return true;
    if (!window.confirm(t('confirm.unsavedDescription'))) return false;
    dirtyRef.current = false;
    return true;
  }, [t]);

  useEffect(() => {
    const currentUrl = window.location.pathname + window.location.search;
    const beforeUnload = (event: BeforeUnloadEvent) => {
      if (dirtyRef.current || submittingRef.current) { event.preventDefault(); event.returnValue = ''; }
    };
    const onLink = (event: MouseEvent) => {
      const target = event.target instanceof Element ? event.target.closest('a[href]') : null;
      if (!(target instanceof HTMLAnchorElement) || target.target === '_blank' || event.ctrlKey || event.metaKey
        || event.shiftKey || event.altKey || target.href === window.location.href) return;
      if (!canNavigate()) { event.preventDefault(); event.stopPropagation(); }
    };
    const onPop = () => {
      if ((!dirtyRef.current && !submittingRef.current) || window.location.pathname + window.location.search === currentUrl) return;
      if (!canNavigate()) navigate(currentUrl, { replace: true });
    };
    window.addEventListener('beforeunload', beforeUnload);
    document.addEventListener('click', onLink, true);
    window.addEventListener('popstate', onPop);
    return () => {
      window.removeEventListener('beforeunload', beforeUnload);
      document.removeEventListener('click', onLink, true);
      window.removeEventListener('popstate', onPop);
    };
  }, [canNavigate, navigate]);

  useSaveShortcut(Boolean(data) && !submitting, () => {
    (document.getElementById('geography-entity-form') as HTMLFormElement | null)?.requestSubmit();
  });

  const name = data?.editingItem ? (i18n.language.startsWith('en') ? data.editingItem.nameEn : data.editingItem.nameAr) : '';
  const title = t(titleKeys[request.level][request.editId ? 1 : 0], { name });
  const save: NonNullable<Parameters<typeof GeographyFormBody>[0]['onSubmit']> = async (result) => {
    if (!data || submittingRef.current) return;
    submittingRef.current = true;
    setSubmitting(true);
    setServerError(null);
    try {
      const outcome = await saveGeographyDrawerEntity({ result, editingItem: data.editingItem, promotingSuggestion: data.suggestion });
      dirtyRef.current = false;
      onSaved(outcome.spatialWarning);
      navigate(exitUrl, { replace: true });
    } catch (err) {
      setServerError(mapApiErrorMessage(err, t));
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  return (
    <AdminShell breadcrumb={[t('breadcrumbSection'), t('common:nav.items.geography'), title]}
      allowedRoles={['SuperAdmin', 'Admin']} wideWorkspace onBeforeNavigate={canNavigate}>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <button type="button" disabled={submitting} onClick={() => dirtyRef.current ? setConfirmExit(true) : exit()}
              className="mb-2 inline-flex items-center gap-1.5 text-[13px] font-semibold text-primary-text">
              <AppIcon name="chevronRight" size="xs" flipInRtl />{t('workspace.back')}
            </button>
            <h1 className="text-[24px] font-bold tracking-tight text-ink sm:text-[28px]">{title}</h1>
          </div>
          {data && <div className="flex flex-wrap items-center gap-2">
            <button type="button" disabled={submitting} onClick={() => dirtyRef.current ? setConfirmExit(true) : exit()}
              className="min-h-[44px] rounded-[12px] border border-line bg-surface px-4 text-[14px] font-semibold text-ink">{t('common:actions.cancel')}</button>
            <button type="submit" form="geography-entity-form" disabled={submitting}
              className="admin-btn-press min-h-[44px] rounded-[12px] bg-primary px-5 text-[14px] font-bold text-on-accent disabled:opacity-60">
              {t(request.editId ? 'common:actions.save' : 'common:actions.create')}
            </button>
          </div>}
        </div>
        {error ? <div role="alert" className="space-y-3 rounded-[16px] border border-danger-border bg-danger-soft p-4 text-danger-strong">
          <p>{error}</p><button type="button" onClick={() => { setError(null); setAttempt((n) => n + 1); }}
            className="font-bold underline">{t('workspace.retry')}</button>
        </div> : !data ? <p role="status" className="text-ink-muted">{t('workspace.loading')}</p> : <>
          {dirty && <p className="text-[13px] font-semibold text-notice-strong">{t('confirm.unsavedTitle')}</p>}
          <GeographyFormBody open workspace level={request.level} editingItem={data.editingItem}
            parentCountry={data.country} parentCountryId={data.country.countryId} parentRegion={data.region}
            parentRegionId={data.region?.regionId ?? null} parentCity={data.city}
            availableCitiesInRegion={data.countryCities} countryRegions={data.countryRegions}
            countryCities={data.countryCities} countryHubs={data.countryHubs}
            prefillName={data.suggestion?.enteredName ?? null} prefillLat={data.suggestion?.sampleLatitude ?? null}
            prefillLng={data.suggestion?.sampleLongitude ?? null}
            suggestionLandmark={data.suggestion?.sampleLandmark ?? null}
            suggestionPendingParentCityName={data.suggestion?.pendingParentCityName ?? null}
            neighborOverviewItems={
              request.level === 'districts'
                ? data.districts
                    .filter((d) => !d.isOtherOption && d.centerLatitude !== null && d.centerLongitude !== null)
                    .map((d) => ({
                      id: d.districtId,
                      nameAr: d.nameAr,
                      nameEn: d.nameEn,
                      lat: d.centerLatitude,
                      lng: d.centerLongitude,
                      radiusKm: d.geofenceRadiusKm ?? 3,
                    }))
                : undefined
            }
            nextSortOrder={data.nextSortOrder}
            submitting={submitting} serverError={serverError} onDirtyChange={(value) => { dirtyRef.current = value; setDirty(value); }}
            onClose={() => setConfirmExit(true)} onSubmit={save} />
          {request.level === 'logistics-hubs' && data.editingItem && 'hubId' in data.editingItem && (
            <LogisticsHubAccessPointsSection
              hubId={(data.editingItem as LogisticsHubDto).hubId}
              defaultLatitude={(data.editingItem as LogisticsHubDto).centerLatitude}
              defaultLongitude={(data.editingItem as LogisticsHubDto).centerLongitude}
              onNotify={(tone, msg) => pushToast(tone, msg)}
            />
          )}
        </>}
      </div>
      <ConfirmDialog open={confirmExit} title={t('confirm.unsavedTitle')} description={t('confirm.unsavedDescription')}
        confirmLabel={t('common:actions.discard')} cancelLabel={t('common:actions.keepEditing')}
        onCancel={() => setConfirmExit(false)} onConfirm={exit} />
      <ToastBanner
        toasts={toasts}
        dismissAriaLabel={t('common:actions.close')}
        onDismiss={dismissToast}
        onPause={pauseToast}
        onResume={resumeToast}
      />
    </AdminShell>
  );
}
