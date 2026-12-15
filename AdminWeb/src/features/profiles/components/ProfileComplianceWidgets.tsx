import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Ban,
  CheckCircle2,
  ExternalLink,
  FileText,
  PauseCircle,
  PlayCircle,
  ShieldCheck,
  X,
} from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { useAdminStore } from '../../../shared/admin/adminStore.ts';
import type {
  OperationalStatus,
  ProfileEntityKind,
  VerificationAttachment,
} from '../../../shared/admin/types.ts';
import {
  type ExpiryFilter,
  type ExpiryHealth,
  formatProfileValue,
  getDocTypeLabel,
  getExpiryMeta,
  getOperationalStatusBadgeClass,
} from '../domain/complianceExpiry.ts';

export function OperationalStatusBadge({
  status,
  isAr,
}: {
  status: OperationalStatus;
  isAr: boolean;
}) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11.5px] font-bold ${getOperationalStatusBadgeClass(status)}`}
    >
      {formatProfileValue(status, isAr)}
    </span>
  );
}

export function ExpiryDateCell({
  date,
  isAr,
}: {
  date: string | undefined | null;
  isAr: boolean;
}) {
  const meta = getExpiryMeta(date, isAr);
  return (
    <div className="flex flex-col items-start gap-1">
      <span
        dir="ltr"
        className="text-[12.5px] font-semibold text-[#0F172A] tabular-nums"
      >
        {date || '—'}
      </span>
      <span
        className={`inline-block rounded-[6px] px-2 py-0.5 text-[11px] font-bold ${meta.badgeClass}`}
      >
        {meta.label}
      </span>
    </div>
  );
}

export function ExpiryRadarBar({
  itemsHealth,
  activeFilter,
  onChangeFilter,
  isAr,
}: {
  itemsHealth: ExpiryHealth[];
  activeFilter: ExpiryFilter;
  onChangeFilter: (next: ExpiryFilter) => void;
  isAr: boolean;
}) {
  const { t } = useTranslation('admin');
  const total = itemsHealth.length;
  const validCount = itemsHealth.filter((h) => h === 'VALID').length;
  const soonCount = itemsHealth.filter((h) => h === 'EXPIRING_SOON').length;
  const expiredCount = itemsHealth.filter((h) => h === 'EXPIRED').length;

  const pills: Array<{
    key: ExpiryFilter;
    label: string;
    count: number;
    tone: string;
    activeTone: string;
  }> = [
    {
      key: 'ALL',
      label: t('profiles.radar.all'),
      count: total,
      tone: 'border-[#E2E8F0] bg-[#FFFFFF] text-[#475569]',
      activeTone: 'border-[#4338CA] bg-[#EEF2FF] text-[#4338CA]',
    },
    {
      key: 'VALID',
      label: t('profiles.radar.valid'),
      count: validCount,
      tone: 'border-[#E2E8F0] bg-[#FFFFFF] text-[#15803D]',
      activeTone: 'border-[#16A34A] bg-[#DCFCE7] text-[#15803D]',
    },
    {
      key: 'EXPIRING_SOON',
      label: t('profiles.radar.expiringSoon'),
      count: soonCount,
      tone: 'border-[#E2E8F0] bg-[#FFFFFF] text-[#B45309]',
      activeTone: 'border-[#D97706] bg-[#FEF3C7] text-[#B45309]',
    },
    {
      key: 'EXPIRED',
      label: t('profiles.radar.expired'),
      count: expiredCount,
      tone: 'border-[#E2E8F0] bg-[#FFFFFF] text-[#B91C1C]',
      activeTone: 'border-[#DC2626] bg-[#FEE2E2] text-[#B91C1C]',
    },
  ];

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-[#E2E8F0] bg-[#FFFFFF] px-4 py-3 shadow-xs"
    >
      <div className="flex items-center gap-2 text-[12.5px] font-bold text-[#0F172A]">
        <ShieldCheck className="h-4 w-4 text-[#4338CA]" />
        <span>{t('profiles.radar.title')}</span>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {pills.map((p) => {
          const isActive = activeFilter === p.key;
          return (
            <button
              key={p.key}
              type="button"
              onClick={() => onChangeFilter(p.key)}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-[12px] font-bold transition-colors tabular-nums ${
                isActive ? p.activeTone : `${p.tone} hover:bg-[#F8FAFC]`
              }`}
            >
              <span>{p.label}</span>
              <span>({p.count})</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function OpenUpdateRequestBanner({
  userId,
  isAr,
}: {
  userId: string;
  isAr: boolean;
}) {
  const { t } = useTranslation('admin');
  const { requests } = useAdminStore();
  const openReq = requests.find(
    (r) =>
      r.userId === userId &&
      (r.status === 'SUBMITTED' || r.status === 'REJECTED'),
  );

  if (!openReq) return null;

  const isRejected = openReq.status === 'REJECTED';
  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-3 rounded-[14px] border px-4 py-3 ${
        isRejected
          ? 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]'
          : 'border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]'
      }`}
    >
      <div className="flex items-center gap-2 text-[13px] font-bold">
        <AlertTriangle className="h-4 w-4 shrink-0" />
        <span>
          {isRejected
            ? t('profiles.openRequestBannerRejected')
            : t('profiles.openRequestBannerSubmitted')}
        </span>
      </div>
      <Link
        to={`/verification-queue/${openReq.userId}`}
        className="inline-flex items-center gap-1.5 rounded-[10px] bg-[#FFFFFF] px-3 py-1.5 text-[12px] font-bold text-[#4338CA] shadow-xs ring-1 ring-[#E2E8F0] hover:bg-[#EEF2FF]"
      >
        <ExternalLink className="h-3.5 w-3.5" />
        <span>{isAr ? 'فتح في مركز التوثيق' : 'Open in Verification Center'}</span>
      </Link>
    </div>
  );
}

