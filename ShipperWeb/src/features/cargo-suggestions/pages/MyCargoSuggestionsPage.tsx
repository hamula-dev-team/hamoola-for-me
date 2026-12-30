import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { ShipperShell } from '../../../shared/components/layout/ShipperShell.tsx';
import { EmptyState } from '../../../shared/components/ui/EmptyState.tsx';
import { SearchableSelect } from '../../../shared/components/ui/SearchableSelect.tsx';
import { StatusBadge } from '../../../shared/components/ui/StatusBadge.tsx';
import { ToastBanner } from '../../../shared/components/ui/ToastBanner.tsx';
import { useToastNotifications } from '../../../shared/hooks/useToastNotifications.ts';
import {
  clarifyCargoItemSuggestion,
  hideMyCargoItemSuggestion,
  listMyCargoItemSuggestions,
  loadShipperCatalogBundle,
  withdrawCargoItemSuggestion,
} from '../../loads/api/publicCatalogsApi.ts';
import type {
  CargoCategoryItem,
  MyCargoItemSuggestionDto,
} from '../../loads/types/loads.types.ts';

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
  Withdrawn: 'neutral',
};

export function MyCargoSuggestionsPage() {
  const { t, i18n } = useTranslation(['loads', 'common']);
  const isEn = i18n.language.toLowerCase().startsWith('en');
  const { toasts, pushToast, dismissToast, pauseToast, resumeToast } =
    useToastNotifications();

  const [items, setItems] = useState<MyCargoItemSuggestionDto[]>([]);
  const [categories, setCategories] = useState<CargoCategoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const [clarifyingId, setClarifyingId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');
  const [replyCategoryId, setReplyCategoryId] = useState('');
  const [replyDescription, setReplyDescription] = useState('');
  const [replyError, setReplyError] = useState<string | null>(null);

  const [confirmWithdrawId, setConfirmWithdrawId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.cargoCategoryId, c])),
    [categories],
  );

  const load = useCallback(async (signal?: AbortSignal, silent = false) => {
    if (!silent) setLoading(true);
    setError(false);
    try {
      const [data, bundle] = await Promise.all([
        listMyCargoItemSuggestions(signal),
        loadShipperCatalogBundle().catch(() => null),
      ]);
      if (!signal?.aborted) {
        setItems(data);
        if (bundle?.cargo.cargoCategories) {
          setCategories(bundle.cargo.cargoCategories.filter((c) => c.isActive));
        }
      }
    } catch {
      if (!signal?.aborted && !silent) setError(true);
    } finally {
      if (!signal?.aborted && !silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  // Silent refetch when returning to this tab, skipping if user is typing a reply.
  useEffect(() => {
    const onFocusOrVisible = () => {
      if (document.visibilityState === 'hidden' || clarifyingId !== null) return;
      void load(undefined, true);
    };
    window.addEventListener('focus', onFocusOrVisible);
    document.addEventListener('visibilitychange', onFocusOrVisible);
    return () => {
      window.removeEventListener('focus', onFocusOrVisible);
      document.removeEventListener('visibilitychange', onFocusOrVisible);
    };
  }, [clarifyingId, load]);

  const openClarifyForm = (s: MyCargoItemSuggestionDto) => {
    setConfirmWithdrawId(null);
    setClarifyingId(s.suggestionId);
    setReplyText('');
    setReplyCategoryId(s.cargoCategoryId);
    setReplyDescription(s.shortDescription ?? '');
    setReplyError(null);
  };

  const closeClarifyForm = () => {
    setClarifyingId(null);
    setReplyText('');
    setReplyError(null);
  };

  const handleSubmitClarification = async (s: MyCargoItemSuggestionDto) => {
    const trimmed = replyText.trim();
    if (trimmed.length < 5) {
      setReplyError(t('loads:mySuggestions.clarifyReplyMinError'));
      return;
    }

    setBusyId(s.suggestionId);
    setReplyError(null);
    try {
      const updated = await clarifyCargoItemSuggestion(s.suggestionId, {
        reply: trimmed,
        cargoCategoryId:
          replyCategoryId && replyCategoryId !== s.cargoCategoryId
            ? replyCategoryId
            : null,
        shortDescription: replyDescription.trim() || null,
      });
      setItems((prev) =>
        prev.map((row) => (row.suggestionId === s.suggestionId ? updated : row)),
      );
      closeClarifyForm();
      pushToast('success', t('loads:mySuggestions.clarifySentToast'));
    } catch (err) {
      const msg =
        err instanceof Error && err.message
          ? err.message
          : t('loads:mySuggestions.actionError');
      setReplyError(msg);
    } finally {
      setBusyId(null);
    }
  };

  const handleWithdraw = async (s: MyCargoItemSuggestionDto) => {
    setBusyId(s.suggestionId);
    try {
      await withdrawCargoItemSuggestion(s.suggestionId);
      setConfirmWithdrawId(null);
      setItems((prev) =>
        prev.map((row) =>
          row.suggestionId === s.suggestionId
            ? { ...row, status: 'Withdrawn', canWithdraw: false, canHide: true }
            : row,
        ),
      );
      pushToast('success', t('loads:mySuggestions.withdrawSuccessToast'));
    } catch (err) {
      const msg =
        err instanceof Error && err.message
          ? err.message
          : t('loads:mySuggestions.actionError');
      pushToast('error', msg);
    } finally {
      setBusyId(null);
    }
  };

  const handleHide = async (s: MyCargoItemSuggestionDto) => {
    setBusyId(s.suggestionId);
    try {
      await hideMyCargoItemSuggestion(s.suggestionId);
      setItems((prev) => prev.filter((row) => row.suggestionId !== s.suggestionId));
      pushToast('info', t('loads:mySuggestions.hideSuccessToast'));
    } catch (err) {
      const msg =
        err instanceof Error && err.message
          ? err.message
          : t('loads:mySuggestions.actionError');
      pushToast('error', msg);
    } finally {
      setBusyId(null);
    }
  };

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
              const cat = categoryMap.get(s.cargoCategoryId);
              const isClarifying = clarifyingId === s.suggestionId;
              const isConfirmingWithdraw = confirmWithdrawId === s.suggestionId;
              const isBusy = busyId === s.suggestionId;
              const canClarify =
                !s.isFollower && s.status === 'NeedsClarification';
              const showFooterActions =
                canClarify || Boolean(s.canWithdraw) || Boolean(s.canHide);

              return (
                <article
                  key={s.suggestionId}
                  className="flex flex-col justify-between gap-3 rounded-[16px] border border-line-subtle bg-surface p-4"
                >
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <h2 className="text-[15px] font-extrabold text-ink">
                          {s.proposedName}
                        </h2>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[12px] font-semibold text-ink-muted">
                          {cat && (
                            <span>{isEn ? cat.nameEn : cat.nameAr}</span>
                          )}
                          {s.isFollower && (
                            <>
                              {cat && <span>•</span>}
                              <span>{t('loads:mySuggestions.followingBadge')}</span>
                            </>
                          )}
                        </div>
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

                    {s.lastClarificationReply && (
                      <p className="rounded-[10px] border border-primary/20 bg-surface-subtle px-3 py-2 text-[12px] font-semibold text-ink-secondary">
                        <span className="font-bold text-ink">
                          {t('loads:mySuggestions.yourReply')}:{' '}
                        </span>
                        {s.lastClarificationReply}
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
                  </div>

                  {showFooterActions && (
                    <div className="space-y-2.5 border-t border-line-subtle pt-3">
                      {isClarifying ? (
                        <div className="space-y-2.5">
                          <div>
                            <label
                              htmlFor={`clarify-reply-${s.suggestionId}`}
                              className="mb-1 block text-[12px] font-bold text-ink"
                            >
                              {t('loads:mySuggestions.clarifyReplyLabel')}
                            </label>
                            <textarea
                              id={`clarify-reply-${s.suggestionId}`}
                              rows={2}
                              value={replyText}
                              onChange={(e) => {
                                setReplyText(e.target.value);
                                if (replyError) setReplyError(null);
                              }}
                              placeholder={t('loads:mySuggestions.clarifyReplyPlaceholder')}
                              className="w-full rounded-[10px] border border-line bg-surface px-3 py-2 text-[12.5px] text-ink outline-none placeholder:text-ink-faint focus:border-primary focus:ring-2 focus:ring-primary/15"
                            />
                          </div>

                          {categories.length > 0 && (
                            <div>
                              <label
                                htmlFor={`clarify-cat-${s.suggestionId}`}
                                className="mb-1 block text-[12px] font-bold text-ink"
                              >
                                {t('loads:mySuggestions.clarifyCategoryLabel')}
                              </label>
                              <SearchableSelect
                                id={`clarify-cat-${s.suggestionId}`}
                                value={replyCategoryId}
                                onValueChange={setReplyCategoryId}
                                items={categories.map((c) => ({
                                  value: c.cargoCategoryId,
                                  label: isEn ? c.nameEn : c.nameAr,
                                }))}
                                className="min-h-[40px] w-full rounded-[10px] border border-line bg-surface px-3 text-[12.5px] text-ink"
                              />
                            </div>
                          )}

                          <div>
                            <label
                              htmlFor={`clarify-desc-${s.suggestionId}`}
                              className="mb-1 block text-[12px] font-bold text-ink"
                            >
                              {t('loads:mySuggestions.clarifyDescriptionLabel')}
                            </label>
                            <input
                              id={`clarify-desc-${s.suggestionId}`}
                              type="text"
                              value={replyDescription}
                              onChange={(e) => setReplyDescription(e.target.value)}
                              className="min-h-[40px] w-full rounded-[10px] border border-line bg-surface px-3 text-[12.5px] text-ink outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
                            />
                          </div>

                          {replyError && (
                            <p className="text-[12px] font-semibold text-danger">
                              {replyError}
                            </p>
                          )}

                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleSubmitClarification(s)}
                              className="min-h-[38px] cursor-pointer rounded-[10px] bg-primary px-3.5 text-[12.5px] font-bold text-white hover:bg-primary-hover disabled:opacity-50"
                            >
                              {t('loads:mySuggestions.submitClarifyBtn')}
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={closeClarifyForm}
                              className="min-h-[38px] cursor-pointer rounded-[10px] border border-line bg-surface px-3 text-[12.5px] font-bold text-ink-secondary hover:bg-surface-subtle"
                            >
                              {t('loads:mySuggestions.cancelBtn')}
                            </button>
                          </div>
                        </div>
                      ) : isConfirmingWithdraw ? (
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-[12px] font-semibold text-ink-secondary">
                            {t('loads:mySuggestions.withdrawHint')}
                          </p>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleWithdraw(s)}
                              className="min-h-[36px] cursor-pointer rounded-[10px] bg-danger px-3 text-[12px] font-bold text-white hover:opacity-90 disabled:opacity-50"
                            >
                              {t('loads:mySuggestions.confirmWithdrawBtn')}
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => setConfirmWithdrawId(null)}
                              className="min-h-[36px] cursor-pointer rounded-[10px] border border-line bg-surface px-2.5 text-[12px] font-bold text-ink-secondary"
                            >
                              {t('loads:mySuggestions.cancelBtn')}
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex flex-wrap items-center gap-2">
                          {canClarify && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => openClarifyForm(s)}
                              className="min-h-[38px] cursor-pointer rounded-[10px] bg-primary px-3.5 text-[12.5px] font-bold text-white hover:bg-primary-hover disabled:opacity-50"
                            >
                              {t('loads:mySuggestions.clarifyBtn')}
                            </button>
                          )}
                          {s.canWithdraw && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => {
                                closeClarifyForm();
                                setConfirmWithdrawId(s.suggestionId);
                              }}
                              className="min-h-[38px] cursor-pointer rounded-[10px] border border-line bg-surface px-3 text-[12.5px] font-bold text-danger hover:bg-danger-soft disabled:opacity-50"
                            >
                              {t('loads:mySuggestions.withdrawBtn')}
                            </button>
                          )}
                          {s.canHide && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleHide(s)}
                              className="min-h-[38px] cursor-pointer rounded-[10px] border border-line bg-surface px-3 text-[12.5px] font-bold text-ink-secondary hover:bg-surface-subtle disabled:opacity-50"
                            >
                              {t('loads:mySuggestions.hideBtn')}
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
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
