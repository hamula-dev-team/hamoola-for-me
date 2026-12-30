import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { ShipperShell } from '../../../shared/components/layout/ShipperShell.tsx';
import { EmptyState } from '../../../shared/components/ui/EmptyState.tsx';
import { StatusBadge } from '../../../shared/components/ui/StatusBadge.tsx';
import { listMyCargoItemSuggestions } from '../../loads/api/publicCatalogsApi.ts';
import type { MyCargoItemSuggestionDto } from '../../loads/types/loads.types.ts';

const STATUS_TONE: Record<
  MyCargoItemSuggestionDto['status'],
  'warning' | 'info' | 'success' | 'neutral'
> = {
  Pending: 'warning',
  NeedsClarification: 'info',
  ReferredToSafety: 'warning',
  Approved: 'success',
  MatchedExisting: 'info',
  Rejected: 'neutral',
};

export function MyCargoSuggestionsPage() {
  const { t, i18n } = useTranslation(['loads', 'common']);
  const isEn = i18n.language.toLowerCase().startsWith('en');
  const [items, setItems] = useState<MyCargoItemSuggestionDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError(false);
    try {
      const data = await listMyCargoItemSuggestions(signal);
      if (!signal?.aborted) setItems(data);
    } catch {
      if (!signal?.aborted) setError(true);
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  return (
    <ShipperShell breadcrumb={[t('loads:mySuggestions.title')]}>
      <div className="space-y-5">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-[22px] font-extrabold text-ink">
              {t('loads:mySuggestions.title')}
            </h1>
            <p className="mt-0.5 text-[13px] font-medium text-ink-muted">
              {t('loads:mySuggestions.subtitle')}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void load()}
            className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-[12px] border border-line bg-surface px-3.5 text-[13px] font-bold text-ink hover:bg-surface-subtle"
          >
            <AppIcon name="refresh" size="sm" />
            <span>{t('loads:mySuggestions.refresh')}</span>
          </button>
        </header>

        {loading ? (
          <div className="grid gap-3 md:grid-cols-2">
            {[1, 2].map((n) => (
              <div
                key={n}
                className="h-32 animate-pulse rounded-[16px] border border-line-subtle bg-surface"
              />
            ))}
          </div>
        ) : error ? (
          <div className="rounded-[16px] border border-line-subtle bg-surface">
            <EmptyState
              icon="alertTriangle"
              title={t('loads:mySuggestions.loadError')}
              description=""
              actionLabel={t('loads:mySuggestions.refresh')}
              onAction={() => void load()}
            />
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-[16px] border border-line-subtle bg-surface">
            <EmptyState
              icon="packageBox"
              title={t('loads:mySuggestions.emptyTitle')}
              description={t('loads:mySuggestions.emptyDescription')}
            />
          </div>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {items.map((s) => {
              const matchedName = isEn ? s.matchedItemNameEn : s.matchedItemNameAr;
              return (
                <article
                  key={s.suggestionId}
                  className="flex flex-col gap-2.5 rounded-[16px] border border-line-subtle bg-surface p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h2 className="text-[15px] font-extrabold text-ink">
                        {s.proposedName}
                      </h2>
                      {s.isFollower && (
                        <span className="text-[11.5px] font-semibold text-ink-muted">
                          {t('loads:mySuggestions.followingBadge')}
                        </span>
                      )}
                    </div>
                    <StatusBadge
                      label={t(`loads:mySuggestions.status.${s.status}`)}
                      tone={STATUS_TONE[s.status]}
                    />
                  </div>

                  {s.shortDescription && (
                    <p className="rounded-[10px] bg-surface-subtle px-3 py-2 text-[12.5px] text-ink-secondary">
                      {s.shortDescription}
                    </p>
                  )}

                  {matchedName && (
                    <p className="rounded-[10px] border border-primary/20 bg-primary-soft px-3 py-2 text-[12px] font-bold text-primary-text">
                      {t('loads:mySuggestions.matchedOfficial', { name: matchedName })}
                    </p>
                  )}

                  {s.adminResolutionNote && (
                    <p className="rounded-[10px] border border-line-subtle bg-surface-subtle px-3 py-2 text-[12px] font-semibold text-ink-secondary">
                      <span className="font-bold text-ink">
                        {t('loads:mySuggestions.adminNote')}:{' '}
                      </span>
                      {s.adminResolutionNote}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center gap-3 text-[11.5px] font-semibold text-ink-faint">
                    <span dir="ltr">
                      {new Date(s.lastSeenAtUtc).toLocaleDateString(
                        isEn ? 'en-GB' : 'ar-YE',
                      )}
                    </span>
                    {s.appealCount > 0 && (
                      <span>
                        {t('loads:mySuggestions.appealCount', { count: s.appealCount })}
                      </span>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </ShipperShell>
  );
}