export function OperationalStatusModal({
  kind,
  profileId,
  profileTitle,
  targetStatus,
  onClose,
}: {
  kind: ProfileEntityKind;
  profileId: string;
  profileTitle: string;
  targetStatus: OperationalStatus;
  onClose: () => void;
}) {
  const { t, i18n } = useTranslation('admin');
  const { previewStatusCascade, updateProfileStatus } = useAdminStore();
  const isAr = !i18n.language.startsWith('en');

  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);

  const cascade = previewStatusCascade(kind, profileId, targetStatus);
  const needsReason = targetStatus !== 'ACTIVE';

  const handleSubmit = () => {
    if (needsReason && !reason.trim()) {
      setError(t('entities.statusReasonPlaceholder'));
      return;
    }
    updateProfileStatus(kind, profileId, targetStatus, reason);
    onClose();
  };

  const titleText =
    targetStatus === 'SUSPENDED'
      ? t('profiles.statusModal.suspendTitle')
      : targetStatus === 'REVOKED'
        ? t('profiles.statusModal.revokeTitle')
        : t('profiles.statusModal.activateTitle');

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/45 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
    >
      <div
        dir={isAr ? 'rtl' : 'ltr'}
        className="w-full max-w-[520px] rounded-[18px] border border-[#E2E8F0] bg-[#FFFFFF] p-6 shadow-xl"
      >
        <div className="flex items-start justify-between gap-3 border-b border-[#F1F5F9] pb-4">
          <div>
            <h3 className="text-[17px] font-bold text-[#0F172A]">{titleText}</h3>
            <p className="mt-1 text-[13px] font-semibold text-[#64748B]">
              {profileTitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-[8px] p-1 text-[#64748B] hover:bg-[#F1F5F9]"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Cascade Impact Preview Banner matching hamoola triggers */}
        <div className="mt-4 rounded-[12px] border border-[#FDE68A] bg-[#FFFBEB] p-3.5 text-[12.5px] leading-relaxed text-[#92400E]">
          <div className="mb-1.5 flex items-center gap-1.5 font-bold">
            <AlertTriangle className="h-4 w-4 shrink-0 text-[#D97706]" />
            <span>{t('profiles.statusModal.cascadePreviewTitle')}</span>
          </div>
          <p>{isAr ? cascade.summaryAr : cascade.summaryEn}</p>
        </div>

        {needsReason && (
          <div className="mt-4">
            <label
              htmlFor="status-cascade-reason"
              className="mb-1.5 block text-[12.5px] font-bold text-[#0F172A]"
            >
              {t('profiles.statusModal.reasonLabel')}
            </label>
            <textarea
              id="status-cascade-reason"
              rows={3}
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
                setError(null);
              }}
              placeholder={t('entities.statusReasonPlaceholder')}
              className="w-full rounded-[10px] border border-[#CBD5E1] bg-[#FFFFFF] px-3 py-2 text-[13px] text-[#0F172A] outline-none focus:border-[#4338CA]"
            />
            {error && (
              <p className="mt-1 text-[12px] font-bold text-[#DC2626]">{error}</p>
            )}
          </div>
        )}

        <div className="mt-5 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-[10px] border border-[#E2E8F0] bg-[#FFFFFF] px-4 py-2 text-[13px] font-bold text-[#475569] hover:bg-[#F8FAFC]"
          >
            {t('queue.cancel')}
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            className={`cursor-pointer rounded-[10px] px-4 py-2 text-[13px] font-bold text-[#FFFFFF] ${
              targetStatus === 'ACTIVE'
                ? 'bg-[#16A34A] hover:bg-[#15803D]'
                : targetStatus === 'SUSPENDED'
                  ? 'bg-[#D97706] hover:bg-[#B45309]'
                  : 'bg-[#DC2626] hover:bg-[#B91C1C]'
            }`}
          >
            {t('profiles.statusModal.confirmAction')}
          </button>
        </div>
      </div>
    </div>
  );
}

