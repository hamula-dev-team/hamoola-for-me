import { type ReactNode, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { useAdminStore } from '../../../shared/admin/adminStore.ts';
import type {
  OperationalStatus,
  ProfileEntityKind,
  VerificationAttachment,
} from '../../../shared/admin/types.ts';
import { resolveApiErrorMessage } from '../../../shared/api/errorMessages.ts';
import type { AdminExpiryBucketDto } from '../../../shared/api/profilesAdminApi.ts';
import {
  fetchAdminApprovedDocumentBlobUrlApi,
  fetchAdminVerificationDocumentBlobUrlApi,
} from '../../../shared/api/verificationAdminApi.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { useEscapeLayer } from '../../../shared/keyboard/useEscapeLayer.ts';
import { useToast } from '../../../shared/toast/toastContext.ts';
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
    <div className="flex flex-col items-start gap-1 text-start">
      <span
        dir="ltr"
        className="inline-block text-[12.5px] font-semibold text-[#14213D] tabular-nums dark:text-[#F1F5F9]"
      >
        {date || '—'}
      </span>
      <span
        className={`inline-block whitespace-nowrap rounded-[6px] px-2 py-0.5 text-[11px] font-bold ${meta.badgeClass}`}
      >
        {meta.label}
      </span>
    </div>
  );
}

