import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { CenteredModal } from '../../../shared/components/ui/CenteredModal.tsx';
import { EmptyState } from '../../../shared/components/ui/EmptyState.tsx';
import { SearchableSelect } from '../../../shared/components/ui/SearchableSelect.tsx';
import { StatusBadge } from '../../../shared/components/ui/StatusBadge.tsx';
import type {
  CargoCategoryDto,
  CargoItemSuggestionDto,
  CargoItemTypeDto,
  CargoSuggestionReviewAction,
} from '../types/cargoCatalogs.types.ts';

export interface CargoItemSuggestionsPanelProps {
  suggestions: CargoItemSuggestionDto[];
  categories: CargoCategoryDto[];
  itemTypes: CargoItemTypeDto[];
  loading: boolean;
  onRefresh?: () => void;
  onApproveCreate: (suggestion: CargoItemSuggestionDto) => void;
  onReviewAction: (
    suggestion: CargoItemSuggestionDto,
    action: Exclude<CargoSuggestionReviewAction, 'Approve'>,
    options?: {
      matchedItemTypeId?: string;
      adminNote?: string;
      internalNote?: string;
      newCargoCategoryId?: string;
    },
  ) => Promise<void>;
  onEditingChange?: (editing: boolean) => void;
}

const STATUS_TONE: Record<
  CargoItemSuggestionDto['status'],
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

type ModalActionMode =
  | null
  | 'MatchExisting'
  | 'ReassignCategory'
  | 'NeedsClarification'
  | 'ReferToSafety'
  | 'Reject';

/**
 * Compact equal-height card grid with a CenteredModal chronological timeline for moderation.
 * Strictly Zero-PII: never displays shipper phone, email, user ID, or direct load links.
 */
