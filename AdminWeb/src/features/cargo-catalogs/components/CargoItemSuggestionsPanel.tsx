import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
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

/**
 * Zero-PII shipper suggestion moderation queue.
 * Never displays shipper phone, email, user ID, or direct load links.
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
  const categoryMap = new Map(categories.map((c) => [c.cargoCategoryId, c]));
  const [matchingId, setMatchingId] = useState<string | null>(null);
  const [selectedMatchItemId, setSelectedMatchItemId] = useState<string>('');
  const [reassigningId, setReassigningId] = useState<string | null>(null);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('');
  const [pendingDecision, setPendingDecision] = useState<{
    suggestionId: string;
    action: 'NeedsClarification' | 'ReferToSafety' | 'Reject';
  } | null>(null);
  const [adminNote, setAdminNote] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const setEditing = (next: boolean) => {
    onEditingChange?.(next);
  };

  const accountLabel = (type: string) => {
    if (type === 'SHIPPER_BUSINESS') return t('catalogs:badges.audienceCommercial');
    if (type === 'TRANSPORT_PARTNER') return t('catalogs:badges.audiencePartner');
    return t('catalogs:badges.audienceIndividual');
  };

  if (loading) {
    return (
      <div className="grid gap-3 md:grid-cols-2">
        {[1, 2].map((n) => (
          <div
            key={n}
            className="h-36 animate-pulse rounded-[16px] border border-line-subtle bg-surface"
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
      newCargoCategoryId?: string;
    },
  ) => {
    setBusyId(s.suggestionId);
    try {
      await onReviewAction(s, action, options);
      setMatchingId(null);
      setSelectedMatchItemId('');
      setReassigningId(null);
      setSelectedCategoryId('');
      setPendingDecision(null);
      setAdminNote('');
      setEditing(false);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="grid gap-3 md:grid-cols-2">
      {suggestions.map((s) => {
        const cat = categoryMap.get(s.cargoCategoryId);
        const isClosed =
          s.status === 'Approved' ||
          s.status === 'MatchedExisting' ||
          s.status === 'Rejected' ||
          s.status === 'Withdrawn';
        const isMatching = matchingId === s.suggestionId;
        const isReassigning = reassigningId === s.suggestionId;
        const activeDecision =
          pendingDecision?.suggestionId === s.suggestionId ? pendingDecision : null;
        const categoryItems = itemTypes.filter(
          (i) => i.cargoCategoryId === s.cargoCategoryId && i.isActive,
        );

        return (
          <article
            key={s.suggestionId}
            className="flex flex-col justify-between gap-3 rounded-[16px] border border-line-subtle bg-surface p-4"
          >
            <div className="space-y-2">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3 className="text-[15px] font-extrabold text-ink">
                    {s.proposedName}
                  </h3>
                  <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[12px] font-semibold text-ink-muted">
                    <span>{cat ? (isEn ? cat.nameEn : cat.nameAr) : '—'}</span>
                    <span>•</span>
                    <span>{accountLabel(s.submittedAccountType)}</span>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="rounded-full bg-primary-soft px-2.5 py-0.5 text-[11.5px] font-extrabold text-primary-text tabular-nums">
                    ×{s.occurrenceCount}
                  </span>
                  {(s.appealCount ?? 0) > 0 && (
                    <StatusBadge
                      label={t('catalogs:suggestions.appealedBadge', { count: s.appealCount })}
                      tone="info"
                    />
                  )}
                  <StatusBadge
                    label={t(`catalogs:suggestions.status.${s.status}`)}
                    tone={STATUS_TONE[s.status]}
                  />
                </div>
              </div>

              {s.shortDescription && (
                <p className="rounded-[10px] bg-surface-subtle px-3 py-2 text-[12.5px] font-medium text-ink-secondary">
                  {s.shortDescription}
                </p>
              )}

              {s.appealJustification && (
                <p className="rounded-[10px] border border-info/30 bg-info-soft px-3 py-2 text-[12px] font-semibold text-ink">
                  <span className="font-bold">
                    {t('catalogs:suggestions.appealJustificationLabel')}:{' '}
                  </span>
                  {s.appealJustification}
                </p>
              )}

              {s.lastClarificationReply && (
                <p className="rounded-[10px] border border-primary/25 bg-primary-soft px-3 py-2 text-[12px] font-semibold text-ink">
                  <span className="font-bold">
                    {t('catalogs:suggestions.clarificationReplyLabel')}:{' '}
                  </span>
                  {s.lastClarificationReply}
                </p>
              )}

              {s.adminResolutionNote && (
                <p className="rounded-[10px] border border-line-subtle bg-surface-subtle px-3 py-2 text-[12px] font-semibold text-ink-secondary">
                  <span className="font-bold text-ink">
                    {t('catalogs:suggestions.adminNoteLabel')}:{' '}
                  </span>
                  {s.adminResolutionNote}
                </p>
              )}

              {s.safetyReviewId && (
                <div>
                  <Link
                    to={`/operations/safety-review?reviewId=${encodeURIComponent(s.safetyReviewId)}`}
                    className="inline-flex items-center gap-1.5 rounded-[8px] border border-warning/40 bg-warning-soft px-2.5 py-1 text-[11.5px] font-bold text-warning hover:opacity-90"
                  >
                    <AppIcon name="shield" size="xs" />
                    <span>{t('catalogs:suggestions.openSafetyTicket')}</span>
                  </Link>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-3 text-[11.5px] font-semibold text-ink-faint">
                <span>
                  {t('catalogs:suggestions.firstSeen')}:{' '}
                  {new Date(s.firstSeenAtUtc).toLocaleDateString(
                    isEn ? 'en-GB' : 'ar-YE',
                  )}
                </span>
                <span>
                  {t('catalogs:suggestions.lastSeen')}:{' '}
                  {new Date(s.lastSeenAtUtc).toLocaleDateString(
                    isEn ? 'en-GB' : 'ar-YE',
                  )}
                </span>
              </div>
            </div>

            {!isClosed && (
              <div className="space-y-2 border-t border-line-subtle pt-3">
                {isMatching ? (
                  <div className="space-y-2">
                    <p className="text-[11.5px] font-medium text-ink-muted">
                      {t('catalogs:suggestions.matchHint')}
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="min-w-[200px] flex-1">
                        <SearchableSelect
                          aria-label={t('catalogs:suggestions.selectExistingPlaceholder')}
                          emptyPrompt={t('catalogs:suggestions.selectExistingPlaceholder')}
                          value={selectedMatchItemId}
                          onValueChange={setSelectedMatchItemId}
                          items={categoryItems.map((it) => ({
                            value: it.cargoItemTypeId,
                            label: isEn ? it.nameEn : it.nameAr,
                            keywords: `${it.code} ${it.hsCodePrefix ?? ''}`.trim(),
                          }))}
                          className="admin-input w-full px-3 text-[12.5px]"
                        />
                      </div>
                      <button
                        type="button"
                        disabled={!selectedMatchItemId || busyId === s.suggestionId}
                        onClick={() =>
                          void runAction(s, 'MatchExisting', {
                            matchedItemTypeId: selectedMatchItemId,
                          })
                        }
                        className="cursor-pointer rounded-[10px] bg-primary px-3 py-1.5 text-[12px] font-bold text-white disabled:opacity-50"
                      >
                        {t('catalogs:suggestions.confirmMatch')}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setMatchingId(null);
                          setEditing(false);
                        }}
                        className="cursor-pointer rounded-[10px] border border-line px-2.5 py-1.5 text-[12px] font-bold text-ink-secondary"
                      >
                        {t('common:actions.cancel')}
                      </button>
                    </div>
                  </div>
                ) : isReassigning ? (
                  <div className="space-y-2">
                    <p className="text-[11.5px] font-medium text-ink-muted">
                      {t('catalogs:suggestions.reassignHint')}
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="min-w-[200px] flex-1">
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
                          className="admin-input w-full px-3 text-[12.5px]"
                        />
                      </div>
                      <button
                        type="button"
                        disabled={
                          !selectedCategoryId ||
                          selectedCategoryId === s.cargoCategoryId ||
                          busyId === s.suggestionId
                        }
                        onClick={() =>
                          void runAction(s, 'ReassignCategory', {
                            newCargoCategoryId: selectedCategoryId,
                          })
                        }
                        className="cursor-pointer rounded-[10px] bg-primary px-3 py-1.5 text-[12px] font-bold text-white disabled:opacity-50"
                      >
                        {t('catalogs:suggestions.confirmReassign')}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setReassigningId(null);
                          setSelectedCategoryId('');
                          setEditing(false);
                        }}
                        className="cursor-pointer rounded-[10px] border border-line px-2.5 py-1.5 text-[12px] font-bold text-ink-secondary"
                      >
                        {t('common:actions.cancel')}
                      </button>
                    </div>
                  </div>
                ) : activeDecision ? (
                  <div className="space-y-2">
                    <p className="text-[11.5px] font-medium text-ink-muted">
                      {activeDecision.action === 'Reject'
                        ? t('catalogs:suggestions.rejectHint')
                        : activeDecision.action === 'ReferToSafety'
                          ? t('catalogs:suggestions.referSafetyHint')
                          : t('catalogs:suggestions.clarifyHint')}
                    </p>
                    <input
                      type="text"
                      value={adminNote}
                      onChange={(e) => setAdminNote(e.target.value)}
                      placeholder={t('catalogs:suggestions.notePlaceholder')}
                      className="admin-input w-full px-3 text-[12.5px]"
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={busyId === s.suggestionId}
                        onClick={() =>
                          void runAction(s, activeDecision.action, {
                            adminNote: adminNote.trim() || undefined,
                          })
                        }
                        className={`cursor-pointer rounded-[10px] px-3 py-1.5 text-[12px] font-bold text-white disabled:opacity-50 ${
                          activeDecision.action === 'Reject'
                            ? 'bg-danger hover:opacity-90'
                            : 'bg-primary hover:bg-primary-hover'
                        }`}
                      >
                        {t('catalogs:suggestions.confirmAction')}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setPendingDecision(null);
                          setAdminNote('');
                          setEditing(false);
                        }}
                        className="cursor-pointer rounded-[10px] border border-line px-2.5 py-1.5 text-[12px] font-bold text-ink-secondary"
                      >
                        {t('common:actions.cancel')}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      disabled={busyId === s.suggestionId}
                      onClick={() => onApproveCreate(s)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-[10px] bg-primary px-3 py-1.5 text-[12px] font-bold text-white hover:bg-primary-hover"
                    >
                      <AppIcon name="check" size="xs" />
                      <span>{t('catalogs:suggestions.actions.approve')}</span>
                    </button>
                    <button
                      type="button"
                      disabled={busyId === s.suggestionId}
                      onClick={() => {
                        setPendingDecision(null);
                        setReassigningId(null);
                        setMatchingId(s.suggestionId);
                        setEditing(true);
                      }}
                      className="cursor-pointer rounded-[10px] border border-line bg-surface px-2.5 py-1.5 text-[12px] font-bold text-ink hover:bg-surface-subtle"
                    >
                      {t('catalogs:suggestions.actions.matchExisting')}
                    </button>
                    <button
                      type="button"
                      disabled={busyId === s.suggestionId}
                      onClick={() => {
                        setPendingDecision(null);
                        setMatchingId(null);
                        setSelectedCategoryId(s.cargoCategoryId);
                        setReassigningId(s.suggestionId);
                        setEditing(true);
                      }}
                      className="cursor-pointer rounded-[10px] border border-line bg-surface px-2.5 py-1.5 text-[12px] font-bold text-ink-secondary hover:bg-surface-subtle"
                    >
                      {t('catalogs:suggestions.actions.reassignCategory')}
                    </button>
                    <button
                      type="button"
                      disabled={busyId === s.suggestionId}
                      onClick={() => {
                        setMatchingId(null);
                        setReassigningId(null);
                        setAdminNote('');
                        setPendingDecision({
                          suggestionId: s.suggestionId,
                          action: 'NeedsClarification',
                        });
                        setEditing(true);
                      }}
                      className="cursor-pointer rounded-[10px] border border-line bg-surface px-2.5 py-1.5 text-[12px] font-bold text-ink-secondary hover:bg-surface-subtle"
                    >
                      {t('catalogs:suggestions.actions.clarify')}
                    </button>
                    <button
                      type="button"
                      disabled={busyId === s.suggestionId}
                      onClick={() => {
                        setMatchingId(null);
                        setReassigningId(null);
                        setAdminNote('');
                        setPendingDecision({
                          suggestionId: s.suggestionId,
                          action: 'ReferToSafety',
                        });
                        setEditing(true);
                      }}
                      className="cursor-pointer rounded-[10px] border border-warning/40 bg-warning-soft px-2.5 py-1.5 text-[12px] font-bold text-warning"
                    >
                      {t('catalogs:suggestions.actions.referSafety')}
                    </button>
                    <button
                      type="button"
                      disabled={busyId === s.suggestionId}
                      onClick={() => {
                        setMatchingId(null);
                        setReassigningId(null);
                        setAdminNote('');
                        setPendingDecision({
                          suggestionId: s.suggestionId,
                          action: 'Reject',
                        });
                        setEditing(true);
                      }}
                      className="cursor-pointer rounded-[10px] border border-line bg-surface px-2.5 py-1.5 text-[12px] font-bold text-danger hover:bg-danger-soft"
                    >
                      {t('catalogs:suggestions.actions.reject')}
                    </button>
                  </div>
                )}
              </div>
            )}
          </article>
        );
      })}
    </div>
  );
}
