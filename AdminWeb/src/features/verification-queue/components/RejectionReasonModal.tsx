import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAdminStore } from '../../../shared/admin/adminStore.ts';
import { useActiveWorkScope } from '../../../shared/auth/sessionManager.ts';
import type {
  VerificationRejectionReason,
  VerificationSectionType,
} from '../../../shared/admin/types.ts';
import { fetchAdminRejectionReasonsApi } from '../../../shared/api/verificationAdminApi.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { useEscapeLayer } from '../../../shared/keyboard/useEscapeLayer.ts';
import { filterRejectionReasonsForSection } from '../domain/dossierReviewState.ts';

interface RejectionReasonModalProps {
  sectionType: VerificationSectionType;
  sectionTitle: string;
  initialSelectedCode?: string | null;
  onConfirm: (reason: VerificationRejectionReason) => void;
  onCancel: () => void;
}

export function RejectionReasonModal({
  sectionType,
  sectionTitle,
  initialSelectedCode,
  onConfirm,
  onCancel,
}: RejectionReasonModalProps) {
  const { t, i18n } = useTranslation('admin');
  const { accessToken } = useAdminStore();
  const isAr = !i18n.language.startsWith('en');

  const [reasons, setReasons] = useState<VerificationRejectionReason[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [selectedCode, setSelectedCode] = useState<string>(
    initialSelectedCode ?? '',
  );
  const [validationError, setValidationError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  useEscapeLayer({ active: true, onDismiss: onCancel });
  useActiveWorkScope(true);

  useEffect(() => {
    if (!accessToken) return;
    let active = true;

    void fetchAdminRejectionReasonsApi(accessToken, true, i18n.language).then(
      (res) => {
        if (!active) return;
        setLoading(false);
        if (!res.ok || !res.data) {
          setLoadError(true);
          return;
        }
        setLoadError(false);
        const mapped: VerificationRejectionReason[] = res.data.map((r) => ({
          code: r.code,
          titleAr: r.titleAr,
          titleEn: r.titleEn,
          descriptionAr: r.descriptionAr,
          descriptionEn: r.descriptionEn,
          defaultRejectType: r.defaultRejectType,
          applicableSections:
            r.applicableSections as VerificationSectionType[],
          isActive: r.isActive,
          sortOrder: r.sortOrder,
        }));
        setReasons(filterRejectionReasonsForSection(mapped, sectionType));
      },
    );

    return () => {
      active = false;
    };
  }, [accessToken, i18n.language, reloadTick, sectionType]);

  const handleConfirm = () => {
    const chosen = reasons.find((r) => r.code === selectedCode);
    if (!chosen) {
      setValidationError(t('queue.rejectionModal.selectRequired'));
      return;
    }
    onConfirm(chosen);
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-[#0F172A]/50 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
    >
      <div
        dir={isAr ? 'rtl' : 'ltr'}
        className="flex max-h-[90vh] w-full max-w-[580px] flex-col rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] shadow-xl dark:border-[#334155] dark:bg-[#1E293B]"
      >
        <div className="flex items-start justify-between gap-3 border-b border-[#E2E8F0] px-5 py-4 dark:border-[#334155]">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[6px] border border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]">
              <AppIcon name="xCircle" size="md" />
            </span>
            <div>
              <h3 className="text-[16px] font-bold text-[#14213D] dark:text-[#F1F5F9]">
                {t('queue.rejectionModal.title')}
              </h3>
              <p className="mt-0.5 text-[12.5px] text-[#64748B] dark:text-[#94A3B8]">
                {t('queue.rejectionModal.subtitle', { section: sectionTitle })}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onCancel}
            aria-label={t('queue.cancel')}
            className="cursor-pointer rounded-[6px] p-1.5 text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A] dark:hover:bg-[#334155]"
          >
            <AppIcon name="close" size="sm" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          {loading ? (
            <div className="py-10 text-center text-[13px] font-semibold text-[#64748B]">
              {t('queue.rejectionModal.loading')}
            </div>
          ) : loadError ? (
            <div className="flex flex-col items-center gap-3 rounded-[6px] border border-[#FECACA] bg-[#FEF2F2] p-5 text-center">
              <p className="text-[13px] font-semibold text-[#991B1B]">
                {t('queue.rejectionModal.loadError')}
              </p>
              <button
                type="button"
                onClick={() => {
                  setLoading(true);
                  setLoadError(false);
                  setReloadTick((n) => n + 1);
                }}
                className="cursor-pointer rounded-[6px] border border-[#FCA5A5] bg-[#FFFFFF] px-3.5 py-1.5 text-[12.5px] font-bold text-[#B91C1C] hover:bg-[#FEF2F2]"
              >
                {t('queue.rejectionModal.retry')}
              </button>
            </div>
          ) : reasons.length === 0 ? (
            <div className="py-10 text-center text-[13px] font-medium text-[#64748B]">
              {t('queue.rejectionModal.empty')}
            </div>
          ) : (
            <div className="space-y-2.5">
              {reasons.map((reason) => {
                const isSelected = selectedCode === reason.code;
                const isFinal = reason.defaultRejectType === 'FINAL';
                const title = isAr ? reason.titleAr : reason.titleEn;
                const description = isAr
                  ? reason.descriptionAr
                  : reason.descriptionEn;

                return (
                  <button
                    key={reason.code}
                    type="button"
                    onClick={() => {
                      setSelectedCode(reason.code);
                      setValidationError(null);
                    }}
                    className={[
                      'flex w-full cursor-pointer items-start justify-between gap-3 rounded-[6px] border p-3.5 text-start transition-colors',
                      isSelected
                        ? isFinal
                          ? 'border-[#DC2626] bg-[#FEF2F2] dark:border-[#EF4444] dark:bg-[#450A0A]/40'
                          : 'border-[#0054A6] bg-[#EFF6FF] dark:border-[#6366F1] dark:bg-[#312E81]/30'
                        : 'border-[#E2E8F0] bg-[#FFFFFF] hover:bg-[#F8FAFC] dark:border-[#334155] dark:bg-[#0F172A]/40 dark:hover:bg-[#334155]/40',
                    ].join(' ')}
                  >
                    <div className="flex items-start gap-3">
                      <span
                        className={[
                          'mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border',
                          isSelected
                            ? isFinal
                              ? 'border-[#DC2626] bg-[#DC2626] text-[#FFFFFF]'
                              : 'border-[#0054A6] bg-[#0054A6] text-[#FFFFFF]'
                            : 'border-[#CBD5E1] bg-[#FFFFFF]',
                        ].join(' ')}
                      >
                        {isSelected && <AppIcon name="check" size="xs" />}
                      </span>
                      <div>
                        <div className="text-[13.5px] font-bold text-[#14213D] dark:text-[#F1F5F9]">
                          {title}
                        </div>
                        {description && (
                          <p className="mt-0.5 text-[12px] text-[#64748B] dark:text-[#94A3B8]">
                            {description}
                          </p>
                        )}
                      </div>
                    </div>

                    {isFinal && (
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#FEE2E2] px-2.5 py-0.5 text-[11px] font-bold text-[#991B1B] dark:bg-[#7F1D1D] dark:text-[#FECACA]">
                        <AppIcon name="ban" size="xs" />
                        <span>{t('queue.rejectionModal.finalBanBadge')}</span>
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}

          {validationError && (
            <div className="mt-3 rounded-[6px] border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-[12.5px] font-bold text-[#991B1B]">
              {validationError}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-[#E2E8F0] px-5 py-3.5 dark:border-[#334155]">
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[38px] cursor-pointer rounded-[6px] border border-[#CBD5E1] bg-[#FFFFFF] px-4 py-1.5 text-[13px] font-bold text-[#475569] hover:bg-[#F8FAFC] dark:border-[#475569] dark:bg-[#1E293B] dark:text-[#E2E8F0]"
          >
            {t('queue.cancel')}
          </button>
          <button
            type="button"
            disabled={loading || loadError || reasons.length === 0}
            onClick={handleConfirm}
            className="min-h-[38px] cursor-pointer rounded-[6px] bg-[#DC2626] px-4 py-1.5 text-[13px] font-bold text-[#FFFFFF] transition-colors hover:bg-[#B91C1C] disabled:opacity-50"
          >
            {t('queue.actions.confirmSectionReject')}
          </button>
        </div>
      </div>
    </div>
  );
}