export function ExpiryRadarBar({
  itemsHealth = [],
  summaryCounts,
  activeFilter,
  onChangeFilter,
  isAr,
}: {
  itemsHealth?: ExpiryHealth[];
  summaryCounts?: AdminExpiryBucketDto | null;
  activeFilter: ExpiryFilter;
  onChangeFilter: (next: ExpiryFilter) => void;
  isAr: boolean;
}) {
  const { t } = useTranslation('admin');
  const validCount = summaryCounts
    ? summaryCounts.valid
    : itemsHealth.filter((h) => h === 'VALID').length;
  const soonCount = summaryCounts
    ? summaryCounts.expiringSoon
    : itemsHealth.filter((h) => h === 'EXPIRING_SOON').length;
  const expiredCount = summaryCounts
    ? summaryCounts.expired
    : itemsHealth.filter((h) => h === 'EXPIRED').length;
  const total = summaryCounts
    ? validCount + soonCount + expiredCount
    : itemsHealth.length;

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
      tone: 'border-[#E2E8F0] bg-[#FFFFFF] text-[#475569] dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#CBD5E1]',
      activeTone: 'border-[#0054A6] bg-[#EEF2FF] text-[#4338CA] dark:border-[#818CF8] dark:bg-indigo-500/20 dark:text-indigo-200',
    },
    {
      key: 'VALID',
      label: t('profiles.radar.valid'),
      count: validCount,
      tone: 'border-[#E2E8F0] bg-[#FFFFFF] text-[#15803D] dark:border-[#334155] dark:bg-[#0F172A] dark:text-emerald-300',
      activeTone: 'border-[#16A34A] bg-[#DCFCE7] text-[#15803D] dark:border-emerald-400 dark:bg-emerald-500/20 dark:text-emerald-200',
    },
    {
      key: 'EXPIRING_SOON',
      label: t('profiles.radar.expiringSoon'),
      count: soonCount,
      tone: 'border-[#E2E8F0] bg-[#FFFFFF] text-[#B45309] dark:border-[#334155] dark:bg-[#0F172A] dark:text-amber-300',
      activeTone: 'border-[#D97706] bg-[#FEF3C7] text-[#B45309] dark:border-amber-400 dark:bg-amber-500/20 dark:text-amber-200',
    },
    {
      key: 'EXPIRED',
      label: t('profiles.radar.expired'),
      count: expiredCount,
      tone: 'border-[#E2E8F0] bg-[#FFFFFF] text-[#B91C1C] dark:border-[#334155] dark:bg-[#0F172A] dark:text-rose-300',
      activeTone: 'border-[#DC2626] bg-[#FEE2E2] text-[#B91C1C] dark:border-rose-400 dark:bg-rose-500/20 dark:text-rose-200',
    },
  ];

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      className="flex flex-wrap items-center justify-between gap-3 rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] px-4 py-3 dark:border-[#334155] dark:bg-[#1E293B]"
    >
      <div className="flex items-center gap-2 text-[12.5px] font-bold text-[#14213D] dark:text-[#F1F5F9]">
        <AppIcon name="shield" size="sm" className="text-[#4338CA] dark:text-[#818CF8]" />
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
                isActive ? p.activeTone : `${p.tone} hover:bg-[#F8FAFC] dark:hover:bg-[#334155]`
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
  openUpdateRequestId,
}: {
  userId: string;
  openUpdateRequestId?: string | null;
  isAr?: boolean;
}) {
  const { t } = useTranslation('admin');
  const { requests } = useAdminStore();
  const openReq = requests.find(
    (r) =>
      (openUpdateRequestId ? r.id === openUpdateRequestId : r.userId === userId) &&
      (r.status === 'SUBMITTED' || r.status === 'REJECTED'),
  );
  const targetRequestId = openUpdateRequestId ?? openReq?.id ?? null;

  if (!targetRequestId) return null;

  const isRejected = openReq?.status === 'REJECTED';
  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-3 rounded-[6px] border px-4 py-3 ${
        isRejected
          ? 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B] dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-200'
          : 'border-[#FDE68A] bg-[#FFFBEB] text-[#B45309] dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-200'
      }`}
    >
      <div className="flex items-center gap-2 text-[13px] font-bold">
        <AppIcon name="shieldWarning" size="sm" className="shrink-0" />
        <span>
          {isRejected
            ? t('profiles.openRequestBannerRejected')
            : t('profiles.openRequestBannerSubmitted')}
        </span>
      </div>
      <Link
        to={`/verification-queue/${targetRequestId}`}
        className="inline-flex items-center gap-1.5 rounded-[6px] bg-[#FFFFFF] px-3 py-1.5 text-[12px] font-bold text-[#4338CA] ring-1 ring-[#E2E8F0] hover:bg-[#EEF2FF] dark:bg-[#1E293B] dark:text-[#818CF8] dark:ring-[#334155] dark:hover:bg-[#334155]"
      >
        <AppIcon name="externalLink" size="xs" />
        <span>{t('profiles.widgets.openInVerificationCenter')}</span>
      </Link>
    </div>
  );
}

export function OperationalStatusModal({
  kind,
  profileId,
  profileTitle,
  targetStatus,
  rowVersion,
  onClose,
}: {
  kind: ProfileEntityKind;
  profileId: string;
  profileTitle: string;
  targetStatus: OperationalStatus;
  rowVersion?: string;
  onClose: () => void;
}) {
  const { t, i18n } = useTranslation(['admin', 'common']);
  const { showToast } = useToast();
  const { previewStatusCascade, updateProfileStatus } = useAdminStore();
  const isAr = !i18n.language.startsWith('en');

  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEscapeLayer({
    active: true,
    canDismiss: !isSubmitting,
    onDismiss: onClose,
  });

  const cascade = previewStatusCascade(kind, profileId, targetStatus);
  const needsReason = targetStatus !== 'ACTIVE';

  const handleSubmit = async () => {
    if (isSubmitting) return;
    if (needsReason && !reason.trim()) {
      setError(t('admin:entities.statusReasonPlaceholder'));
      return;
    }

    setError(null);
    setIsSubmitting(true);
    const res = await updateProfileStatus(kind, profileId, targetStatus, reason, rowVersion);
    setIsSubmitting(false);

    if (res.ok) {
      showToast(t('admin:profiles.statusModal.successToast'), 'success');
      onClose();
      return;
    }

    const msg = resolveApiErrorMessage(res, (k) => t(k));
    setError(msg);
    showToast(msg, 'error');
  };

  const titleText =
    targetStatus === 'SUSPENDED'
      ? t('admin:profiles.statusModal.suspendTitle')
      : targetStatus === 'REVOKED'
        ? t('admin:profiles.statusModal.revokeTitle')
        : t('admin:profiles.statusModal.activateTitle');

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/45 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
    >
      <div
        dir={isAr ? 'rtl' : 'ltr'}
        className="w-full max-w-[520px] rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] p-6 shadow-xl dark:border-[#334155] dark:bg-[#1E293B]"
      >
        <div className="flex items-start justify-between gap-3 border-b border-[#F1F5F9] pb-4 dark:border-[#334155]">
          <div>
            <h3 className="text-[17px] font-bold text-[#14213D] dark:text-[#F1F5F9]">{titleText}</h3>
            <p className="mt-1 text-[13px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
              {profileTitle}
            </p>
          </div>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            className="cursor-pointer rounded-[8px] p-1 text-[#64748B] hover:bg-[#F1F5F9] disabled:opacity-40 dark:text-[#94A3B8] dark:hover:bg-[#334155]"
            aria-label={t('admin:profiles.widgets.closeModal')}
          >
            <AppIcon name="x" size="sm" />
          </button>
        </div>

        {/* Cascade Impact Preview Banner matching backend rules */}
        <div className="mt-4 rounded-[6px] border border-[#FDE68A] bg-[#FFFBEB] p-3.5 text-[12.5px] leading-relaxed text-[#92400E] dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-200">
          <div className="mb-1.5 flex items-center gap-1.5 font-bold">
            <AppIcon name="shieldWarning" size="sm" className="shrink-0 text-[#D97706] dark:text-amber-400" />
            <span>{t('admin:profiles.statusModal.cascadePreviewTitle')}</span>
          </div>
          <p>{isAr ? cascade.summaryAr : cascade.summaryEn}</p>
        </div>

        {needsReason && (
          <div className="mt-4">
            <label
              htmlFor="status-cascade-reason"
              className="mb-1.5 block text-[12.5px] font-bold text-[#14213D] dark:text-[#F1F5F9]"
            >
              {t('admin:profiles.statusModal.reasonLabel')}
            </label>
            <textarea
              id="status-cascade-reason"
              rows={3}
              value={reason}
              onFocus={() => setError(null)}
              onChange={(e) => {
                setReason(e.target.value);
                setError(null);
              }}
              placeholder={t('admin:entities.statusReasonPlaceholder')}
              className="w-full rounded-[6px] border border-[#CBD5E1] bg-[#FFFFFF] px-3 py-2 text-[13px] text-[#14213D] outline-none focus:border-[#0054A6] dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#F1F5F9] dark:focus:border-[#818CF8]"
            />
          </div>
        )}

        {error && (
          <p role="alert" className="mt-2.5 rounded-[6px] border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-[12px] font-bold text-[#DC2626] dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300">
            {error}
          </p>
        )}

        <div className="mt-5 flex items-center justify-end gap-2">
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            className="cursor-pointer rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] px-4 py-2 text-[13px] font-bold text-[#475569] hover:bg-[#F8FAFC] disabled:opacity-50 dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#CBD5E1] dark:hover:bg-[#334155]"
          >
            {t('admin:queue.cancel')}
          </button>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => void handleSubmit()}
            className={`cursor-pointer rounded-[6px] px-4 py-2 text-[13px] font-bold text-[#FFFFFF] disabled:opacity-50 ${
              targetStatus === 'ACTIVE'
                ? 'bg-[#16A34A] hover:bg-[#15803D]'
                : targetStatus === 'SUSPENDED'
                  ? 'bg-[#D97706] hover:bg-[#B45309]'
                  : 'bg-[#DC2626] hover:bg-[#B91C1C]'
            }`}
          >
            {t('admin:profiles.statusModal.confirmAction')}
          </button>
        </div>
      </div>
    </div>
  );
}

export function ProfileHeaderShell({
  kind,
  profileId,
  rowVersion,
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
  rowVersion?: string;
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
  const { hasPermission, currentStaff } = useAdminStore();
  const isAr = !i18n.language.startsWith('en');
  const canManageStatus = hasPermission('profiles.manage');
  const canReactivate =
    operationalStatus === 'SUSPENDED' ||
    (operationalStatus === 'REVOKED' &&
      Boolean(currentStaff?.roles.includes('SUPER_ADMIN')));

  const [pendingTargetStatus, setPendingTargetStatus] =
    useState<OperationalStatus | null>(null);

  return (
    <header className="space-y-3 rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] p-5 dark:border-[#334155] dark:bg-[#1E293B]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to={backTo}
          className="inline-flex items-center gap-1.5 rounded-[6px] border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 text-[12.5px] font-bold text-[#475569] hover:bg-[#EEF2FF] hover:text-[#4338CA] dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#CBD5E1] dark:hover:bg-[#334155] dark:hover:text-[#F1F5F9]"
        >
          <AppIcon name="arrowLeft" size="xs" flipInRtl />
          <span>{backLabel}</span>
        </Link>

        <div className="flex flex-wrap items-center gap-2 text-[12px] text-[#64748B] dark:text-[#94A3B8]">
          <span>
            {t('profiles.common.approvedAt')}:{' '}
            <strong dir="ltr" className="text-[#0F172A] tabular-nums dark:text-[#F1F5F9]">
              {approvedAt}
            </strong>
          </span>
          <span>•</span>
          <span>
            {t('profiles.common.approvedBy')}:{' '}
            <strong dir="ltr" className="text-[#0F172A] tabular-nums dark:text-[#F1F5F9]">
              {approvedByStaffCode}
            </strong>
          </span>
        </div>
      </div>

      <div className="flex flex-wrap items-start justify-between gap-4 pt-1">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-[22px] font-bold text-[#14213D] dark:text-[#F1F5F9]">{title}</h1>
            <span className="rounded-full bg-[#EEF2FF] px-3 py-0.5 text-[12px] font-bold text-[#4338CA] dark:bg-indigo-500/20 dark:text-indigo-300">
              {roleBadge}
            </span>
            <OperationalStatusBadge status={operationalStatus} isAr={isAr} />
            {extraBadges}
          </div>
          {subtitle && (
            <p className="text-[13px] font-medium text-[#64748B] dark:text-[#94A3B8]">{subtitle}</p>
          )}
          {statusReason && operationalStatus !== 'ACTIVE' && (
            <p className="inline-flex items-center gap-1.5 rounded-[8px] bg-[#FEF2F2] px-3 py-1 text-[12px] font-semibold text-[#B91C1C] dark:bg-rose-500/15 dark:text-rose-300">
              <AppIcon name="shieldWarning" size="xs" />
              <span>
                {t('profiles.common.statusReasonLabel')}: {statusReason}
              </span>
            </p>
          )}
        </div>

        {canManageStatus && (
          <div className="flex flex-wrap items-center gap-2">
            {canReactivate && (
              <button
                type="button"
                onClick={() => setPendingTargetStatus('ACTIVE')}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-[6px] bg-[#16A34A] px-3.5 py-2 text-[12.5px] font-bold text-[#FFFFFF] hover:bg-[#15803D]"
              >
                <AppIcon name="playCircle" size="sm" />
                <span>{t('entities.activateBtn')}</span>
              </button>
            )}
            {operationalStatus === 'ACTIVE' && (
              <button
                type="button"
                onClick={() => setPendingTargetStatus('SUSPENDED')}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-[6px] border border-[#F59E0B] bg-[#FFFBEB] px-3.5 py-2 text-[12.5px] font-bold text-[#B45309] hover:bg-[#FEF3C7] dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-300 dark:hover:bg-amber-500/25"
              >
                <AppIcon name="pauseCircle" size="sm" />
                <span>{t('entities.suspendBtn')}</span>
              </button>
            )}
            {operationalStatus !== 'REVOKED' && (
              <button
                type="button"
                onClick={() => setPendingTargetStatus('REVOKED')}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-[6px] border border-[#FCA5A5] bg-[#FEF2F2] px-3.5 py-2 text-[12.5px] font-bold text-[#B91C1C] hover:bg-[#FEE2E2] dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-300 dark:hover:bg-rose-500/25"
              >
                <AppIcon name="ban" size="sm" />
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
          rowVersion={rowVersion}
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
  const { t, i18n } = useTranslation('admin');
  const { accessToken } = useAdminStore();
  const [previewDoc, setPreviewDoc] = useState<VerificationAttachment | null>(
    null,
  );
  useEscapeLayer({
    active: Boolean(previewDoc),
    onDismiss: () => setPreviewDoc(null),
  });
  const [loadedPreview, setLoadedPreview] = useState<{
    key: string;
    url: string | null;
  } | null>(null);

  const previewKey =
    previewDoc && accessToken && (previewDoc.isApprovedArchive || previewDoc.requestId)
      ? `${previewDoc.isApprovedArchive ? previewDoc.id : previewDoc.requestId}:${previewDoc.documentType}:${i18n.language}`
      : null;

  useEffect(() => {
    if (!previewKey || !previewDoc || !accessToken) {
      return;
    }
    const controller = new AbortController();
    let createdUrl: string | null = null;

    const loader = previewDoc.isApprovedArchive
      ? fetchAdminApprovedDocumentBlobUrlApi(
          accessToken,
          previewDoc.id,
          i18n.language,
          controller.signal,
        )
      : previewDoc.requestId
        ? fetchAdminVerificationDocumentBlobUrlApi(
            accessToken,
            previewDoc.requestId,
            previewDoc.documentType,
            i18n.language,
            controller.signal,
          )
        : Promise.resolve(null);

    void loader.then((url) => {
      if (controller.signal.aborted) {
        if (url) URL.revokeObjectURL(url);
        return;
      }
      createdUrl = url;
      setLoadedPreview({ key: previewKey, url });
    });

    return () => {
      controller.abort();
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [
    accessToken,
    i18n.language,
    previewDoc,
    previewKey,
  ]);

  const activePreviewUrl =
    previewKey && loadedPreview?.key === previewKey ? loadedPreview.url : null;

  if (documents.length === 0) {
    return (
      <div className="rounded-[6px] border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-6 text-center text-[13px] font-medium text-[#64748B] dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#94A3B8]">
        {t('profiles.widgets.noVerifiedDocs')}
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
            className="flex cursor-pointer items-center justify-between gap-3 rounded-[6px] border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 text-start transition-colors hover:border-[#0054A6] hover:bg-[#EEF2FF]/40 dark:border-[#334155] dark:bg-[#0F172A] dark:hover:border-[#818CF8] dark:hover:bg-indigo-500/10"
          >
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[6px] bg-[#FFFFFF] text-[#4338CA] ring-1 ring-[#E2E8F0] dark:bg-[#1E293B] dark:text-[#818CF8] dark:ring-[#334155]">
                <AppIcon name="fileText" size="md" />
              </span>
              <div className="min-w-0">
                <div className="truncate text-[13px] font-bold text-[#14213D] dark:text-[#F1F5F9]">
                  {getDocTypeLabel(doc.documentType, isAr)}
                </div>
                <div
                  dir="ltr"
                  className="truncate text-[11.5px] font-medium text-[#64748B] tabular-nums dark:text-[#94A3B8]"
                >
                  {(doc.mimeType.split('/')[1] || 'FILE').toUpperCase()} • {doc.sizeLabel}
                </div>
              </div>
            </div>
            <AppIcon name="checkCircle" size="sm" className="shrink-0 text-[#16A34A] dark:text-emerald-400" />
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
            className="w-full max-w-[540px] rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] p-6 shadow-xl dark:border-[#334155] dark:bg-[#1E293B]"
          >
            <div className="flex items-start justify-between gap-3 border-b border-[#F1F5F9] pb-3 dark:border-[#334155]">
              <div>
                <h3 className="text-[16px] font-bold text-[#14213D] dark:text-[#F1F5F9]">
                  {getDocTypeLabel(previewDoc.documentType, isAr)}
                </h3>
                <p dir="ltr" className="text-[12px] text-[#64748B] tabular-nums dark:text-[#94A3B8]">
                  {(previewDoc.mimeType.split('/')[1] || 'FILE').toUpperCase()} • {previewDoc.sizeLabel}
                </p>
              </div>
              <button
                type="button"
                aria-label={t('profiles.widgets.closeModal')}
                onClick={() => setPreviewDoc(null)}
                className="cursor-pointer rounded-[8px] p-1 text-[#64748B] hover:bg-[#F1F5F9] dark:text-[#94A3B8] dark:hover:bg-[#334155]"
              >
                <AppIcon name="x" size="sm" />
              </button>
            </div>

            <div className="mt-4 flex flex-col items-center justify-center rounded-[6px] border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-center dark:border-[#334155] dark:bg-[#0F172A]">
              {activePreviewUrl && previewDoc.mimeType === 'application/pdf' ? (
                <iframe
                  src={activePreviewUrl}
                  title={getDocTypeLabel(previewDoc.documentType, isAr)}
                  className="h-[380px] w-full rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] dark:border-[#334155] dark:bg-[#1E293B]"
                />
              ) : activePreviewUrl ? (
                <img
                  src={activePreviewUrl}
                  alt={getDocTypeLabel(previewDoc.documentType, isAr)}
                  className="max-h-[380px] w-auto max-w-full rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] object-contain dark:border-[#334155] dark:bg-[#1E293B]"
                />
              ) : (
                <div className="p-4">
                  <AppIcon name="fileText" size="2xl" className="mx-auto text-[#4338CA] dark:text-[#818CF8]" />
                  <p className="mt-3 text-[13.5px] font-bold text-[#14213D] dark:text-[#F1F5F9]">
                    {getDocTypeLabel(previewDoc.documentType, isAr)}
                  </p>
                </div>
              )}
              <p className="mt-3 text-[12px] text-[#64748B] dark:text-[#94A3B8]">
                {t('profiles.widgets.verifiedStamp', {
                  date: approvedAt,
                  staffCode: approvedByStaffCode,
                })}
              </p>
            </div>

            <div className="mt-4 flex items-center justify-end gap-2">
              {activePreviewUrl && (
                <a
                  href={activePreviewUrl}
                  download={`${previewDoc.documentType}.${previewDoc.mimeType.split('/')[1] || 'bin'}`}
                  className="inline-flex items-center gap-1.5 rounded-[6px] border border-[#CBD5E1] bg-[#FFFFFF] px-4 py-2 text-[12.5px] font-bold text-[#14213D] hover:bg-[#F8FAFC] dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#F1F5F9] dark:hover:bg-[#334155]"
                >
                  <span>{t('profiles.widgets.downloadFile')}</span>
                </a>
              )}
              <button
                type="button"
                onClick={() => setPreviewDoc(null)}
                className="cursor-pointer rounded-[6px] bg-[#0054A6] px-4 py-2 text-[12.5px] font-bold text-[#FFFFFF] dark:bg-[#4F46E5]"
              >
                {t('profiles.widgets.closeModal')}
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
    <div className="rounded-[6px] border border-[#F1F5F9] bg-[#F8FAFC] p-3 dark:border-[#334155] dark:bg-[#0F172A]">
      <div className="text-[11.5px] font-semibold text-[#64748B] dark:text-[#94A3B8]">{label}</div>
      <div
        dir={ltr ? 'ltr' : undefined}
        className={`mt-1 text-[13.5px] font-bold text-[#14213D] dark:text-[#F1F5F9] ${
          ltr ? 'text-start tabular-nums' : ''
        }`}
      >
        {value}
      </div>
    </div>
  );
}

export function ProfilesPaginationBar({
  page,
  pageSize,
  totalCount,
  hasNextPage,
  onPageChange,
  isAr,
}: {
  page: number;
  pageSize: number;
  totalCount: number;
  hasNextPage: boolean;
  onPageChange: (nextPage: number) => void;
  isAr: boolean;
}) {
  const { t } = useTranslation('admin');
  if (totalCount <= 0) return null;

  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(totalCount, page * pageSize);

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E8F0] pt-4 text-[12.5px] font-semibold text-[#475569] dark:border-[#334155] dark:text-[#CBD5E1]"
    >
      <span className="tabular-nums">
        {t('profiles.pagination.showing', { from, to, total: totalCount })}
      </span>

      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          className="cursor-pointer rounded-[6px] border border-[#CBD5E1] bg-[#FFFFFF] px-3 py-1.5 text-[12px] font-bold text-[#14213D] hover:bg-[#F8FAFC] disabled:cursor-not-allowed disabled:opacity-45 dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#F1F5F9]"
        >
          {t('profiles.pagination.previous')}
        </button>
        <span className="px-2 text-[12px] font-bold tabular-nums text-[#14213D] dark:text-[#F1F5F9]">
          {t('profiles.pagination.pageOf', { page, totalPages })}
        </span>
        <button
          type="button"
          disabled={!hasNextPage && page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          className="cursor-pointer rounded-[6px] border border-[#CBD5E1] bg-[#FFFFFF] px-3 py-1.5 text-[12px] font-bold text-[#14213D] hover:bg-[#F8FAFC] disabled:cursor-not-allowed disabled:opacity-45 dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#F1F5F9]"
        >
          {t('profiles.pagination.next')}
        </button>
      </div>
    </div>
  );
}