export function CargoItemSuggestionsPanel({
  suggestions,
  categories,
  itemTypes,
  loading,
  onRefresh,
  onApproveCreate,
  onReviewAction,
  onEditingChange,
}: CargoItemSuggestionsPanelProps) {
  const { t, i18n } = useTranslation(['catalogs', 'common']);
  const isEn = i18n.language.startsWith('en');
  const localeTag = isEn ? 'en-GB' : 'ar-YE';
  const categoryMap = new Map(categories.map((c) => [c.cargoCategoryId, c]));

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [actionMode, setActionMode] = useState<ModalActionMode>(null);
  const [selectedMatchItemId, setSelectedMatchItemId] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState('');
  const [adminNote, setAdminNote] = useState('');
  const [internalNote, setInternalNote] = useState('');
  const [busy, setBusy] = useState(false);

  const selected = selectedId
    ? suggestions.find((item) => item.suggestionId === selectedId) ?? null
    : null;

  useEffect(() => {
    onEditingChange?.(selected !== null);
  }, [onEditingChange, selected]);

  const accountLabel = (type: string) => {
    if (type === 'SHIPPER_BUSINESS') return t('catalogs:badges.audienceCommercial');
    if (type === 'TRANSPORT_PARTNER') return t('catalogs:badges.audiencePartner');
    return t('catalogs:badges.audienceIndividual');
  };

  const resetActionState = () => {
    setActionMode(null);
    setSelectedMatchItemId('');
    setSelectedCategoryId('');
    setAdminNote('');
    setInternalNote('');
  };

  const openModal = (s: CargoItemSuggestionDto) => {
    resetActionState();
    setSelectedCategoryId(s.cargoCategoryId);
    setSelectedId(s.suggestionId);
  };

  const closeModal = () => {
    resetActionState();
    setSelectedId(null);
  };

  const formatDate = (iso?: string | null) =>
    iso ? new Date(iso).toLocaleDateString(localeTag) : '';

  if (loading) {
    return (
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {[1, 2, 3].map((n) => (
          <div
            key={n}
            className="h-[152px] animate-pulse rounded-[16px] border border-line-subtle bg-surface"
          />
        ))}
      </div>
    );
  }

  if (suggestions.length === 0) {
    return (
      <div className="rounded-[16px] border border-line-subtle bg-surface">
        <EmptyState
          icon="check"
          title={t('catalogs:suggestions.emptyTitle')}
          description={t('catalogs:suggestions.emptyDescription')}
          actionLabel={onRefresh ? t('catalogs:refreshBtn') : undefined}
          onAction={onRefresh}
        />
      </div>
    );
  }

  const runAction = async (
    s: CargoItemSuggestionDto,
    action: Exclude<CargoSuggestionReviewAction, 'Approve'>,
    options?: {
      matchedItemTypeId?: string;
      adminNote?: string;
      internalNote?: string;
      newCargoCategoryId?: string;
    },
  ) => {
    setBusy(true);
    try {
      await onReviewAction(s, action, options);
      resetActionState();
    } finally {
      setBusy(false);
    }
  };

  const isSelectedClosed =
    selected !== null &&
    (selected.status === 'Approved' ||
      selected.status === 'MatchedExisting' ||
      selected.status === 'Rejected' ||
      selected.status === 'Withdrawn');

  const selectedCategoryItems = selected
    ? itemTypes.filter(
        (i) => i.cargoCategoryId === selected.cargoCategoryId && i.isActive,
      )
    : [];

  const selectedCategory = selected
    ? categoryMap.get(selected.cargoCategoryId)
    : undefined;

  return (
    <>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {suggestions.map((s) => {
          const cat = categoryMap.get(s.cargoCategoryId);
          const isClosed =
            s.status === 'Approved' ||
            s.status === 'MatchedExisting' ||
            s.status === 'Rejected' ||
            s.status === 'Withdrawn';

          return (
            <article
              key={s.suggestionId}
              className="flex h-full min-h-[152px] flex-col justify-between gap-3 rounded-[16px] border border-line-subtle bg-surface p-4 transition-colors hover:border-line"
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="truncate text-[14.5px] font-extrabold text-ink">
                      {s.proposedName}
                    </h3>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[12px] font-semibold text-ink-muted">
                      <span>{cat ? (isEn ? cat.nameEn : cat.nameAr) : '—'}</span>
                      <span>•</span>
                      <span>{accountLabel(s.submittedAccountType)}</span>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <span className="rounded-full bg-primary-soft px-2 py-0.5 text-[11px] font-extrabold text-primary-text tabular-nums">
                      ×{s.occurrenceCount}
                    </span>
                    <StatusBadge
                      label={t(`catalogs:suggestions.status.${s.status}`)}
                      tone={STATUS_TONE[s.status]}
                    />
                  </div>
                </div>

                <p className="line-clamp-1 text-[12.5px] font-medium text-ink-secondary">
                  {s.shortDescription || t('catalogs:suggestions.noDescription')}
                </p>

                <div className="flex min-h-[22px] flex-wrap items-center gap-1.5">
                  {s.lastClarificationReply && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-primary-soft px-2 py-0.5 text-[11px] font-bold text-primary-text">
                      <AppIcon name="info" size="xs" />
                      <span>{t('catalogs:suggestions.newReplyChip')}</span>
                    </span>
                  )}
                  {(s.appealCount ?? 0) > 0 && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-info-soft px-2 py-0.5 text-[11px] font-bold text-info">
                      <span>
                        {t('catalogs:suggestions.appealedBadge', {
                          count: s.appealCount,
                        })}
                      </span>
                    </span>
                  )}
                  {s.safetyReviewId && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-warning-soft px-2 py-0.5 text-[11px] font-bold text-warning">
                      <AppIcon name="shield" size="xs" />
                      <span>{t('catalogs:suggestions.safetyTicketChip')}</span>
                    </span>
                  )}
                  {!s.lastClarificationReply && s.adminResolutionNote && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-surface-subtle px-2 py-0.5 text-[11px] font-semibold text-ink-secondary">
                      <span>{t('catalogs:suggestions.hasNoteChip')}</span>
                    </span>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 border-t border-line-subtle pt-2.5">
                <span className="text-[11.5px] font-semibold text-ink-faint tabular-nums" dir="ltr">
                  {formatDate(s.lastSeenAtUtc)}
                </span>
                <button
                  type="button"
                  onClick={() => openModal(s)}
                  className={`inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-[10px] px-3 text-[12px] font-bold transition-colors ${
                    isClosed
                      ? 'border border-line bg-surface text-ink-secondary hover:bg-surface-subtle'
                      : 'bg-primary text-white hover:bg-primary-hover'
                  }`}
                >
                  <span>
                    {isClosed
                      ? t('catalogs:suggestions.viewDetailsBtn')
                      : t('catalogs:suggestions.reviewBtn')}
                  </span>
                </button>
              </div>
            </article>
          );
        })}
      </div>

      <CenteredModal
        open={selected !== null}
        title={selected?.proposedName ?? t('catalogs:suggestions.modalTitle')}
        subtitle={
          selected
            ? `${selectedCategory ? (isEn ? selectedCategory.nameEn : selectedCategory.nameAr) : '—'} • ${accountLabel(selected.submittedAccountType)}`
            : undefined
        }
        closeAriaLabel={t('common:actions.close')}
        size="lg"
        onClose={closeModal}
      >
        {selected && (
          <div className="space-y-5 p-5 sm:p-6">
            {/* Compact Status & Metadata Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-line-subtle bg-surface-subtle/60 px-4 py-3">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge
                  label={t(`catalogs:suggestions.status.${selected.status}`)}
                  tone={STATUS_TONE[selected.status]}
                />
                <span className="rounded-full bg-primary-soft px-2.5 py-0.5 text-[11.5px] font-extrabold text-primary-text tabular-nums">
                  ×{selected.occurrenceCount}
                </span>
                {(selected.appealCount ?? 0) > 0 && (
                  <StatusBadge
                    label={t('catalogs:suggestions.appealedBadge', {
                      count: selected.appealCount,
                    })}
                    tone="info"
                  />
                )}
              </div>

              <div className="flex flex-wrap items-center gap-3 text-[12px] font-semibold text-ink-muted">
                <span>
                  {t('catalogs:suggestions.firstSeen')}:{' '}
                  <span dir="ltr" className="tabular-nums">
                    {formatDate(selected.firstSeenAtUtc)}
                  </span>
                </span>
                <span>
                  {t('catalogs:suggestions.lastSeen')}:{' '}
                  <span dir="ltr" className="tabular-nums">
                    {formatDate(selected.lastSeenAtUtc)}
                  </span>
                </span>
                {selected.safetyReviewId && (
                  <Link
                    to={`/operations/safety-review?reviewId=${encodeURIComponent(selected.safetyReviewId)}`}
                    className="inline-flex items-center gap-1.5 rounded-[8px] border border-warning/40 bg-warning-soft px-2.5 py-1 text-[11.5px] font-bold text-warning hover:opacity-90"
                  >
                    <AppIcon name="shield" size="xs" />
                    <span>{t('catalogs:suggestions.openSafetyTicket')}</span>
                  </Link>
                )}
              </div>
            </div>

            {/* Chronological Conversation Timeline */}
            <section className="space-y-3">
              <h3 className="text-[13px] font-extrabold text-ink">
                {t('catalogs:suggestions.timelineHeading')}
              </h3>

              <ol className="relative space-y-4 border-s border-line ps-5">
                <li className="relative">
                  <span className="absolute -start-[25px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-surface bg-ink-faint" />
                  <div className="flex flex-wrap items-center gap-2 text-[11.5px] font-bold text-ink-muted">
                    <span>{t('catalogs:suggestions.originalDescriptionLabel')}</span>
                    <span dir="ltr" className="font-semibold text-ink-faint tabular-nums">
                      {formatDate(selected.firstSeenAtUtc)}
                    </span>
                  </div>
                  <p className="mt-1 text-[13px] font-medium text-ink">
                    {selected.shortDescription || t('catalogs:suggestions.noDescription')}
                  </p>
                </li>

                {selected.appealJustification && (
                  <li className="relative">
                    <span className="absolute -start-[25px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-surface bg-info" />
                    <div className="text-[11.5px] font-bold text-info">
                      {t('catalogs:suggestions.appealJustificationLabel')}
                    </div>
                    <p className="mt-1 text-[13px] font-medium text-ink">
                      {selected.appealJustification}
                    </p>
                  </li>
                )}

                {selected.clarificationRequestNote && (
                  <li className="relative">
                    <span className="absolute -start-[25px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-surface bg-info" />
                    <div className="text-[11.5px] font-bold text-info">
                      {t('catalogs:suggestions.actions.clarify')}
                    </div>
                    <p className="mt-1 text-[13px] font-medium text-ink-secondary">
                      {selected.clarificationRequestNote}
                    </p>
                  </li>
                )}

                {selected.adminResolutionNote && (
                  <li className="relative">
                    <span className="absolute -start-[25px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-surface bg-warning" />
                    <div className="text-[11.5px] font-bold text-ink">
                      {t('catalogs:suggestions.adminNoteLabel')}
                    </div>
                    <p className="mt-1 text-[13px] font-medium text-ink-secondary">
                      {selected.adminResolutionNote}
                    </p>
                  </li>
                )}

                {selected.internalAdminNote && (
                  <li className="relative">
                    <span className="absolute -start-[25px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-surface bg-ink-muted" />
                    <div className="flex flex-wrap items-center gap-2 text-[11.5px] font-bold text-ink">
                      <span>{t('catalogs:suggestions.internalNoteLabel')}</span>
                      <span className="rounded-full border border-line bg-surface-subtle px-2 py-0.5 text-[10.5px] font-bold text-ink-muted">
                        {t('catalogs:suggestions.internalOnlyBadge')}
                      </span>
                    </div>
                    <p className="mt-1 text-[13px] font-medium text-ink-secondary">
                      {selected.internalAdminNote}
                    </p>
                  </li>
                )}

                {selected.lastClarificationReply && (
                  <li className="relative">
                    <span className="absolute -start-[25px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-surface bg-primary" />
                    <div className="flex flex-wrap items-center gap-2 text-[11.5px] font-bold text-primary-text">
                      <span>{t('catalogs:suggestions.clarificationReplyLabel')}</span>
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

            {/* Moderation Actions */}
            {!isSelectedClosed && (
              <section className="space-y-3 border-t border-line-subtle pt-4">
                {actionMode === 'MatchExisting' ? (
                  <div className="space-y-2.5">
                    <p className="text-[12px] font-medium text-ink-muted">
                      {t('catalogs:suggestions.matchHint')}
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="min-w-[220px] flex-1">
                        <SearchableSelect
                          aria-label={t('catalogs:suggestions.selectExistingPlaceholder')}
                          emptyPrompt={t('catalogs:suggestions.selectExistingPlaceholder')}
                          value={selectedMatchItemId}
                          onValueChange={setSelectedMatchItemId}
                          items={selectedCategoryItems.map((it) => ({
                            value: it.cargoItemTypeId,
                            label: isEn ? it.nameEn : it.nameAr,
                            keywords: `${it.code} ${it.hsCodePrefix ?? ''}`.trim(),
                          }))}
                          className="admin-input w-full px-3 text-[13px]"
                        />
                      </div>
                      <button
                        type="button"
                        disabled={!selectedMatchItemId || busy}
                        onClick={() =>
                          void runAction(selected, 'MatchExisting', {
                            matchedItemTypeId: selectedMatchItemId,
                          })
                        }
                        className="min-h-[40px] cursor-pointer rounded-[10px] bg-primary px-4 text-[12.5px] font-bold text-white hover:bg-primary-hover disabled:opacity-50"
                      >
                        {t('catalogs:suggestions.confirmMatch')}
                      </button>
                      <button
                        type="button"
                        onClick={resetActionState}
                        className="min-h-[40px] cursor-pointer rounded-[10px] border border-line px-3 text-[12.5px] font-bold text-ink-secondary"
                      >
                        {t('common:actions.cancel')}
                      </button>
                    </div>
                  </div>
                ) : actionMode === 'ReassignCategory' ? (
                  <div className="space-y-2.5">
                    <p className="text-[12px] font-medium text-ink-muted">
                      {t('catalogs:suggestions.reassignHint')}
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="min-w-[220px] flex-1">
                        <SearchableSelect
                          aria-label={t('catalogs:suggestions.selectCategoryPlaceholder')}
                          emptyPrompt={t('catalogs:suggestions.selectCategoryPlaceholder')}
                          value={selectedCategoryId}
                          onValueChange={setSelectedCategoryId}
                          items={categories
                            .filter((c) => c.isActive)
                            .map((c) => ({
                              value: c.cargoCategoryId,
                              label: isEn ? c.nameEn : c.nameAr,
                            }))}
                          className="admin-input w-full px-3 text-[13px]"
                        />
                      </div>
                      <button
                        type="button"
                        disabled={
                          !selectedCategoryId ||
                          selectedCategoryId === selected.cargoCategoryId ||
                          busy
                        }
                        onClick={() =>
                          void runAction(selected, 'ReassignCategory', {
                            newCargoCategoryId: selectedCategoryId,
                            internalNote: internalNote.trim() || undefined,
                          })
                        }
                        className="min-h-[40px] cursor-pointer rounded-[10px] bg-primary px-4 text-[12.5px] font-bold text-white hover:bg-primary-hover disabled:opacity-50"
                      >
                        {t('catalogs:suggestions.confirmReassign')}
                      </button>
                      <button
                        type="button"
                        onClick={resetActionState}
                        className="min-h-[40px] cursor-pointer rounded-[10px] border border-line px-3 text-[12.5px] font-bold text-ink-secondary"
                      >
                        {t('common:actions.cancel')}
                      </button>
                    </div>
                    <div>
                      <label
                        htmlFor={`suggestion-reassign-internal-${selected.suggestionId}`}
                        className="mb-1 block text-[11.5px] font-bold text-ink-muted"
                      >
                        {t('catalogs:suggestions.internalNoteLabel')}
                      </label>
                      <textarea
                        id={`suggestion-reassign-internal-${selected.suggestionId}`}
                        rows={2}
                        value={internalNote}
                        onChange={(e) => setInternalNote(e.target.value)}
                        placeholder={t('catalogs:suggestions.internalNotePlaceholder')}
                        className="admin-input w-full px-3 py-2 text-[13px]"
                      />
                    </div>
                  </div>
                ) : actionMode !== null ? (
                  <div className="space-y-2.5">
                    <p className="text-[12px] font-medium text-ink-muted">
                      {actionMode === 'Reject'
                        ? t('catalogs:suggestions.rejectHint')
                        : actionMode === 'ReferToSafety'
                          ? t('catalogs:suggestions.referSafetyHint')
                          : t('catalogs:suggestions.clarifyHint')}
                    </p>
                    {actionMode !== 'ReferToSafety' && (
                      <div>
                        <label
                          htmlFor={`suggestion-user-note-${selected.suggestionId}`}
                          className="mb-1 block text-[11.5px] font-bold text-ink"
                        >
                          {t('catalogs:suggestions.adminNoteLabel')}
                        </label>
                        <textarea
                          id={`suggestion-user-note-${selected.suggestionId}`}
                          rows={2}
                          value={adminNote}
                          onChange={(e) => setAdminNote(e.target.value)}
                          placeholder={t('catalogs:suggestions.notePlaceholder')}
                          className="admin-input w-full px-3 py-2 text-[13px]"
                        />
                      </div>
                    )}
                    <div>
                      <label
                        htmlFor={`suggestion-internal-note-${selected.suggestionId}`}
                        className="mb-1 block text-[11.5px] font-bold text-ink-muted"
                      >
                        {actionMode === 'ReferToSafety'
                          ? t('catalogs:suggestions.safetyInternalNoteLabel')
                          : t('catalogs:suggestions.internalNoteLabel')}
                      </label>
                      <textarea
                        id={`suggestion-internal-note-${selected.suggestionId}`}
                        rows={2}
                        value={internalNote}
                        onChange={(e) => setInternalNote(e.target.value)}
                        placeholder={t('catalogs:suggestions.internalNotePlaceholder')}
                        className="admin-input w-full px-3 py-2 text-[13px]"
                      />
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={
                          busy ||
                          ((actionMode === 'Reject' || actionMode === 'NeedsClarification') &&
                            adminNote.trim().length < 5)
                        }
                        onClick={() =>
                          void runAction(selected, actionMode, {
                            adminNote: actionMode === 'ReferToSafety' ? undefined : adminNote.trim() || undefined,
                            internalNote: internalNote.trim() || undefined,
                          })
                        }
                        className={`min-h-[40px] cursor-pointer rounded-[10px] px-4 text-[12.5px] font-bold text-white disabled:opacity-50 ${
                          actionMode === 'Reject'
                            ? 'bg-danger hover:opacity-90'
                            : 'bg-primary hover:bg-primary-hover'
                        }`}
                      >
                        {t('catalogs:suggestions.confirmAction')}
                      </button>
                      <button
                        type="button"
                        onClick={resetActionState}
                        className="min-h-[40px] cursor-pointer rounded-[10px] border border-line px-3 text-[12.5px] font-bold text-ink-secondary"
                      >
                        {t('common:actions.cancel')}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        const target = selected;
                        closeModal();
                        onApproveCreate(target);
                      }}
                      className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-[10px] bg-primary px-4 text-[12.5px] font-bold text-white hover:bg-primary-hover disabled:opacity-50"
                    >
                      <AppIcon name="check" size="xs" />
                      <span>{t('catalogs:suggestions.actions.approve')}</span>
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setActionMode('MatchExisting')}
                      className="min-h-[40px] cursor-pointer rounded-[10px] border border-line bg-surface px-3 text-[12.5px] font-bold text-ink hover:bg-surface-subtle"
                    >
                      {t('catalogs:suggestions.actions.matchExisting')}
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        setSelectedCategoryId(selected.cargoCategoryId);
                        setActionMode('ReassignCategory');
                      }}
                      className="min-h-[40px] cursor-pointer rounded-[10px] border border-line bg-surface px-3 text-[12.5px] font-bold text-ink-secondary hover:bg-surface-subtle"
                    >
                      {t('catalogs:suggestions.actions.reassignCategory')}
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        setAdminNote('');
                        setActionMode('NeedsClarification');
                      }}
                      className="min-h-[40px] cursor-pointer rounded-[10px] border border-line bg-surface px-3 text-[12.5px] font-bold text-ink-secondary hover:bg-surface-subtle"
                    >
                      {t('catalogs:suggestions.actions.clarify')}
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        setAdminNote('');
                        setActionMode('ReferToSafety');
                      }}
                      className="min-h-[40px] cursor-pointer rounded-[10px] border border-warning/40 bg-warning-soft px-3 text-[12.5px] font-bold text-warning"
                    >
                      {t('catalogs:suggestions.actions.referSafety')}
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        setAdminNote('');
                        setActionMode('Reject');
                      }}
                      className="min-h-[40px] cursor-pointer rounded-[10px] border border-line bg-surface px-3 text-[12.5px] font-bold text-danger hover:bg-danger-soft"
                    >
                      {t('catalogs:suggestions.actions.reject')}
                    </button>
                  </div>
                )}
              </section>
            )}
          </div>
        )}
      </CenteredModal>
    </>
  );
}