export function ProfileHeaderShell({
  kind,
  profileId,
  backTo,
  backLabel,
  title,
  subtitle,
  roleBadge,
  operationalStatus,
  statusReason,
  approvedAt,
  approvedByStaffCode,
  extraBadges,
}: {
  kind: ProfileEntityKind;
  profileId: string;
  backTo: string;
  backLabel: string;
  title: string;
  subtitle?: string;
  roleBadge: string;
  operationalStatus: OperationalStatus;
  statusReason: string | null;
  approvedAt: string;
  approvedByStaffCode: string;
  extraBadges?: ReactNode;
}) {
  const { t, i18n } = useTranslation('admin');
  const { hasPermission } = useAdminStore();
  const isAr = !i18n.language.startsWith('en');
  const canManageStatus = hasPermission('verification.entities.status_manage');

  const [pendingTargetStatus, setPendingTargetStatus] =
    useState<OperationalStatus | null>(null);

  return (
    <header className="space-y-3 rounded-[16px] border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to={backTo}
          className="inline-flex items-center gap-1.5 rounded-[10px] border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 text-[12.5px] font-bold text-[#475569] hover:bg-[#EEF2FF] hover:text-[#4338CA]"
        >
          {isAr ? (
            <ArrowRight className="h-3.5 w-3.5" />
          ) : (
            <ArrowLeft className="h-3.5 w-3.5" />
          )}
          <span>{backLabel}</span>
        </Link>

        <div className="flex flex-wrap items-center gap-2 text-[12px] text-[#64748B]">
          <span>
            {t('profiles.common.approvedAt')}:{' '}
            <strong dir="ltr" className="text-[#0F172A] tabular-nums">
              {approvedAt}
            </strong>
          </span>
          <span>•</span>
          <span>
            {t('profiles.common.approvedBy')}:{' '}
            <strong dir="ltr" className="text-[#0F172A] tabular-nums">
              {approvedByStaffCode}
            </strong>
          </span>
        </div>
      </div>

      <div className="flex flex-wrap items-start justify-between gap-4 pt-1">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-[22px] font-bold text-[#0F172A]">{title}</h1>
            <span className="rounded-full bg-[#EEF2FF] px-3 py-0.5 text-[12px] font-bold text-[#4338CA]">
              {roleBadge}
            </span>
            <OperationalStatusBadge status={operationalStatus} isAr={isAr} />
            {extraBadges}
          </div>
          {subtitle && (
            <p className="text-[13px] font-medium text-[#64748B]">{subtitle}</p>
          )}
          {statusReason && operationalStatus !== 'ACTIVE' && (
            <p className="inline-flex items-center gap-1.5 rounded-[8px] bg-[#FEF2F2] px-3 py-1 text-[12px] font-semibold text-[#B91C1C]">
              <AlertTriangle className="h-3.5 w-3.5" />
              <span>
                {t('profiles.common.statusReasonLabel')}: {statusReason}
              </span>
            </p>
          )}
        </div>

        {canManageStatus && (
          <div className="flex flex-wrap items-center gap-2">
            {operationalStatus !== 'ACTIVE' && (
              <button
                type="button"
                onClick={() => setPendingTargetStatus('ACTIVE')}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-[10px] bg-[#16A34A] px-3.5 py-2 text-[12.5px] font-bold text-[#FFFFFF] hover:bg-[#15803D]"
              >
                <PlayCircle className="h-4 w-4" />
                <span>{t('entities.activateBtn')}</span>
              </button>
            )}
            {operationalStatus === 'ACTIVE' && (
              <button
                type="button"
                onClick={() => setPendingTargetStatus('SUSPENDED')}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-[10px] border border-[#F59E0B] bg-[#FFFBEB] px-3.5 py-2 text-[12.5px] font-bold text-[#B45309] hover:bg-[#FEF3C7]"
              >
                <PauseCircle className="h-4 w-4" />
                <span>{t('entities.suspendBtn')}</span>
              </button>
            )}
            {operationalStatus !== 'REVOKED' && (
              <button
                type="button"
                onClick={() => setPendingTargetStatus('REVOKED')}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-[10px] border border-[#FCA5A5] bg-[#FEF2F2] px-3.5 py-2 text-[12.5px] font-bold text-[#B91C1C] hover:bg-[#FEE2E2]"
              >
                <Ban className="h-4 w-4" />
                <span>{t('entities.revokeBtn')}</span>
              </button>
            )}
          </div>
        )}
      </div>

      {pendingTargetStatus && (
        <OperationalStatusModal
          kind={kind}
          profileId={profileId}
          profileTitle={title}
          targetStatus={pendingTargetStatus}
          onClose={() => setPendingTargetStatus(null)}
        />
      )}
    </header>
  );
}

export function ApprovedDocumentsGrid({
  documents,
  approvedAt,
  approvedByStaffCode,
  isAr,
}: {
  documents: VerificationAttachment[];
  approvedAt: string;
  approvedByStaffCode: string;
  isAr: boolean;
}) {
  const [previewDoc, setPreviewDoc] = useState<VerificationAttachment | null>(
    null,
  );

  if (documents.length === 0) {
    return (
      <div className="rounded-[12px] border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-6 text-center text-[13px] font-medium text-[#64748B]">
        {isAr ? 'لا توجد وثائق مرفقة لهذا القسم.' : 'No verified documents recorded.'}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {documents.map((doc) => (
          <button
            key={doc.id}
            type="button"
            onClick={() => setPreviewDoc(doc)}
            className="flex cursor-pointer items-center justify-between gap-3 rounded-[12px] border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 text-start transition-colors hover:border-[#4338CA] hover:bg-[#EEF2FF]/40"
          >
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-[#FFFFFF] text-[#4338CA] ring-1 ring-[#E2E8F0]">
                <FileText className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <div className="truncate text-[13px] font-bold text-[#0F172A]">
                  {getDocTypeLabel(doc.documentType, isAr)}
                </div>
                <div
                  dir="ltr"
                  className="truncate text-[11.5px] font-medium text-[#64748B] tabular-nums"
                >
                  {doc.fileName} • {doc.sizeLabel}
                </div>
              </div>
            </div>
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#16A34A]" />
          </button>
        ))}
      </div>

      {previewDoc && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/50 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
        >
          <div
            dir={isAr ? 'rtl' : 'ltr'}
            className="w-full max-w-[540px] rounded-[18px] border border-[#E2E8F0] bg-[#FFFFFF] p-6 shadow-xl"
          >
            <div className="flex items-start justify-between gap-3 border-b border-[#F1F5F9] pb-3">
              <div>
                <h3 className="text-[16px] font-bold text-[#0F172A]">
                  {getDocTypeLabel(previewDoc.documentType, isAr)}
                </h3>
                <p dir="ltr" className="text-[12px] text-[#64748B]">
                  {previewDoc.fileName} ({previewDoc.mimeType} • {previewDoc.sizeLabel})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewDoc(null)}
                className="cursor-pointer rounded-[8px] p-1 text-[#64748B] hover:bg-[#F1F5F9]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 flex flex-col items-center justify-center rounded-[14px] border border-[#E2E8F0] bg-[#F8FAFC] p-8 text-center">
              <FileText className="h-12 w-12 text-[#4338CA]" />
              <p className="mt-3 text-[13.5px] font-bold text-[#0F172A]">
                {getDocTypeLabel(previewDoc.documentType, isAr)}
              </p>
              <p className="mt-1 text-[12px] text-[#64748B]">
                {isAr
                  ? `وثيقة معتمدة رسمياً بتاريخ ${approvedAt} بواسطة ${approvedByStaffCode}`
                  : `Officially verified on ${approvedAt} by ${approvedByStaffCode}`}
              </p>
            </div>

            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={() => setPreviewDoc(null)}
                className="cursor-pointer rounded-[10px] bg-[#4338CA] px-4 py-2 text-[12.5px] font-bold text-[#FFFFFF]"
              >
                {isAr ? 'إغلاق' : 'Close'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function InfoField({
  label,
  value,
  ltr = false,
}: {
  label: string;
  value: ReactNode;
  ltr?: boolean;
}) {
  return (
    <div className="rounded-[10px] border border-[#F1F5F9] bg-[#F8FAFC] p-3">
      <div className="text-[11.5px] font-semibold text-[#64748B]">{label}</div>
      <div
        dir={ltr ? 'ltr' : undefined}
        className={`mt-1 text-[13.5px] font-bold text-[#0F172A] ${
          ltr ? 'text-start tabular-nums' : ''
        }`}
      >
        {value}
      </div>
    </div>
  );
}
