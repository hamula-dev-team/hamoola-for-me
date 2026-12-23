import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ShipperApiError } from '../../../shared/api/httpClient.ts';
import { useShipperSession } from '../../../shared/auth/shipperSessionContext.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { ShipperShell } from '../../../shared/components/layout/ShipperShell.tsx';
import { EmptyState } from '../../../shared/components/ui/EmptyState.tsx';
import { StatusBadge } from '../../../shared/components/ui/StatusBadge.tsx';
import { ToastBanner } from '../../../shared/components/ui/ToastBanner.tsx';
import {
  type ToastTone,
  useToastNotifications,
} from '../../../shared/hooks/useToastNotifications.ts';
import { loadShipperCatalogBundle } from '../api/publicCatalogsApi.ts';
import { shipperLoadsApi } from '../api/shipperLoadsApi.ts';
import type {
  LoadListItemDto,
  ShipperCatalogBundle,
} from '../types/loads.types.ts';
import { resolveStopDisplayLabel } from '../utils/draftMappers.ts';

export function ActiveLoadsPage() {
  const { i18n, t } = useTranslation(['loads', 'common']);
  const lang = i18n.language === 'en' ? 'en' : 'ar';
  const navigate = useNavigate();
  const location = useLocation();
  const { actorUserId, ownerAccountId } = useShipperSession();

  const [catalogs, setCatalogs] = useState<ShipperCatalogBundle | null>(null);
  const [items, setItems] = useState<LoadListItemDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const { toasts, pushToast, dismissToast, pauseToast, resumeToast } =
    useToastNotifications();

  useEffect(() => {
    const navState = location.state as {
      toast?: { tone: ToastTone; message: string };
    } | null;
    if (navState?.toast?.message) {
      pushToast(navState.toast.tone ?? 'success', navState.toast.message);
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [location.pathname, location.state, navigate, pushToast]);

  const fetchPublished = useCallback(
    async (withSpinner = false) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      if (withSpinner) {
        setLoading(true);
      }
      try {
        const [bundle, res] = await Promise.all([
          loadShipperCatalogBundle().catch(() => null),
          shipperLoadsApi.list(
            { status: 'Published,Suspended', sortBy: 'updatedDesc', page: 1, pageSize: 20 },
            { actorUserId, ownerAccountId },
            controller.signal,
          ),
        ]);
        if (controller.signal.aborted) return;
        setCatalogs(bundle);
        setItems(res.items);
        setLoadFailed(false);
      } catch (err) {
        if ((err as Error).name === 'AbortError' || controller.signal.aborted) {
          return;
        }
        const msg =
          err instanceof ShipperApiError && err.kind === 'apiUnavailable'
            ? t('common:errors.apiUnavailable')
            : err instanceof ShipperApiError && err.message
              ? err.message
              : t('common:errors.serverError');
        if (items.length === 0) {
          setLoadFailed(true);
        } else {
          pushToast('error', msg);
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    },
    [actorUserId, items.length, ownerAccountId, pushToast, t],
  );

  useEffect(() => {
    const controller = new AbortController();
    abortRef.current = controller;
    void (async () => {
      try {
        const [bundle, res] = await Promise.all([
          loadShipperCatalogBundle().catch(() => null),
          shipperLoadsApi.list(
            { status: 'Published,Suspended', sortBy: 'updatedDesc', page: 1, pageSize: 20 },
            { actorUserId, ownerAccountId },
            controller.signal,
          ),
        ]);
        if (controller.signal.aborted) return;
        setCatalogs(bundle);
        setItems(res.items);
        setLoadFailed(false);
      } catch (err) {
        if ((err as Error).name === 'AbortError' || controller.signal.aborted) {
          return;
        }
        setLoadFailed(true);
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    })();
    return () => {
      controller.abort();
    };
  }, [actorUserId, ownerAccountId]);

  return (
    <ShipperShell
      breadcrumb={[
        t('common:nav.groups.loads'),
        t('loads:page.activeLoadsTitle'),
      ]}
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-[22px] font-bold tracking-tight text-ink">
              {t('loads:page.activeLoadsTitle')}
            </h1>
            <p className="mt-0.5 text-[13.5px] text-ink-muted">
              {t('loads:page.activeLoadsSubtitle')}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void fetchPublished(true)}
            className="shipper-btn-press inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-[12px] border border-line bg-surface px-4 text-[13.5px] font-bold text-ink hover:border-primary"
          >
            <AppIcon name="refresh" size="sm" />
            <span>{t('common:actions.refresh')}</span>
          </button>
        </div>

        {!loading && loadFailed ? (
          <EmptyState
            icon="alertTriangle"
            title={t('common:errors.apiUnavailable')}
            description={t('common:errors.serverError')}
            actionLabel={t('common:actions.retry')}
            onAction={() => void fetchPublished(true)}
          />
        ) : !loading && items.length === 0 ? (
          <EmptyState
            icon="truck"
            title={t('loads:empty.activeTitle')}
            description={t('loads:empty.activeDesc')}
            actionLabel={t('common:nav.items.drafts')}
            onAction={() => navigate('/loads/drafts')}
          />
        ) : (
          <div className="shipper-surface-card overflow-hidden rounded-[16px] border border-line-subtle bg-surface">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] border-collapse text-start">
                <thead>
                  <tr className="border-b border-line-subtle bg-surface-subtle text-[12px] font-bold text-ink-muted">
                    <th className="px-4 py-3 text-start">{t('loads:table.activeLoadNumber')}</th>
                    <th className="px-4 py-3 text-start">{t('loads:table.route')}</th>
                    <th className="px-4 py-3 text-start">{t('loads:table.cargo')}</th>
                    <th className="px-4 py-3 text-start">{t('loads:table.pricing')}</th>
                    <th className="px-4 py-3 text-start">{t('loads:table.status')}</th>
                    <th className="px-4 py-3 text-end">{t('loads:table.actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line-subtle text-[13.5px]">
                  {items.map((item) => {
                    const origin = resolveStopDisplayLabel(
                      {
                        regionId: item.originRegionId,
                        cityId: item.originCityId,
                        hubId: item.originHubId,
                        customCityName: item.originCustomCityName,
                      },
                      catalogs,
                      lang,
                    );
                    const dest = resolveStopDisplayLabel(
                      {
                        regionId: item.destinationRegionId,
                        cityId: item.destinationCityId,
                        hubId: item.destinationHubId,
                        customCityName: item.destinationCustomCityName,
                      },
                      catalogs,
                      lang,
                    );
                    return (
                      <tr key={item.loadId}>
                        <td className="px-4 py-3.5 font-bold text-ink" dir="ltr">
                          <Link
                            to={`/loads/active/${item.loadId}`}
                            className="text-primary-text hover:underline"
                          >
                            {item.publicLoadNumber}
                          </Link>
                        </td>
                        <td className="px-4 py-3.5 font-semibold text-ink">
                          {origin} ← {dest}
                        </td>
                        <td className="px-4 py-3.5 tabular-nums">
                          {item.estimatedTotalWeightKg
                            ? `${item.estimatedTotalWeightKg.toLocaleString()} ${lang === 'en' ? 'kg' : 'كجم'}`
                            : '—'}
                        </td>
                        <td className="px-4 py-3.5">
                          {item.isNegotiable
                            ? t('loads:table.negotiable')
                            : `${item.freightPriceAmount ?? ''} ${item.loadCurrency ?? ''}`}
                        </td>
                        <td className="px-4 py-3.5">
                          <StatusBadge
                            label={
                              item.loadStatus === 'Published'
                                ? t('loads:table.publishedBadge')
                                : item.loadStatus === 'Suspended'
                                  ? t('loads:table.suspendedBadge')
                                  : item.loadStatus
                            }
                            tone={item.loadStatus === 'Suspended' ? 'warning' : 'success'}
                            showDot
                          />
                        </td>
                        <td className="px-4 py-3.5 text-end">
                          <Link
                            to={`/loads/active/${item.loadId}`}
                            className="shipper-btn-press inline-flex min-h-[38px] items-center gap-1.5 rounded-[10px] border border-line bg-surface px-3 text-[13px] font-bold text-ink hover:border-primary"
                          >
                            <AppIcon name="eye" size="xs" />
                            <span>{t('loads:table.monitorAction')}</span>
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      <ToastBanner
        toasts={toasts}
        dismissAriaLabel={t('common:actions.close')}
        onDismiss={dismissToast}
        onPause={pauseToast}
        onResume={resumeToast}
      />
    </ShipperShell>
  );
}
