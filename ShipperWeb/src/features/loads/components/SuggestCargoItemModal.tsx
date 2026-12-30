import { type FormEvent, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import {
  checkCargoItemSuggestionDuplicate,
  submitCargoItemSuggestion,
} from '../api/publicCatalogsApi.ts';
import type { CargoItemSuggestionCheckResult } from '../types/loads.types.ts';

export interface SuggestCargoItemModalProps {
  open: boolean;
  cargoCategoryId: string;
  categoryLabel: string;
  onClose: () => void;
}

/**
 * Smart cargo item suggestion modal supporting 3-tier deduplication:
 * 1) Official item / merged alias match
 * 2) Active suggestion match (+1 follow for notifications)
 * 3) Previously rejected soft block with reason + explicit appeal justification
 */
export function SuggestCargoItemModal({
  open,
  cargoCategoryId,
  categoryLabel,
  onClose,
}: SuggestCargoItemModalProps) {
  const { t, i18n } = useTranslation('loads');
  const isEn = i18n.language.toLowerCase().startsWith('en');
  const [proposedName, setProposedName] = useState('');
  const [shortDescription, setShortDescription] = useState('');
  const [dupResult, setDupResult] =
    useState<CargoItemSuggestionCheckResult | null>(null);
  const [showAppeal, setShowAppeal] = useState(false);
  const [appealJustification, setAppealJustification] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedState, setSubmittedState] =
    useState<CargoItemSuggestionCheckResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !cargoCategoryId) return;
    const trimmed = proposedName.trim();
    if (trimmed.length < 2) return;

    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      void checkCargoItemSuggestionDuplicate(
        cargoCategoryId,
        trimmed,
        controller.signal,
      )
        .then((res) => {
          setDupResult(res);
          if (res.matchKind !== 'RejectedSuggestion') setShowAppeal(false);
        })
        .catch(() => {
          // Backend also enforces duplicate prevention on submit.
        });
    }, 350);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [cargoCategoryId, open, proposedName]);

  if (!open) return null;

  const isExistingOfficial = dupResult?.matchKind === 'ExistingItem';
  const isRejectedDup = dupResult?.matchKind === 'RejectedSuggestion';

  const handleClose = () => {
    setProposedName('');
    setShortDescription('');
    setDupResult(null);
    setShowAppeal(false);
    setAppealJustification('');
    setSubmittedState(null);
    setError(null);
    onClose();
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = proposedName.trim();
    if (!trimmed) {
      setError(t('editor.cargo.suggestion.nameRequired'));
      return;
    }
    if (isExistingOfficial) return;
    if (isRejectedDup && !showAppeal) {
      setShowAppeal(true);
      return;
    }
    if (isRejectedDup && showAppeal && appealJustification.trim().length < 5) {
      setError(t('editor.cargo.suggestion.appealRequired'));
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const res = await submitCargoItemSuggestion({
        cargoCategoryId,
        proposedName: trimmed,
        shortDescription: shortDescription.trim() || null,
        isAppeal: isRejectedDup && showAppeal,
        appealJustification:
          isRejectedDup && showAppeal ? appealJustification.trim() : null,
      });
      if (res.matchKind === 'RejectedSuggestion' && !showAppeal) {
        setDupResult(res);
        setShowAppeal(true);
        return;
      }
      setSubmittedState(res);
    } catch {
      setError(t('editor.cargo.suggestion.submitFailed'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t('editor.cargo.suggestion.title')}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
      onClick={handleClose}
    >
      <div
        className="w-full max-w-md rounded-[18px] border border-line-subtle bg-surface p-5 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between gap-2">
          <div>
            <h2 className="text-[16px] font-extrabold text-ink">
              {t('editor.cargo.suggestion.title')}
            </h2>
            <p className="text-[12px] font-semibold text-ink-muted">
              {categoryLabel}
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label={t('editor.cargo.suggestion.close')}
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-ink-muted hover:bg-surface-subtle"
          >
            <AppIcon name="close" size="sm" />
          </button>
        </div>

        {submittedState ? (
          <div className="space-y-4">
            <div className="rounded-[12px] border border-primary/25 bg-primary-soft p-3.5 text-[13px] font-bold text-primary-text">
              {submittedState.matchKind === 'AppealSubmitted'
                ? t('editor.cargo.suggestion.appealSubmittedSuccess')
                : submittedState.duplicateFound
                  ? t('editor.cargo.suggestion.duplicateRecorded', {
                      name: submittedState.proposedName ?? proposedName,
                      count: submittedState.occurrenceCount ?? 1,
                    })
                  : t('editor.cargo.suggestion.submittedSuccess')}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Link
                to="/cargo-suggestions"
                onClick={handleClose}
                className="text-[12.5px] font-bold text-primary hover:underline"
              >
                {t('editor.cargo.suggestion.viewMySuggestions')}
              </Link>
              <button
                type="button"
                onClick={handleClose}
                className="min-h-[40px] cursor-pointer rounded-[12px] bg-primary px-5 text-[13.5px] font-extrabold text-white hover:bg-primary-hover"
              >
                {t('editor.cargo.suggestion.done')}
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5">
            <p className="text-[12.5px] font-medium text-ink-secondary">
              {t('editor.cargo.suggestion.helper')}
            </p>

            {error && (
              <div className="rounded-[10px] border border-danger/30 bg-danger-soft px-3 py-2 text-[12.5px] font-bold text-danger">
                {error}
              </div>
            )}

            <div>
              <label
                htmlFor="suggest-item-name"
                className="mb-1 block text-[12.5px] font-bold text-ink-secondary"
              >
                {t('editor.cargo.suggestion.nameLabel')}
              </label>
              <input
                id="suggest-item-name"
                type="text"
                autoFocus
                value={proposedName}
                onChange={(e) => {
                  const val = e.target.value;
                  setProposedName(val);
                  if (val.trim().length < 2) {
                    setDupResult(null);
                    setShowAppeal(false);
                  }
                  setError(null);
                }}
                placeholder={t('editor.cargo.suggestion.namePlaceholder')}
                className="shipper-input px-3 text-[13.5px]"
              />
            </div>

            {dupResult?.duplicateFound && isExistingOfficial && (
              <div className="rounded-[10px] border border-success/30 bg-success-soft px-3 py-2.5 text-[12px] font-bold text-success-strong">
                {t('editor.cargo.suggestion.existingItemHint', {
                  name: isEn
                    ? (dupResult.matchedItemNameEn ?? dupResult.proposedName ?? proposedName)
                    : (dupResult.matchedItemNameAr ?? dupResult.proposedName ?? proposedName),
                })}
              </div>
            )}

            {dupResult?.duplicateFound && dupResult.matchKind === 'ActiveSuggestion' && (
              <div className="rounded-[10px] border border-warning/30 bg-warning-soft px-3 py-2 text-[12px] font-bold text-warning">
                {t('editor.cargo.suggestion.duplicateHint', {
                  name: dupResult.proposedName ?? proposedName,
                  count: dupResult.occurrenceCount ?? 1,
                })}
              </div>
            )}

            {dupResult?.duplicateFound && isRejectedDup && (
              <div className="space-y-2 rounded-[10px] border border-danger/30 bg-danger-soft px-3 py-2.5 text-[12px]">
                <p className="font-bold text-danger-strong">
                  {t('editor.cargo.suggestion.rejectedHint', {
                    reason:
                      dupResult.adminResolutionNote ||
                      t('editor.cargo.suggestion.noReasonProvided'),
                  })}
                </p>
                {!showAppeal && (
                  <button
                    type="button"
                    onClick={() => setShowAppeal(true)}
                    className="cursor-pointer text-[12px] font-extrabold text-primary underline"
                  >
                    {t('editor.cargo.suggestion.requestAppealBtn')}
                  </button>
                )}
              </div>
            )}

            {isRejectedDup && showAppeal ? (
              <div>
                <label
                  htmlFor="suggest-appeal-note"
                  className="mb-1 block text-[12.5px] font-bold text-ink-secondary"
                >
                  {t('editor.cargo.suggestion.appealLabel')}
                </label>
                <textarea
                  id="suggest-appeal-note"
                  rows={2}
                  value={appealJustification}
                  onChange={(e) => setAppealJustification(e.target.value)}
                  placeholder={t('editor.cargo.suggestion.appealPlaceholder')}
                  className="shipper-input h-auto px-3 py-2 text-[13px]"
                />
              </div>
            ) : (
              <div>
                <label
                  htmlFor="suggest-item-desc"
                  className="mb-1 block text-[12.5px] font-bold text-ink-secondary"
                >
                  {t('editor.cargo.suggestion.descLabel')}
                </label>
                <textarea
                  id="suggest-item-desc"
                  rows={2}
                  value={shortDescription}
                  onChange={(e) => setShortDescription(e.target.value)}
                  placeholder={t('editor.cargo.suggestion.descPlaceholder')}
                  className="shipper-input h-auto px-3 py-2 text-[13px]"
                />
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={handleClose}
                className="min-h-[40px] cursor-pointer rounded-[12px] border border-line px-4 text-[13px] font-bold text-ink-secondary hover:bg-surface-subtle"
              >
                {t('editor.cargo.suggestion.cancel')}
              </button>
              <button
                type="submit"
                disabled={submitting || isExistingOfficial}
                className="min-h-[40px] cursor-pointer rounded-[12px] bg-primary px-4 text-[13px] font-extrabold text-white hover:bg-primary-hover disabled:opacity-50"
              >
                {submitting
                  ? t('editor.cargo.suggestion.submitting')
                  : isRejectedDup && showAppeal
                    ? t('editor.cargo.suggestion.submitAppealBtn')
                    : dupResult?.matchKind === 'ActiveSuggestion'
                      ? t('editor.cargo.suggestion.followBtn')
                      : t('editor.cargo.suggestion.submit')}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
