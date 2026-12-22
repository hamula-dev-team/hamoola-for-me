import { useTranslation } from 'react-i18next';

function BadgePill({
  label,
  className,
}: {
  label: string;
  className: string;
}) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-3 py-1 text-[12px] font-bold leading-none ${className}`}
    >
      {label}
    </span>
  );
}

const GLOBAL_STATUS_STYLES: Record<string, string> = {
  ACTIVE: 'bg-[#DCFCE7] text-[#15803D]',
  LOCKED: 'bg-[#FEF3C7] text-[#B45309]',
  BANNED: 'bg-[#FFE4E6] text-[#BE123C]',
  PENDING_DELETION: 'bg-[#FFEDD5] text-[#C2410C]',
  DELETED: 'bg-[#E2E8F0] text-[#334155]',
};

export function GlobalStatusBadge({ status }: { status: string }) {
  const { t } = useTranslation('identity');
  const style = GLOBAL_STATUS_STYLES[status] ?? 'bg-[#E2E8F0] text-[#334155]';
  return <BadgePill label={t(`statuses.global.${status}`, { defaultValue: status })} className={style} />;
}

const ACCOUNT_STATUS_STYLES: Record<string, string> = {
  ACTIVE: 'bg-[#DCFCE7] text-[#15803D]',
  SUSPENDED: 'bg-[#FEF3C7] text-[#B45309]',
  REVOKED: 'bg-[#FFE4E6] text-[#BE123C]',
};

export function AccountStatusBadge({ status }: { status: string }) {
  const { t } = useTranslation('identity');
  const style = ACCOUNT_STATUS_STYLES[status] ?? 'bg-[#E2E8F0] text-[#334155]';
  return <BadgePill label={t(`statuses.account.${status}`, { defaultValue: status })} className={style} />;
}

const VERIFICATION_STATUS_STYLES: Record<string, string> = {
  VERIFIED: 'bg-[#DCFCE7] text-[#15803D]',
  UNDER_REVIEW: 'bg-[#E0F2FE] text-[#0369A1]',
  UNVERIFIED: 'bg-[#F1F5F9] text-[#475569]',
  REJECTED: 'bg-[#FFE4E6] text-[#BE123C]',
};

export function VerificationStatusBadge({ status }: { status: string }) {
  const { t } = useTranslation('identity');
  const style = VERIFICATION_STATUS_STYLES[status] ?? 'bg-[#F1F5F9] text-[#475569]';
  return <BadgePill label={t(`statuses.verification.${status}`, { defaultValue: status })} className={style} />;
}

const DELETION_STATUS_STYLES: Record<string, string> = {
  PENDING: 'bg-[#FFEDD5] text-[#C2410C]',
  APPROVED: 'bg-[#DCFCE7] text-[#15803D]',
  REJECTED: 'bg-[#FFE4E6] text-[#BE123C]',
  CANCELLED: 'bg-[#E2E8F0] text-[#334155]',
};

export function DeletionStatusBadge({ status }: { status: string }) {
  const { t } = useTranslation('identity');
  const style = DELETION_STATUS_STYLES[status] ?? 'bg-[#E2E8F0] text-[#334155]';
  return <BadgePill label={t(`statuses.deletion.${status}`, { defaultValue: status })} className={style} />;
}
