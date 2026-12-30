import { type FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAdminStore } from '../../../shared/admin/adminStore.ts';
import type {
  VerificationRejectionReason,
  VerificationRejectType,
  VerificationSectionType,
} from '../../../shared/admin/types.ts';
import { resolveApiErrorMessage } from '../../../shared/api/errorMessages.ts';
import {
  fetchAdminRejectionReasonsApi,
  upsertAdminRejectionReasonApi,
} from '../../../shared/api/verificationAdminApi.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { useEscapeLayer } from '../../../shared/keyboard/useEscapeLayer.ts';
import { useToast } from '../../../shared/toast/toastContext.ts';

const ALL_SECTIONS: VerificationSectionType[] = [
  'PERSONAL_ID',
  'DRIVER_LICENSE',
  'COMMERCIAL_GUARANTEE',
  'COMPANY_DOCS',
  'TRANSPORT_LICENSE',
];

const CODE_REGEX = /^[A-Z0-9_]{2,60}$/;

type StatusFilter = 'ALL' | 'ACTIVE' | 'INACTIVE';

interface RejectionReasonsCatalogModalProps {
  onClose: () => void;
}

export function RejectionReasonsCatalogModal({
  onClose,
}: RejectionReasonsCatalogModalProps) {
  const { t, i18n } = useTranslation('admin');
  const { accessToken } = useAdminStore();
  const { showToast } = useToast();
  const isAr = !i18n.language.startsWith('en');

  const [reasons, setReasons] = useState<VerificationRejectionReason[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingCode, setEditingCode] = useState<string | null>(null);
  const [editingRowVersion, setEditingRowVersion] = useState<string | null>(null);
  const [editingDescriptionAr, setEditingDescriptionAr] = useState<string | null>(null);
  const [editingDescriptionEn, setEditingDescriptionEn] = useState<string | null>(null);

  const [code, setCode] = useState('');
  const [titleAr, setTitleAr] = useState('');
  const [titleEn, setTitleEn] = useState('');
  const [defaultRejectType, setDefaultRejectType] =
    useState<VerificationRejectType>('RETRY');
  const [applicableSections, setApplicableSections] = useState<
    VerificationSectionType[]
  >(ALL_SECTIONS);
  const [isActive, setIsActive] = useState(true);
  const [sortOrder, setSortOrder] = useState(10);

  const abortRef = useRef<AbortController | null>(null);

  useEscapeLayer({
    active: !isFormOpen,
    canDismiss: !saving,
    onDismiss: onClose,
  });

  useEscapeLayer({
    active: isFormOpen,
    canDismiss: !saving,
    onDismiss: () => setIsFormOpen(false),
  });

  const mapDtoToReason = useCallback(
    (
      rows: Array<{
        code: string;
        titleAr: string;
        titleEn: string;
        descriptionAr: string | null;
        descriptionEn: string | null;
        defaultRejectType: VerificationRejectType;
        applicableSections: string[];
        isActive: boolean;
        sortOrder: number;
        rowVersion?: string | null;
      }>,
    ): VerificationRejectionReason[] =>
      rows
        .map((r) => ({
          code: r.code,
          titleAr: r.titleAr,
          titleEn: r.titleEn,
          descriptionAr: r.descriptionAr,
          descriptionEn: r.descriptionEn,
          defaultRejectType: r.defaultRejectType,
          applicableSections: r.applicableSections as VerificationSectionType[],
          isActive: r.isActive,
          sortOrder: r.sortOrder,
          rowVersion: r.rowVersion ?? null,
        }))
        .sort((a, b) => a.sortOrder - b.sortOrder || a.code.localeCompare(b.code)),
    [],
  );

  const loadReasons = useCallback(async () => {
    if (!accessToken) return;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setLoadError(null);
    const res = await fetchAdminRejectionReasonsApi(
      accessToken,
      false,
      i18n.language,
      controller.signal,
    );
    if (controller.signal.aborted) return;

    setLoading(false);
    if (res.ok && res.data) {
      setReasons(mapDtoToReason(res.data));
      return;
    }
    setLoadError(
      resolveApiErrorMessage(res, (k) => t(k)) || t('queue.catalogManager.loadError'),
    );
  }, [accessToken, i18n.language, mapDtoToReason, t]);

  useEffect(() => {
    void loadReasons();
    return () => {
      abortRef.current?.abort();
    };
  }, [loadReasons]);

  const filteredReasons = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    return reasons.filter((item) => {
      if (statusFilter === 'ACTIVE' && !item.isActive) return false;
      if (statusFilter === 'INACTIVE' && item.isActive) return false;
      if (!query) return true;
      return (
        item.code.toLowerCase().includes(query) ||
        item.titleAr.toLowerCase().includes(query) ||
        item.titleEn.toLowerCase().includes(query)
      );
    });
  }, [reasons, searchTerm, statusFilter]);

  const clearFormError = () => {
    if (formError) setFormError(null);
  };

  const openCreateModal = () => {
    setEditingCode(null);
    setEditingRowVersion(null);
    setEditingDescriptionAr(null);
    setEditingDescriptionEn(null);
    setCode('');
    setTitleAr('');
    setTitleEn('');
    setDefaultRejectType('RETRY');
    setApplicableSections(ALL_SECTIONS);
    setIsActive(true);
    setSortOrder((reasons.length + 1) * 10);
    setFormError(null);
    setIsFormOpen(true);
  };

  const openEditModal = (item: VerificationRejectionReason) => {
    setEditingCode(item.code);
    setEditingRowVersion(item.rowVersion ?? null);
    setEditingDescriptionAr(item.descriptionAr);
    setEditingDescriptionEn(item.descriptionEn);
    setCode(item.code);
    setTitleAr(item.titleAr);
    setTitleEn(item.titleEn);
    setDefaultRejectType(item.defaultRejectType);
    setApplicableSections(item.applicableSections);
    setIsActive(item.isActive);
    setSortOrder(item.sortOrder);
    setFormError(null);
    setIsFormOpen(true);
  };

  const toggleSection = (sec: VerificationSectionType) => {
    clearFormError();
    setApplicableSections((prev) =>
      prev.includes(sec) ? prev.filter((s) => s !== sec) : [...prev, sec],
    );
  };

  const allSectionsSelected = applicableSections.length === ALL_SECTIONS.length;

  const toggleAllSections = () => {
    clearFormError();
    setApplicableSections(allSectionsSelected ? [] : ALL_SECTIONS);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!accessToken) return;
    const cleanCode = code.trim().toUpperCase();
    const cleanTitleAr = titleAr.trim();
    const cleanTitleEn = titleEn.trim();

    if (!cleanCode || !cleanTitleAr || !cleanTitleEn) {
      setFormError(t('queue.catalogManager.validationRequired'));
      return;
    }
    if (!CODE_REGEX.test(cleanCode)) {
      setFormError(t('queue.catalogManager.validationCodeFormat'));
      return;
    }
    if (applicableSections.length === 0) {
      setFormError(t('queue.catalogManager.validationSectionRequired'));
      return;
    }

    setSaving(true);
    setFormError(null);
    const res = await upsertAdminRejectionReasonApi(
      accessToken,
      {
        code: cleanCode,
        titleAr: cleanTitleAr,
        titleEn: cleanTitleEn,
        descriptionAr: editingCode ? editingDescriptionAr : null,
        descriptionEn: editingCode ? editingDescriptionEn : null,
        defaultRejectType,
        applicableSections,
        isActive,
        sortOrder: Number.isFinite(sortOrder) && sortOrder >= 0 ? sortOrder : 10,
        expectedRowVersion: editingCode ? editingRowVersion : null,
      },
      i18n.language,
    );
    setSaving(false);

    if (!res.ok) {
      setFormError(resolveApiErrorMessage(res, (k) => t(k)));
      return;
    }

    showToast(t('queue.catalogManager.savedToast'), 'success');
    setIsFormOpen(false);
    await loadReasons();
  };

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/60 p-4 backdrop-blur-[1px]"
        role="dialog"
        aria-modal="true"
        aria-labelledby="rejection-catalog-modal-title"
      >
        <div
          dir={isAr ? 'rtl' : 'ltr'}
          className="flex max-h-[92vh] w-full max-w-[1120px] flex-col overflow-hidden rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] shadow-xl dark:border-[#334155] dark:bg-[#1E293B]"
        >
          {/* Main Modal Header */}
          <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] px-6 py-4 dark:border-[#334155]">
            <div>
              <div className="flex items-center gap-2.5">
                <h2
                  id="rejection-catalog-modal-title"
                  className="text-[17px] font-bold text-[#14213D] dark:text-[#F1F5F9]"
                >
                  {t('queue.catalogManager.title')}
                </h2>
                <span
                  dir="ltr"
                  className="rounded-full bg-[#EAEEF4] px-2.5 py-0.5 text-[11.5px] font-bold tabular-nums text-[#00468C] dark:bg-[#334155] dark:text-[#B3CDEC]"
                >
                  {reasons.length}
                </span>
              </div>
              <p className="mt-0.5 text-[12.5px] text-[#64748B] dark:text-[#94A3B8]">
                {t('queue.catalogManager.subtitle')}
              </p>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={openCreateModal}
                className="inline-flex h-[38px] cursor-pointer items-center gap-2 rounded-[6px] bg-[#14B8A6] px-4 text-[13px] font-bold text-[#FFFFFF] transition-colors hover:bg-[#0D9488]"
              >
                <AppIcon name="plus" size="sm" />
                <span>{t('queue.catalogManager.addNew')}</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                disabled={saving}
                aria-label={t('common:actions.close', 'إغلاق')}
                className="flex h-[38px] w-[38px] cursor-pointer items-center justify-center rounded-[6px] border border-[#E2E8F0] text-[#64748B] hover:bg-[#F1F5F9] disabled:opacity-50 dark:border-[#334155] dark:text-[#94A3B8] dark:hover:bg-[#334155]"
              >
                <AppIcon name="x" size="sm" />
              </button>
            </div>
          </header>

          {/* Search & Status Filter Bar */}
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] bg-[#F8FAFC] px-6 py-3 dark:border-[#334155] dark:bg-[#0F172A]/50">
            <div className="relative min-w-[240px] flex-1 max-w-[420px]">
              <span className="pointer-events-none absolute inset-y-0 start-3 flex items-center text-[#64748B] dark:text-[#94A3B8]">
                <AppIcon name="search" size="xs" />
              </span>
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder={t('queue.catalogManager.searchPlaceholder')}
                className="h-[36px] w-full rounded-[6px] border border-[#CBD5E1] bg-[#FFFFFF] ps-8 pe-3 text-[12.5px] text-[#14213D] placeholder:text-[#94A3B8] focus:border-[#0054A6] focus:outline-none dark:border-[#475569] dark:bg-[#1E293B] dark:text-[#F1F5F9] dark:focus:border-[#6366F1]"
              />
            </div>

            <div className="inline-flex rounded-[6px] border border-[#CBD5E1] bg-[#FFFFFF] p-0.5 dark:border-[#475569] dark:bg-[#1E293B]">
              {(['ALL', 'ACTIVE', 'INACTIVE'] as StatusFilter[]).map((key) => {
                const selected = statusFilter === key;
                const label =
                  key === 'ALL'
                    ? t('queue.catalogManager.filterAll')
                    : key === 'ACTIVE'
                      ? t('queue.catalogManager.statusActive')
                      : t('queue.catalogManager.statusInactive');
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setStatusFilter(key)}
                    className={`cursor-pointer rounded-[4px] px-3 py-1 text-[12px] font-bold transition-colors ${
                      selected
                        ? 'bg-[#0054A6] text-[#FFFFFF] dark:bg-[#4F46E5]'
                        : 'text-[#64748B] hover:text-[#14213D] dark:text-[#94A3B8] dark:hover:text-[#F1F5F9]'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Table Body */}
          <div className="min-h-0 flex-1 overflow-y-auto p-6">
            {loading ? (
              <div className="py-12 text-center text-[13.5px] font-medium text-[#64748B] dark:text-[#94A3B8]">
                {t('common:loading', 'جاري التحميل...')}
              </div>
            ) : loadError ? (
              <div className="space-y-3 rounded-[6px] border border-[#FECACA] bg-[#FEF2F2] p-5 text-center dark:border-[#991B1B]/60 dark:bg-[#450A0A]/40">
                <p className="text-[13.5px] font-bold text-[#B91C1C] dark:text-[#FCA5A5]">
                  {loadError}
                </p>
                <button
                  type="button"
                  onClick={() => void loadReasons()}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-[6px] border border-[#FCA5A5] bg-[#FFFFFF] px-3.5 py-1.5 text-[12.5px] font-bold text-[#B91C1C] hover:bg-[#FEF2F2] dark:border-[#991B1B] dark:bg-[#1E293B] dark:text-[#FCA5A5]"
                >
                  <AppIcon name="refresh" size="xs" />
                  <span>{t('queue.catalogManager.retryBtn')}</span>
                </button>
              </div>
            ) : filteredReasons.length === 0 ? (
              <div className="rounded-[6px] border border-dashed border-[#CBD5E1] py-12 text-center text-[13.5px] text-[#64748B] dark:border-[#475569] dark:text-[#94A3B8]">
                {t('queue.catalogManager.empty')}
              </div>
            ) : (
              <div className="overflow-hidden rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] dark:border-[#334155] dark:bg-[#1E293B]">
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-start">
                    <thead>
                      <tr className="divide-x divide-[#E2E8F0] border-b border-[#E2E8F0] bg-[#F8FAFC] text-[12px] font-bold text-[#475569] dark:divide-[#334155] dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#94A3B8]">
                        <th className="whitespace-nowrap px-3.5 py-3 text-center">
                          {t('queue.catalogManager.colOrder')}
                        </th>
                        <th className="whitespace-nowrap px-4 py-3 text-start">
                          {t('queue.catalogManager.colCode')}
                        </th>
                        <th className="px-4 py-3 text-start">
                          {t('queue.catalogManager.colTitle')}
                        </th>
                        <th className="whitespace-nowrap px-4 py-3 text-start">
                          {t('queue.catalogManager.colRejectType')}
                        </th>
                        <th className="px-4 py-3 text-start">
                          {t('queue.catalogManager.colSections')}
                        </th>
                        <th className="whitespace-nowrap px-4 py-3 text-start">
                          {t('queue.catalogManager.colStatus')}
                        </th>
                        <th className="whitespace-nowrap px-4 py-3 text-start">
                          {t('queue.catalogManager.colAction')}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#334155]">
                      {filteredReasons.map((item) => {
                        const isAllSections =
                          item.applicableSections.length === ALL_SECTIONS.length;
                        return (
                          <tr
                            key={item.code}
                            className="divide-x divide-[#E2E8F0] transition-colors hover:bg-[#F8FAFC] dark:divide-[#334155] dark:hover:bg-[#0F172A]/60"
                          >
                            <td className="whitespace-nowrap px-3.5 py-3 text-center align-middle">
                              <span
                                dir="ltr"
                                className="font-mono text-[12.5px] font-bold tabular-nums text-[#64748B] dark:text-[#94A3B8]"
                              >
                                {item.sortOrder}
                              </span>
                            </td>
                            <td className="whitespace-nowrap px-4 py-3 align-middle">
                              <span
                                dir="ltr"
                                className="inline-block rounded bg-[#F1F5F9] px-2 py-0.5 font-mono text-[11.5px] font-bold text-[#334155] dark:bg-[#334155] dark:text-[#E2E8F0]"
                              >
                                {item.code}
                              </span>
                            </td>
                            <td className="px-4 py-3 align-middle">
                              <div className="font-bold text-[13.5px] text-[#14213D] dark:text-[#F1F5F9]">
                                {isAr ? item.titleAr : item.titleEn}
                              </div>
                              <div className="mt-0.5 text-[12px] text-[#64748B] dark:text-[#94A3B8]">
                                {isAr ? item.titleEn : item.titleAr}
                              </div>
                            </td>
                            <td className="whitespace-nowrap px-4 py-3 align-middle">
                              <span
                                className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11.5px] font-bold ${
                                  item.defaultRejectType === 'FINAL'
                                    ? 'bg-[#FEE2E2] text-[#991B1B] dark:bg-[#7F1D1D]/50 dark:text-[#FCA5A5]'
                                    : 'bg-[#FEF3C7] text-[#92400E] dark:bg-[#78350F]/50 dark:text-[#FDE68A]'
                                }`}
                              >
                                {item.defaultRejectType === 'FINAL'
                                  ? t('queue.review.rejectTypeFinal', 'حظر نهائي')
                                  : t('queue.review.rejectTypeRetry', 'قابل لإعادة الرفع')}
                              </span>
                            </td>
                            <td className="px-4 py-3 align-middle">
                              {isAllSections ? (
                                <span className="inline-block whitespace-nowrap rounded border border-[#CBD5E1] bg-[#F8FAFC] px-2 py-0.5 text-[11.5px] font-semibold text-[#334155] dark:border-[#475569] dark:bg-[#0F172A] dark:text-[#CBD5E1]">
                                  {t('queue.catalogManager.allSectionsBadge')}
                                </span>
                              ) : (
                                <div className="flex flex-wrap gap-1">
                                  {item.applicableSections.map((sec) => (
                                    <span
                                      key={sec}
                                      className="inline-block whitespace-nowrap rounded border border-[#E2E8F0] bg-[#F8FAFC] px-1.5 py-0.5 text-[11px] font-semibold text-[#475569] dark:border-[#475569] dark:bg-[#0F172A] dark:text-[#CBD5E1]"
                                    >
                                      {t(`queue.catalogManager.sections.${sec}`, sec)}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </td>
                            <td className="whitespace-nowrap px-4 py-3 align-middle">
                              <span
                                className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11.5px] font-bold ${
                                  item.isActive
                                    ? 'bg-[#D1FAE5] text-[#065F46] dark:bg-[#064E3B]/50 dark:text-[#6EE7B7]'
                                    : 'bg-[#E2E8F0] text-[#475569] dark:bg-[#334155] dark:text-[#94A3B8]'
                                }`}
                              >
                                {item.isActive
                                  ? t('queue.catalogManager.statusActive')
                                  : t('queue.catalogManager.statusInactive')}
                              </span>
                            </td>
                            <td className="whitespace-nowrap px-4 py-3 align-middle">
                              <button
                                type="button"
                                onClick={() => openEditModal(item)}
                                className="inline-flex h-[32px] cursor-pointer items-center gap-1.5 rounded-[6px] border border-[#CBD5E1] bg-[#FFFFFF] px-3 text-[12px] font-bold text-[#14213D] transition-colors hover:border-[#0054A6] hover:bg-[#EFF6FF] hover:text-[#0054A6] dark:border-[#475569] dark:bg-[#0F172A] dark:text-[#E2E8F0] dark:hover:border-[#6366F1] dark:hover:bg-[#312E81]/40 dark:hover:text-[#C7D2FE]"
                              >
                                <AppIcon name="edit" size="xs" />
                                <span>{t('queue.catalogManager.editBtn')}</span>
                              </button>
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
        </div>
      </div>

      {/* Dedicated Add / Edit Form Modal */}
      {isFormOpen && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-[#0F172A]/65 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="rejection-reason-form-title"
        >
          <div
            dir={isAr ? 'rtl' : 'ltr'}
            className="flex max-h-[90vh] w-full max-w-[620px] flex-col overflow-hidden rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] shadow-2xl dark:border-[#334155] dark:bg-[#1E293B]"
          >
            <header className="flex shrink-0 items-center justify-between gap-3 border-b border-[#E2E8F0] px-6 py-4 dark:border-[#334155]">
              <h3
                id="rejection-reason-form-title"
                className="text-[16px] font-bold text-[#14213D] dark:text-[#F1F5F9]"
              >
                {editingCode
                  ? t('queue.catalogManager.editReason')
                  : t('queue.catalogManager.addNew')}
              </h3>
              <button
                type="button"
                onClick={() => setIsFormOpen(false)}
                disabled={saving}
                aria-label={t('queue.catalogManager.cancelBtn')}
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-[6px] border border-[#E2E8F0] text-[#64748B] hover:bg-[#F1F5F9] disabled:opacity-50 dark:border-[#334155] dark:text-[#94A3B8] dark:hover:bg-[#334155]"
              >
                <AppIcon name="x" size="sm" />
              </button>
            </header>

            <form
              onSubmit={(e) => void handleSave(e)}
              noValidate
              className="flex min-h-0 flex-1 flex-col"
            >
              <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
                {formError && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-[6px] border border-[#FCA5A5] bg-[#FEF2F2] p-3 text-[12.5px] font-bold text-[#B91C1C] dark:border-[#991B1B]/60 dark:bg-[#450A0A]/40 dark:text-[#FCA5A5]"
                  >
                    <AppIcon name="shieldWarning" size="xs" className="mt-0.5 shrink-0" />
                    <span>{formError}</span>
                  </div>
                )}

                <div>
                  <label
                    htmlFor="catalog-reason-code"
                    className="mb-1.5 block text-[12.5px] font-bold text-[#334155] dark:text-[#CBD5E1]"
                  >
                    {t('queue.catalogManager.codeLabel')}{' '}
                    <span className="text-[#DC2626] dark:text-[#FCA5A5]">*</span>
                  </label>
                  <input
                    id="catalog-reason-code"
                    type="text"
                    dir="ltr"
                    maxLength={60}
                    disabled={editingCode !== null}
                    value={code}
                    onFocus={clearFormError}
                    onChange={(e) => {
                      clearFormError();
                      setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9_]/g, ''));
                    }}
                    placeholder={t('queue.catalogManager.codePlaceholder')}
                    className="w-full rounded-[6px] border border-[#CBD5E1] bg-[#FFFFFF] px-3 py-2 font-mono text-[13px] text-[#14213D] focus:border-[#0054A6] focus:outline-none disabled:cursor-not-allowed disabled:bg-[#F1F5F9] disabled:text-[#64748B] dark:border-[#475569] dark:bg-[#0F172A] dark:text-[#F1F5F9] dark:focus:border-[#6366F1] dark:disabled:bg-[#0F172A] dark:disabled:text-[#94A3B8]"
                  />
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="catalog-reason-title-ar"
                      className="mb-1.5 block text-[12.5px] font-bold text-[#334155] dark:text-[#CBD5E1]"
                    >
                      {t('queue.catalogManager.titleArLabel')}{' '}
                      <span className="text-[#DC2626] dark:text-[#FCA5A5]">*</span>
                    </label>
                    <input
                      id="catalog-reason-title-ar"
                      type="text"
                      maxLength={150}
                      value={titleAr}
                      onFocus={clearFormError}
                      onChange={(e) => {
                        clearFormError();
                        setTitleAr(e.target.value);
                      }}
                      className="w-full rounded-[6px] border border-[#CBD5E1] bg-[#FFFFFF] px-3 py-2 text-[13px] text-[#14213D] focus:border-[#0054A6] focus:outline-none dark:border-[#475569] dark:bg-[#0F172A] dark:text-[#F1F5F9] dark:focus:border-[#6366F1]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="catalog-reason-title-en"
                      className="mb-1.5 block text-[12.5px] font-bold text-[#334155] dark:text-[#CBD5E1]"
                    >
                      {t('queue.catalogManager.titleEnLabel')}{' '}
                      <span className="text-[#DC2626] dark:text-[#FCA5A5]">*</span>
                    </label>
                    <input
                      id="catalog-reason-title-en"
                      type="text"
                      dir="ltr"
                      maxLength={150}
                      value={titleEn}
                      onFocus={clearFormError}
                      onChange={(e) => {
                        clearFormError();
                        setTitleEn(e.target.value);
                      }}
                      className="w-full rounded-[6px] border border-[#CBD5E1] bg-[#FFFFFF] px-3 py-2 text-[13px] text-[#14213D] focus:border-[#0054A6] focus:outline-none dark:border-[#475569] dark:bg-[#0F172A] dark:text-[#F1F5F9] dark:focus:border-[#6366F1]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="catalog-reason-reject-type"
                      className="mb-1.5 block text-[12.5px] font-bold text-[#334155] dark:text-[#CBD5E1]"
                    >
                      {t('queue.catalogManager.rejectTypeLabel')}
                    </label>
                    <select
                      id="catalog-reason-reject-type"
                      value={defaultRejectType}
                      onChange={(e) =>
                        setDefaultRejectType(e.target.value as VerificationRejectType)
                      }
                      className="w-full rounded-[6px] border border-[#CBD5E1] bg-[#FFFFFF] px-3 py-2 text-[13px] font-semibold text-[#14213D] focus:border-[#0054A6] focus:outline-none dark:border-[#475569] dark:bg-[#0F172A] dark:text-[#F1F5F9] dark:focus:border-[#6366F1]"
                    >
                      <option value="RETRY">
                        {t('queue.review.rejectTypeRetry', 'قابل لإعادة الرفع')}
                      </option>
                      <option value="FINAL">
                        {t('queue.review.rejectTypeFinal', 'حظر نهائي')}
                      </option>
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="catalog-reason-sort-order"
                      className="mb-1.5 block text-[12.5px] font-bold text-[#334155] dark:text-[#CBD5E1]"
                    >
                      {t('queue.catalogManager.sortOrderLabel')}
                    </label>
                    <input
                      id="catalog-reason-sort-order"
                      type="number"
                      min={0}
                      dir="ltr"
                      value={sortOrder}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setSortOrder(Number.isFinite(val) && val >= 0 ? val : 0);
                      }}
                      className="w-full rounded-[6px] border border-[#CBD5E1] bg-[#FFFFFF] px-3 py-2 text-[13px] tabular-nums text-[#14213D] focus:border-[#0054A6] focus:outline-none dark:border-[#475569] dark:bg-[#0F172A] dark:text-[#F1F5F9] dark:focus:border-[#6366F1]"
                    />
                  </div>
                </div>

                <div>
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <span className="text-[12.5px] font-bold text-[#334155] dark:text-[#CBD5E1]">
                      {t('queue.catalogManager.sectionsLabel')}{' '}
                      <span className="text-[#DC2626] dark:text-[#FCA5A5]">*</span>
                    </span>
                    <button
                      type="button"
                      onClick={toggleAllSections}
                      className="cursor-pointer text-[12px] font-bold text-[#0054A6] hover:underline dark:text-[#80ACE0]"
                    >
                      {allSectionsSelected
                        ? t('queue.catalogManager.clearSections')
                        : t('queue.catalogManager.selectAllSections')}
                    </button>
                  </div>
                  <p className="mb-2 text-[11.5px] text-[#64748B] dark:text-[#94A3B8]">
                    {t('queue.catalogManager.sectionsHint')}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {ALL_SECTIONS.map((sec) => {
                      const selected = applicableSections.includes(sec);
                      return (
                        <button
                          key={sec}
                          type="button"
                          onClick={() => toggleSection(sec)}
                          className={`cursor-pointer rounded-[6px] border px-3 py-1.5 text-[12px] font-semibold transition-colors ${
                            selected
                              ? 'border-[#0054A6] bg-[#EFF6FF] text-[#0054A6] dark:border-[#6366F1] dark:bg-[#312E81]/40 dark:text-[#C7D2FE]'
                              : 'border-[#CBD5E1] bg-[#FFFFFF] text-[#64748B] hover:bg-[#F8FAFC] dark:border-[#475569] dark:bg-[#0F172A] dark:text-[#94A3B8] dark:hover:bg-[#334155]'
                          }`}
                        >
                          {t(`queue.catalogManager.sections.${sec}`, sec)}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <label className="flex cursor-pointer items-center gap-2 pt-1 text-[13px] font-bold text-[#334155] dark:text-[#CBD5E1]">
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                  />
                  <span>{t('queue.catalogManager.activeLabel')}</span>
                </label>
              </div>

              <footer className="flex shrink-0 items-center justify-end gap-2.5 border-t border-[#E2E8F0] bg-[#F8FAFC] px-6 py-3.5 dark:border-[#334155] dark:bg-[#0F172A]/60">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setIsFormOpen(false)}
                  className="h-[38px] cursor-pointer rounded-[6px] border border-[#CBD5E1] bg-[#FFFFFF] px-4 text-[13px] font-bold text-[#475569] hover:bg-[#F1F5F9] disabled:opacity-50 dark:border-[#475569] dark:bg-[#1E293B] dark:text-[#CBD5E1] dark:hover:bg-[#334155]"
                >
                  {t('queue.catalogManager.cancelBtn')}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="h-[38px] cursor-pointer rounded-[6px] bg-[#0054A6] px-5 text-[13px] font-bold text-[#FFFFFF] transition-colors hover:bg-[#00468C] disabled:opacity-50 dark:bg-[#4F46E5] dark:hover:bg-[#7C3AED]"
                >
                  {saving
                    ? t('queue.catalogManager.saving')
                    : t('queue.catalogManager.saveBtn')}
                </button>
              </footer>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
