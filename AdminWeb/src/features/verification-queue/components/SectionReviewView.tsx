import { useTranslation } from 'react-i18next';
import type {
  VerificationAttachment,
  VerificationRequestItem,
  VerificationSectionType,
} from '../../../shared/admin/types.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { areRequiredDocumentsReadyForApproval } from '../domain/dossierReviewState.ts';
import {
  formatHumanValue,
  getReadOnlyFieldGroups,
  getVerifiedFieldSpecs,
  type VerificationStageStep,
} from '../domain/verificationSchemas.ts';
import { DocumentViewerPane } from './DocumentViewerPane.tsx';

interface SectionReviewViewProps {
  item: VerificationRequestItem;
  step: VerificationStageStep;
  documents: VerificationAttachment[];
  preloadedUrls?: Record<string, string>;
  readOnlyPreview: boolean;
  isDocumentUpdate: boolean;
  countdownFormatted: string | null;
  countdownWarning: boolean;
  previewedDocumentIds: ReadonlySet<string>;
  onDocumentPreviewStatusChange: (documentId: string, ready: boolean) => void;
  onBack: () => void;
  onApproveSection: () => void;
  onOpenRejectModal: () => void;
}

export function SectionReviewView({
  item,
  step,
  documents,
  preloadedUrls,
  readOnlyPreview,
  isDocumentUpdate,
  countdownFormatted,
  countdownWarning,
  previewedDocumentIds,
  onDocumentPreviewStatusChange,
  onBack,
  onApproveSection,
  onOpenRejectModal,
}: SectionReviewViewProps) {
  const { t, i18n } = useTranslation('admin');
  const isAr = !i18n.language.startsWith('en');

  const sectionTitle = isAr ? step.titleAr : step.titleEn;
  const specs = getVerifiedFieldSpecs(item);
  const specMap = new Map(specs.map((s) => [s.key, s]));
  const groups = getReadOnlyFieldGroups(step.sectionType as VerificationSectionType);

  const sectionDocs = documents.filter(
    (d) =>
      d.sectionType === step.sectionType ||
      step.docTypes.includes(d.documentType),
  );
  const viewerItem: VerificationRequestItem = {
    ...item,
    documents: sectionDocs,
  };
  const documentsReadyForApproval = areRequiredDocumentsReadyForApproval(
    step.sectionType as VerificationSectionType,
    sectionDocs,
    previewedDocumentIds,
  );

  const existingExpiryKey =
    step.sectionType === 'PERSONAL_ID'
      ? 'previous_id_expiry_date'
      : step.sectionType === 'DRIVER_LICENSE'
        ? 'previous_license_expiry_date'
        : step.sectionType === 'COMPANY_DOCS'
          ? 'previous_cr_expiry_date'
          : step.sectionType === 'TRANSPORT_LICENSE'
            ? 'previous_transport_license_expiry_date'
            : null;
  const previousExpiryDate = existingExpiryKey
    ? item.submittedDraft[existingExpiryKey]
    : undefined;

  return (
    <div className="flex h-full flex-col">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] px-5 py-3.5 dark:border-[#334155]">
        <div className="flex items-center gap-3">
          <h2 className="text-[16px] font-bold text-[#14213D] dark:text-[#F1F5F9]">
            {t('queue.dossier.sectionReviewTitle', { section: sectionTitle })}
          </h2>
        </div>

        {countdownFormatted && !readOnlyPreview && (
          <span
            dir="ltr"
            className={[
              'inline-flex items-center gap-1.5 rounded-[8px] px-3 py-1 text-[13px] font-bold tabular-nums',
              countdownWarning
                ? 'bg-[#FEF3C7] text-[#B45309]'
                : 'bg-[#EEF2FF] text-[#4338CA]',
            ].join(' ')}
          >
            <AppIcon name="clock" size="xs" />
            <span>{countdownFormatted}</span>
          </span>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-5">
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <DocumentViewerPane
              item={viewerItem}
              stepDocTypes={step.docTypes}
              preloadedUrls={preloadedUrls}
              onDocumentPreviewStatusChange={onDocumentPreviewStatusChange}
            />
          </div>

          <div className="space-y-4 lg:col-span-5">
            <div className="flex items-start gap-2.5 rounded-[6px] border border-[#DBEAFE] bg-[#EFF6FF] px-3.5 py-2.5 text-[12.5px] font-semibold text-[#1E40AF] dark:border-[#1E3A8A] dark:bg-[#1E3A8A]/25 dark:text-[#BFDBFE]">
              <AppIcon name="info" size="sm" className="mt-0.5 shrink-0" />
              <span>{t('queue.dossier.readOnlyNotice')}</span>
            </div>

            {isDocumentUpdate && previousExpiryDate && (
              <div className="rounded-[6px] border border-[#FDE68A] bg-[#FFFBEB] px-3.5 py-2.5 text-[12.5px] font-semibold text-[#92400E]">
                {t('queue.dossier.documentUpdateExpiryContext', {
                  date: previousExpiryDate,
                })}
              </div>
            )}

            {groups.length === 0 ? (
              <div className="rounded-[6px] border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-[13px] font-medium text-[#475569] dark:border-[#334155] dark:bg-[#0F172A]/40 dark:text-[#CBD5E1]">
                {t('queue.dossier.commercialGuaranteeReadOnlyHint')}
              </div>
            ) : (
              groups.map((group) => (
                <div
                  key={group.id}
                  className="rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] p-4 dark:border-[#334155] dark:bg-[#0F172A]/40"
                >
                  <h3 className="mb-3 border-b border-[#F1F5F9] pb-2 text-[13px] font-bold text-[#14213D] dark:border-[#334155] dark:text-[#F1F5F9]">
                    {isAr ? group.titleAr : group.titleEn}
                  </h3>
                  <dl className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {group.fieldKeys.map((key) => {
                      const spec = specMap.get(key);
                      if (!spec) return null;
                      const raw = item.submittedDraft[key] ?? '';
                      const displayVal = raw
                        ? formatHumanValue(raw, isAr)
                        : '—';
                      return (
                        <div
                          key={key}
                          className="rounded-[6px] bg-[#F8FAFC] px-3 py-2 dark:bg-[#1E293B]"
                        >
                          <dt className="text-[11px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
                            {isAr ? spec.labelAr : spec.labelEn}
                          </dt>
                          <dd
                            dir={spec.dir}
                            className={[
                              'mt-0.5 text-[13px] font-bold text-[#14213D] dark:text-[#F1F5F9]',
                              spec.dir === 'ltr' ? 'text-start tabular-nums' : '',
                            ].join(' ')}
                          >
                            {displayVal}
                          </dd>
                        </div>
                      );
                    })}
                  </dl>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E8F0] bg-[#F8FAFC] px-5 py-3.5 dark:border-[#334155] dark:bg-[#0F172A]/60">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[40px] cursor-pointer rounded-[6px] border border-[#CBD5E1] bg-[#FFFFFF] px-4 py-2 text-[13px] font-bold text-[#334155] hover:bg-[#F1F5F9] dark:border-[#475569] dark:bg-[#1E293B] dark:text-[#E2E8F0]"
        >
          {t('queue.actions.backToDossier')}
        </button>

        {!readOnlyPreview && (
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onOpenRejectModal}
              className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-[6px] border border-[#FCA5A5] bg-[#FFFFFF] px-4 py-2 text-[13px] font-bold text-[#B91C1C] hover:bg-[#FEF2F2] dark:border-[#7F1D1D] dark:bg-[#1E293B] dark:text-[#FCA5A5]"
            >
              <AppIcon name="xCircle" size="sm" />
              <span>{t('queue.actions.rejectSection')}</span>
            </button>
            <button
              type="button"
              onClick={onApproveSection}
              disabled={!documentsReadyForApproval}
              title={
                documentsReadyForApproval
                  ? undefined
                  : t('queue.dossier.requiredDocumentsNotReady')
              }
              className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-[6px] bg-[#059669] px-5 py-2 text-[13px] font-bold text-[#FFFFFF] hover:bg-[#047857] disabled:cursor-not-allowed disabled:bg-[#94A3B8]"
            >
              <AppIcon name="checkCircle" size="sm" />
              <span>{t('queue.actions.approveSection')}</span>
            </button>
          </div>
        )}
        {!readOnlyPreview && !documentsReadyForApproval && (
          <p role="status" className="w-full text-end text-[12px] font-semibold text-[#B45309]">
            {t('queue.dossier.requiredDocumentsNotReady')}
          </p>
        )}
      </div>
    </div>
  );
}
