import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { useShipperSession } from '../../../shared/auth/shipperSessionContext.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { ShipperShell } from '../../../shared/components/layout/ShipperShell.tsx';
import { EmptyState } from '../../../shared/components/ui/EmptyState.tsx';
import { StatusBadge } from '../../../shared/components/ui/StatusBadge.tsx';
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
  const { actorUserId, ownerAccountId } = useShipperSession();

  const [catalogs, setCatalogs] = useState<ShipperCatalogBundle | null>(null);
  const [items, setItems] = useState<LoadListItemDto[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchPublished = useCallback(
    async (withSpinner = false) => {
      if (withSpinner) {
        setLoading(true);
      }
      try {
        const [bundle, res] = await Promise.all([
          loadShipperCatalogBundle().catch(() => null),
          shipperLoadsApi.list(
            { status: 'Published', sortBy: 'updatedDesc', page: 1, pageSize: 20 },
            { actorUserId, ownerAccountId },
          ),
        ]);
        setCatalogs(bundle);
        setItems(res.items);
      } finally {
        setLoading(false);
      }
    },
    [actorUserId, ownerAccountId],
  );

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const [bundle, res] = await Promise.all([
          loadShipperCatalogBundle().catch(() => null),
          shipperLoadsApi.list(
            { status: 'Published', sortBy: 'updatedDesc', page: 1, pageSize: 20 },
            { actorUserId, ownerAccountId },
          ),
        ]);
        if (!active) return;
        setCatalogs(bundle);
        setItems(res.items);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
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

        {!loading && items.length === 0 ? (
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
                    <th className="px-4 py-3 text-start">{t('loads:table.loadNumber')}</th>
                    <th className="px-4 py-3 text-start">{t('loads:table.route')}</th>
                    <th className="px-4 py-3 text-start">{t('loads:table.cargo')}</th>
                    <th className="px-4 py-3 text-start">{t('loads:table.pricing')}</th>
                    <th className="px-4 py-3 text-start">{t('loads:table.readiness')}</th>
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
                          {item.publicLoadNumber}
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
                                : item.loadStatus
                            }
                            tone="success"
                            showDot
                          />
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
    </ShipperShell>
  );
}
