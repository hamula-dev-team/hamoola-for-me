import { ChevronDown, Filter, RotateCw } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router-dom';
import { useAdminStore } from '../../../shared/admin/adminStore.ts';
import { VerificationReviewDrawer } from '../components/VerificationReviewDrawer.tsx';
import {
  type ApplicantCase,
  groupRequestsIntoApplicantCases,
  type VerificationWorkstream,
} from '../domain/applicantCases.ts';

type StatusFilter = 'SUBMITTED' | 'REJECTED';
type WorkstreamFilter = 'ALL' | VerificationWorkstream;

function FourPointStarIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M12 2L14.6 9.4L22 12L14.6 14.6L12 22L9.4 14.6L2 12L9.4 9.4L12 2Z" />
    </svg>
  );
}

interface WorkstreamTableSectionProps {
  variant: VerificationWorkstream;
  items: ApplicantCase[];
  isAr: boolean;
  onOpenCase: (userId: string) => void;
}

function WorkstreamTableSection({
  variant,
  items,
  isAr,
  onOpenCase,
}: WorkstreamTableSectionProps) {
  const { t } = useTranslation('admin');
  const isFirstTime = variant === 'FIRST_TIME';

  const bannerStyles = isFirstTime
    ? 'border-[#E0E7FF] bg-[#EEF2FF] text-[#4338CA]'
    : 'border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]';

  const bannerText = isFirstTime
    ? t('queue.sections.firstTimeBanner', { count: items.length })
    : t('queue.sections.updatesBanner', { count: items.length });

  const emptyText = isFirstTime
    ? t('queue.sections.firstTimeEmpty')
    : t('queue.sections.updatesEmpty');

  return (
    <div className="space-y-3">
      <div
        className={`flex items-center gap-2 rounded-[10px] border px-4 py-2.5 text-[14px] font-bold ${bannerStyles}`}
      >
        {isFirstTime ? (
          <FourPointStarIcon className="h-4 w-4 shrink-0" />
        ) : (
          <RotateCw className="h-4 w-4 shrink-0" />
        )}
        <span className="tabular-nums">{bannerText}</span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[760px] table-fixed border-collapse text-start text-[13px]">
          <thead>
            <tr className="border-b border-[#E2E8F0] text-[12px] text-[#64748B]">
              <th className="w-[30%] py-3 pe-3 text-start font-bold">
                {t('queue.applicantCol')}
              </th>
              <th className="w-[28%] py-3 pe-3 text-start font-bold">
                {t('queue.typeDocCol')}
              </th>
              <th className="w-[15%] py-3 pe-3 text-start font-bold">
                {t('queue.dateCol')}
              </th>
              <th className="w-[15%] py-3 pe-3 text-start font-bold">
                {t('queue.statusCol')}
              </th>
              <th className="w-[12%] py-3 text-end font-bold">
                {t('queue.actionCol')}
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-[#F1F5F9]">
            {items.map((item) => {
              const initialChar = item.displayName.trim().slice(0, 1) || '•';
              const statusTone =
                item.overallStatus === 'APPROVED'
                  ? 'bg-[#DCFCE7] text-[#15803D]'
                  : item.overallStatus === 'REJECTED'
                    ? 'bg-[#FEE2E2] text-[#991B1B]'
                    : 'bg-[#FEF3C7] text-[#92400E]';

              return (
                <tr
                  key={item.userId}
                  onClick={() => onOpenCase(item.userId)}
                  className="cursor-pointer transition-colors hover:bg-[#F8FAFC]"
                >
                  <td className="py-3.5 pe-3">
                    <div className="flex items-center gap-3">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#F1F5F9] text-[13px] font-bold text-[#475569]">
                        {initialChar}
                      </span>
                      <div className="min-w-0">
                        <div className="truncate font-bold text-[#0F172A]">
                          {item.displayName}
                        </div>
                        <div
                          dir="ltr"
                          className={`tabular-nums text-[12px] text-[#64748B] ${
                            isAr ? 'text-right' : 'text-left'
                          }`}
                        >
                          {item.applicantPhone}
                        </div>
                      </div>
                    </div>
                  </td>

                  <td className="py-3.5 pe-3">
                    <div className="font-semibold text-[#0F172A]">
                      {t(item.accountDocSummaryKey)}
                    </div>
                    {!isFirstTime && item.updatedDocumentLabelKey && (
                      <span
                        className={[
                          'mt-1 inline-block rounded-[6px] px-2 py-0.5 text-[11px] font-bold',
                          item.subBadgeTone === 'emerald'
                            ? 'bg-[#DCFCE7] text-[#15803D]'
                            : 'bg-[#FEF3C7] text-[#B45309]',
                        ].join(' ')}
                      >
                        {t(item.updatedDocumentLabelKey)}
                      </span>
                    )}
                  </td>

                  <td className="py-3.5 pe-3">
                    <span
                      dir="ltr"
                      className={`inline-block w-full tabular-nums text-[12.5px] font-medium text-[#475569] ${
                        isAr ? 'text-right' : 'text-left'
                      }`}
                    >
                      {item.latestDate}
                    </span>
                  </td>

                  <td className="py-3.5 pe-3">
                    <span
                      className={`inline-block rounded-full px-2.5 py-0.5 text-[11.5px] font-bold ${statusTone}`}
                    >
                      {t(`queue.statusLabels.${item.overallStatus}`)}
                    </span>
                  </td>

                  <td className="py-3.5 text-end">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenCase(item.userId);
                      }}
                      className={
                        item.overallStatus === 'SUBMITTED'
                          ? 'cursor-pointer rounded-[10px] bg-[#4338CA] px-4 py-1.5 text-[12.5px] font-bold text-[#FFFFFF] transition-colors hover:bg-[#3730A3]'
                          : 'cursor-pointer rounded-[10px] border border-[#CBD5E1] bg-[#FFFFFF] px-4 py-1.5 text-[12.5px] font-bold text-[#475569] transition-colors hover:bg-[#F8FAFC]'
                      }
                    >
                      {item.overallStatus === 'SUBMITTED'
                        ? t('queue.openReviewBtn')
                        : t('queue.viewAuditBtn')}
                    </button>
                  </td>
                </tr>
              );
            })}

            {items.length === 0 && (
              <tr>
                <td
                  colSpan={5}
                  className="py-6 text-center text-[13px] font-medium text-[#94A3B8]"
                >
                  {emptyText}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function VerificationQueuePage() {
  const { t, i18n } = useTranslation('admin');
  const { requestId } = useParams<{ requestId?: string }>();
  const navigate = useNavigate();
  const { requests } = useAdminStore();
  const isAr = !i18n.language.startsWith('en');

  const [statusFilter, setStatusFilter] = useState<StatusFilter>('SUBMITTED');
  const [workstreamFilter, setWorkstreamFilter] =
    useState<WorkstreamFilter>('ALL');

  const allCases = groupRequestsIntoApplicantCases(requests, isAr);

  const submittedCount = allCases.filter(
    (c) => c.overallStatus === 'SUBMITTED',
  ).length;
  const rejectedCount = allCases.filter(
    (c) => c.overallStatus === 'REJECTED',
  ).length;

  const statusFilteredCases = allCases.filter(
    (c) => c.overallStatus === statusFilter,
  );

  const firstTimeCases = statusFilteredCases.filter(
    (c) => c.workstream === 'FIRST_TIME',
  );
  const updateCases = statusFilteredCases.filter(
    (c) => c.workstream === 'UPDATE_OR_RESUBMIT',
  );

  const activeCase = requestId
    ? allCases.find(
        (c) =>
          c.userId === requestId || c.modules.some((m) => m.id === requestId),
      )
    : undefined;

  const toggleWorkstream = (target: VerificationWorkstream) => {
    setWorkstreamFilter((curr) => (curr === target ? 'ALL' : target));
  };

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      className="space-y-5 rounded-[18px] bg-[#F8FAFC] p-1"
    >
      {/* Top Header & Status Filter Bar */}
      <header className="flex flex-wrap items-center justify-between gap-4 px-1 pt-1">
        <div>
          <h1 className="text-[24px] font-bold text-[#0F172A] sm:text-[26px]">
            {t('queue.title')}
          </h1>
          <p className="mt-0.5 text-[13.5px] text-[#64748B]">
            {t('queue.subtitle')}
          </p>
        </div>

        <div className="relative inline-flex items-center">
          <Filter className="pointer-events-none absolute start-3 h-4 w-4 text-[#64748B]" />
          <select
            id="queue-status-filter"
            aria-label={t('queue.statusCol')}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
            className="cursor-pointer appearance-none rounded-[12px] border border-[#E2E8F0] bg-[#FFFFFF] py-2.5 pe-9 ps-9 text-[13px] font-bold text-[#0F172A] shadow-xs outline-none tabular-nums focus:border-[#4338CA]"
          >
            <option value="SUBMITTED">
              {t('queue.statusOptions.SUBMITTED', {
                count: submittedCount,
              })}
            </option>
            <option value="REJECTED">
              {t('queue.statusOptions.REJECTED', {
                count: rejectedCount,
              })}
            </option>
          </select>
          <ChevronDown className="pointer-events-none absolute end-3 h-4 w-4 text-[#64748B]" />
        </div>
      </header>

      {statusFilter === 'REJECTED' && (
        <div className="rounded-[14px] border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-[13px] font-semibold text-[#991B1B]">
          {t('queue.rejectedBucketHint')}
        </div>
      )}

      {/* Dual Interactive Summary KPI Cards */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <button
          type="button"
          onClick={() => toggleWorkstream('FIRST_TIME')}
          className={[
            'cursor-pointer rounded-[16px] border bg-[#FFFFFF] p-5 text-start shadow-xs transition-all',
            workstreamFilter === 'FIRST_TIME'
              ? 'border-[#4338CA] ring-2 ring-[#4338CA]/15'
              : 'border-[#E2E8F0] hover:border-[#C7D2FE]',
          ].join(' ')}
        >
          <div className="flex items-center gap-2">
            <FourPointStarIcon className="h-4.5 w-4.5 text-[#4338CA]" />
            <span className="text-[14.5px] font-bold text-[#1E293B]">
              {t('queue.kpi.firstTimeTitle')}
            </span>
          </div>
          <div className="mt-2 text-[30px] font-bold leading-tight text-[#4338CA] tabular-nums">
            {firstTimeCases.length}
          </div>
          <p className="mt-1 text-[13px] text-[#64748B]">
            {t('queue.kpi.firstTimeSubtitle')}
          </p>
        </button>

        <button
          type="button"
          onClick={() => toggleWorkstream('UPDATE_OR_RESUBMIT')}
          className={[
            'cursor-pointer rounded-[16px] border bg-[#FFFFFF] p-5 text-start shadow-xs transition-all',
            workstreamFilter === 'UPDATE_OR_RESUBMIT'
              ? 'border-[#D97706] ring-2 ring-[#D97706]/15'
              : 'border-[#E2E8F0] hover:border-[#FDE68A]',
          ].join(' ')}
        >
          <div className="flex items-center gap-2">
            <RotateCw className="h-4.5 w-4.5 text-[#D97706]" />
            <span className="text-[14.5px] font-bold text-[#1E293B]">
              {t('queue.kpi.updatesTitle')}
            </span>
          </div>
          <div className="mt-2 text-[30px] font-bold leading-tight text-[#D97706] tabular-nums">
            {updateCases.length}
          </div>
          <p className="mt-1 text-[13px] text-[#64748B]">
            {t('queue.kpi.updatesSubtitle')}
          </p>
        </button>
      </section>

      {/* Unified Grouped Workstream Tables Container */}
      <section className="space-y-7 rounded-[16px] border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-xs">
        {(workstreamFilter === 'ALL' || workstreamFilter === 'FIRST_TIME') && (
          <WorkstreamTableSection
            variant="FIRST_TIME"
            items={firstTimeCases}
            isAr={isAr}
            onOpenCase={(userId) => navigate(`/verification-queue/${userId}`)}
          />
        )}

        {(workstreamFilter === 'ALL' ||
          workstreamFilter === 'UPDATE_OR_RESUBMIT') && (
          <WorkstreamTableSection
            variant="UPDATE_OR_RESUBMIT"
            items={updateCases}
            isAr={isAr}
            onOpenCase={(userId) => navigate(`/verification-queue/${userId}`)}
          />
        )}
      </section>

      {activeCase && (
        <VerificationReviewDrawer
          applicantCase={activeCase}
          onClose={() => navigate('/verification-queue')}
        />
      )}
    </div>
  );
}
