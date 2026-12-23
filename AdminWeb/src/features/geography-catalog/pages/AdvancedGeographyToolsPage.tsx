import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { AdminShell } from '../../../shared/components/layout/AdminShell.tsx';
import { ToastBanner } from '../../../shared/components/ui/ToastBanner.tsx';
import { useToastNotifications } from '../../../shared/hooks/useToastNotifications.ts';
import { mapApiErrorMessage } from '../../../shared/api/httpClient.ts';
import { geographyApi } from '../api/geographyApi.ts';
import { MapsBoundariesCenterPanel } from '../components/MapsBoundariesCenterPanel.tsx';
import type { CountryDto } from '../types/geography.types.ts';

/**
 * Independent SuperAdmin Governance workspace for official boundary draft fetching,
 * visual GeoJSON diff comparison, version rollbacks, and provider licensing.
 * Intentionally separated from daily Geographic Directory & Readiness management.
 */
export function AdvancedGeographyToolsPage() {
  const { t } = useTranslation(['geography', 'common']);
  const { toasts, pushToast, dismissToast, pauseToast, resumeToast } =
    useToastNotifications();
  const [countries, setCountries] = useState<CountryDto[]>([]);
  const [syncVersionLabel, setSyncVersionLabel] = useState<string | undefined>();

  const translateError = useCallback(
    (err: unknown) => mapApiErrorMessage(err, t),
    [t],
  );

  const loadContext = useCallback(async () => {
    try {
      const [countryList, versions] = await Promise.all([
        geographyApi.listCountries(),
        geographyApi.getVersions(),
      ]);
      setCountries(countryList);
      if (typeof versions.COUNTRIES === 'number') {
        setSyncVersionLabel(`${t('geography:syncLabel')}: v${versions.COUNTRIES}`);
      }
    } catch (err) {
      pushToast('error', translateError(err));
    }
  }, [pushToast, t, translateError]);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const [countryList, versions] = await Promise.all([
          geographyApi.listCountries(),
          geographyApi.getVersions(),
        ]);
        if (!active) return;
        setCountries(countryList);
        if (typeof versions.COUNTRIES === 'number') {
          setSyncVersionLabel(`${t('geography:syncLabel')}: v${versions.COUNTRIES}`);
        }
      } catch (err) {
        if (active) pushToast('error', translateError(err));
      }
    })();
    return () => {
      active = false;
    };
  }, [pushToast, t, translateError]);

  return (
    <AdminShell
      breadcrumb={[
        t('common:nav.groups.governance'),
        t('geography:mapsCenter.pageTitle'),
      ]}
      allowedRoles={['SuperAdmin']}
      syncVersionLabel={syncVersionLabel}
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-[24px] font-bold tracking-tight text-ink sm:text-[26px]">
              {t('geography:mapsCenter.title')}
            </h1>
            <p className="mt-1 text-[13px] text-ink-muted">
              {t('geography:mapsCenter.subtitle')}
            </p>
          </div>

          <Link
            to="/catalogs/geography"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-[12px] border border-line bg-surface px-4 text-[13px] font-bold text-ink transition-colors hover:border-primary hover:text-primary-text"
          >
            <AppIcon name="mapPin" size="xs" />
            <span>{t('geography:mapsCenter.backToDirectory')}</span>
          </Link>
        </div>

        <div className="flex items-start gap-2.5 rounded-[14px] border border-primary-border/60 bg-primary-soft/50 px-4 py-3 text-[12.5px] font-semibold text-primary-deep">
          <AppIcon name="shieldCheck" size="sm" className="mt-0.5 shrink-0" />
          <span>{t('geography:mapsCenter.protectionBanner')}</span>
        </div>

        <MapsBoundariesCenterPanel
          countries={countries}
          mapError={translateError}
          onToast={pushToast}
          onCatalogMutated={loadContext}
        />
      </div>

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
