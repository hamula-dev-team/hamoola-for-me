import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { ShipperShell } from '../../../shared/components/layout/ShipperShell.tsx';
import { CenteredModal } from '../../../shared/components/ui/CenteredModal.tsx';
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
  const localeTag = isEn ? 'en-GB' : 'ar-YE';
  const { toasts, pushToast, dismissToast, pauseToast, resumeToast } =
    useToastNotifications();

  const [items, setItems] = useState<MyCargoItemSuggestionDto[]>([]);
  const [categories, setCategories] = useState<CargoCategoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const [selectedId, setSelectedId] = useState<string | null>(null);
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

  const selected = selectedId
    ? items.find((row) => row.suggestionId === selectedId) ?? null
    : null;

  const formatDate = (iso?: string | null) =>
    iso ? new Date(iso).toLocaleDateString(localeTag) : '';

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

  // Silent refetch when returning to this tab, skipping while modal is open.
  useEffect(() => {
    const onFocusOrVisible = () => {
      if (document.visibilityState === 'hidden' || selectedId !== null) return;
      void load(undefined, true);
    };
    window.addEventListener('focus', onFocusOrVisible);
    document.addEventListener('visibilitychange', onFocusOrVisible);
    return () => {
      window.removeEventListener('focus', onFocusOrVisible);
      document.removeEventListener('visibilitychange', onFocusOrVisible);
    };
  }, [load, selectedId]);

  const openModal = (s: MyCargoItemSuggestionDto) => {
    setConfirmWithdrawId(null);
    setSelectedId(s.suggestionId);
    setReplyText('');
    setReplyCategoryId(s.cargoCategoryId);
    setReplyDescription(s.shortDescription ?? '');
    setReplyError(null);
  };

  const closeModal = () => {
    setSelectedId(null);
    setConfirmWithdrawId(null);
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
      setReplyText('');
      pushToast('success', t('loads:mySuggestions.clarifySentToast'));
      closeModal();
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
      if (selectedId === s.suggestionId) closeModal();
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
      if (selectedId === s.suggestionId) closeModal();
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

  const selectedCat = selected ? categoryMap.get(selected.cargoCategoryId) : undefined;
  const selectedMatchedName = selected
    ? isEn
      ? selected.matchedItemNameEn
      : selected.matchedItemNameAr
    : null;
  const canClarifySelected =
    selected !== null &&
    !selected.isFollower &&
    selected.status === 'NeedsClarification';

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
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-[152px] animate-pulse rounded-[16px] border border-line-subtle bg-surface"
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
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {items.map((s) => {
              const matchedName = isEn ? s.matchedItemNameEn : s.matchedItemNameAr;
              const cat = categoryMap.get(s.cargoCategoryId);
              const isBusy = busyId === s.suggestionId;
              const canClarify =
                !s.isFollower && s.status === 'NeedsClarification';

              return (
                <article
                  key={s.suggestionId}
                  className="flex h-full min-h-[152px] flex-col justify-between gap-3 rounded-[16px] border border-line-subtle bg-surface p-4 transition-colors hover:border-line"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h2 className="truncate text-[14.5px] font-extrabold text-ink">
                          {s.proposedName}
                        </h2>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[12px] font-semibold text-ink-muted">
                          {cat && <span>{isEn ? cat.nameEn : cat.nameAr}</span>}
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

                    {!s.isFollower && (
                      <p className="line-clamp-1 text-[12.5px] font-medium text-ink-secondary">
                        {s.shortDescription || t('loads:mySuggestions.noDescription')}
                      </p>
                    )}

                    <div className="flex min-h-[22px] flex-wrap items-center gap-1.5">
                      {matchedName && (
                        <span className="inline-flex max-w-full items-center gap-1 truncate rounded-full bg-primary-soft px-2 py-0.5 text-[11px] font-bold text-primary-text">
                          <span className="truncate">
                            {matchedName}
                          </span>
                        </span>
                      )}
                      {s.adminResolutionNote && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-surface-subtle px-2 py-0.5 text-[11px] font-semibold text-ink-secondary">
                          <span>{t('loads:mySuggestions.hasNoteChip')}</span>
                        </span>
                      )}
                      {s.lastClarificationReply && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-info-soft px-2 py-0.5 text-[11px] font-bold text-info">
                          <span>{t('loads:mySuggestions.newReplyChip')}</span>
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 border-t border-line-subtle pt-2.5">
                    <span
                      dir="ltr"
                      className="text-[11.5px] font-semibold text-ink-faint tabular-nums"
                    >
                      {formatDate(s.lastSeenAtUtc)}
                    </span>

                    <div className="flex items-center gap-1.5">
                      {s.canHide && (
                        <button
                          type="button"
                          disabled={isBusy}
                          title={t('loads:mySuggestions.hideHint')}
                          onClick={() => void handleHide(s)}
                          className="min-h-[34px] cursor-pointer rounded-[10px] border border-line bg-surface px-2.5 text-[11.5px] font-bold text-ink-secondary hover:bg-surface-subtle disabled:opacity-50"
                        >
                          {t('loads:mySuggestions.hideBtn')}
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => openModal(s)}
                        className={`min-h-[34px] cursor-pointer rounded-[10px] px-3 text-[12px] font-bold transition-colors disabled:opacity-50 ${
                          canClarify
                            ? 'bg-primary text-white hover:bg-primary-hover'
                            : 'border border-line bg-surface text-ink hover:bg-surface-subtle'
                        }`}
                      >
                        {canClarify
                          ? t('loads:mySuggestions.clarifyBtn')
                          : t('loads:mySuggestions.viewDetailsBtn')}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      <CenteredModal
        open={selected !== null}
        title={selected?.proposedName ?? t('loads:mySuggestions.modalTitle')}
        subtitle={
          selectedCat ? (isEn ? selectedCat.nameEn : selectedCat.nameAr) : undefined
        }
        closeAriaLabel={t('common:actions.close')}
        size="md"
        onClose={closeModal}
      >
        {selected && (
          <div className="space-y-5 p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-[14px] border border-line-subtle bg-surface-subtle/60 px-4 py-3">
              <StatusBadge
                label={t(`loads:mySuggestions.status.${selected.status}`)}
                tone={STATUS_TONE[selected.status]}
              />
              <span
                dir="ltr"
                className="text-[12px] font-semibold text-ink-muted tabular-nums"
              >
                {formatDate(selected.lastSeenAtUtc)}
              </span>
            </div>

            {selectedMatchedName && (
              <p className="rounded-[12px] border border-primary/20 bg-primary-soft px-3.5 py-2.5 text-[12.5px] font-bold text-primary-text">
                {t('loads:mySuggestions.matchedOfficial', {
                  name: selectedMatchedName,
                })}
              </p>
            )}

            {/* Chronological Notes & Replies Timeline */}
            <section className="space-y-3">
              <h3 className="text-[13px] font-extrabold text-ink">
                {t('loads:mySuggestions.timelineHeading')}
              </h3>
              <ol className="relative space-y-4 border-s border-line ps-5">
                {!selected.isFollower && (
                  <li className="relative">
                    <span className="absolute -start-[25px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-surface bg-ink-faint" />
                    <div className="flex flex-wrap items-center gap-2 text-[11.5px] font-bold text-ink-muted">
                      <span>{t('loads:mySuggestions.originalDescriptionLabel')}</span>
                      <span dir="ltr" className="font-semibold text-ink-faint tabular-nums">
                        {formatDate(selected.firstSeenAtUtc)}
                      </span>
                    </div>
                    <p className="mt-1 text-[13px] font-medium text-ink">
                      {selected.shortDescription || t('loads:mySuggestions.noDescription')}
                    </p>
                  </li>
                )}

                {selected.adminResolutionNote && (
                  <li className="relative">
                    <span className="absolute -start-[25px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-surface bg-warning" />
                    <div className="text-[11.5px] font-bold text-ink">
                      {t('loads:mySuggestions.adminNote')}
                    </div>
                    <p className="mt-1 text-[13px] font-medium text-ink-secondary">
                      {selected.adminResolutionNote}
                    </p>
                  </li>
                )}

                {selected.lastClarificationReply && (
                  <li className="relative">
                    <span className="absolute -start-[25px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-surface bg-primary" />
                    <div className="flex flex-wrap items-center gap-2 text-[11.5px] font-bold text-primary-text">
                      <span>{t('loads:mySuggestions.yourReply')}</span>
                      {selected.lastClarifiedAtUtc && (
                        <span dir="ltr" className="font-semibold text-ink-faint tabular-nums">
                          {formatDate(selected.lastClarifiedAtUtc)}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-[13px] font-medium text-ink">
                      {selected.lastClarificationReply}
                    </p>
                  </li>
                )}
              </ol>
            </section>

            {/* Clarification Reply Form */}
            {canClarifySelected && (
              <section className="space-y-3 border-t border-line-subtle pt-4">
                <div>
                  <label
                    htmlFor={`clarify-reply-${selected.suggestionId}`}
                    className="mb-1 block text-[12px] font-bold text-ink"
                  >
                    {t('loads:mySuggestions.clarifyReplyLabel')}
                  </label>
                  <textarea
                    id={`clarify-reply-${selected.suggestionId}`}
                    rows={3}
                    value={replyText}
                    onChange={(e) => {
                      setReplyText(e.target.value);
                      if (replyError) setReplyError(null);
                    }}
                    placeholder={t('loads:mySuggestions.clarifyReplyPlaceholder')}
                    className="w-full rounded-[10px] border border-line bg-surface px-3 py-2 text-[13px] text-ink outline-none placeholder:text-ink-faint focus:border-primary focus:ring-2 focus:ring-primary/15"
                  />
                </div>

                {categories.length > 0 && (
                  <div>
                    <label
                      htmlFor={`clarify-cat-${selected.suggestionId}`}
                      className="mb-1 block text-[12px] font-bold text-ink"
                    >
                      {t('loads:mySuggestions.clarifyCategoryLabel')}
                    </label>
                    <SearchableSelect
                      id={`clarify-cat-${selected.suggestionId}`}
                      value={replyCategoryId}
                      onValueChange={setReplyCategoryId}
                      items={categories.map((c) => ({
                        value: c.cargoCategoryId,
                        label: isEn ? c.nameEn : c.nameAr,
                      }))}
                      className="min-h-[40px] w-full rounded-[10px] border border-line bg-surface px-3 text-[13px] text-ink"
                    />
                  </div>
                )}

                <div>
                  <label
                    htmlFor={`clarify-desc-${selected.suggestionId}`}
                    className="mb-1 block text-[12px] font-bold text-ink"
                  >
                    {t('loads:mySuggestions.clarifyDescriptionLabel')}
                  </label>
                  <input
                    id={`clarify-desc-${selected.suggestionId}`}
                    type="text"
                    value={replyDescription}
                    onChange={(e) => setReplyDescription(e.target.value)}
                    className="min-h-[40px] w-full rounded-[10px] border border-line bg-surface px-3 text-[13px] text-ink outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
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
                    disabled={busyId === selected.suggestionId}
                    onClick={() => void handleSubmitClarification(selected)}
                    className="min-h-[40px] cursor-pointer rounded-[10px] bg-primary px-4 text-[12.5px] font-bold text-white hover:bg-primary-hover disabled:opacity-50"
                  >
                    {t('loads:mySuggestions.submitClarifyBtn')}
                  </button>
                  <button
                    type="button"
                    disabled={busyId === selected.suggestionId}
                    onClick={closeModal}
                    className="min-h-[40px] cursor-pointer rounded-[10px] border border-line bg-surface px-3 text-[12.5px] font-bold text-ink-secondary hover:bg-surface-subtle"
                  >
                    {t('loads:mySuggestions.cancelBtn')}
                  </button>
                </div>
              </section>
            )}

            {/* Footer Management Actions (Withdraw / Remove from my list) */}
            {(selected.canWithdraw || selected.canHide) && (
              <section className="space-y-2 border-t border-line-subtle pt-4">
                {confirmWithdrawId === selected.suggestionId ? (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[12px] font-semibold text-ink-secondary">
                      {t('loads:mySuggestions.withdrawHint')}
                    </p>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={busyId === selected.suggestionId}
                        onClick={() => void handleWithdraw(selected)}
                        className="min-h-[36px] cursor-pointer rounded-[10px] bg-danger px-3 text-[12px] font-bold text-white hover:opacity-90 disabled:opacity-50"
                      >
                        {t('loads:mySuggestions.confirmWithdrawBtn')}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmWithdrawId(null)}
                        className="min-h-[36px] cursor-pointer rounded-[10px] border border-line bg-surface px-2.5 text-[12px] font-bold text-ink-secondary"
                      >
                        {t('loads:mySuggestions.cancelBtn')}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    {selected.canHide && (
                      <p className="text-[11.5px] font-medium text-ink-muted">
                        {t('loads:mySuggestions.hideHint')}
                      </p>
                    )}
                    <div className="flex items-center gap-2">
                      {selected.canWithdraw && (
                        <button
                          type="button"
                          disabled={busyId === selected.suggestionId}
                          onClick={() => setConfirmWithdrawId(selected.suggestionId)}
                          className="min-h-[38px] cursor-pointer rounded-[10px] border border-line bg-surface px-3 text-[12px] font-bold text-danger hover:bg-danger-soft disabled:opacity-50"
                        >
                          {t('loads:mySuggestions.withdrawBtn')}
                        </button>
                      )}
                      {selected.canHide && (
                        <button
                          type="button"
                          disabled={busyId === selected.suggestionId}
                          onClick={() => void handleHide(selected)}
                          className="min-h-[38px] cursor-pointer rounded-[10px] border border-line bg-surface px-3 text-[12px] font-bold text-ink-secondary hover:bg-surface-subtle disabled:opacity-50"
                        >
                          {t('loads:mySuggestions.hideBtn')}
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </section>
            )}
          </div>
        )}
      </CenteredModal>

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
