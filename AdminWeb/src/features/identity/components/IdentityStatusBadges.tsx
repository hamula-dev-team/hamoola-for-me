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
  ACTIVE: 'bg-[#DCFCE7] text-[#15803D] dark:bg-emerald-500/15 dark:text-emerald-300 dark:border dark:border-emerald-500/25',
  LOCKED: 'bg-[#FEF3C7] text-[#B45309] dark:bg-amber-500/15 dark:text-amber-300 dark:border dark:border-amber-500/25',
  BANNED: 'bg-[#FFE4E6] text-[#BE123C] dark:bg-rose-500/15 dark:text-rose-300 dark:border dark:border-rose-500/25',
  PENDING_DELETION: 'bg-[#FFEDD5] text-[#C2410C] dark:bg-orange-500/15 dark:text-orange-300 dark:border dark:border-orange-500/25',
  DELETED: 'bg-[#E2E8F0] text-[#334155] dark:bg-white/10 dark:text-[#A1A1AA] dark:border dark:border-white/10',
};

export function GlobalStatusBadge({ status }: { status: string }) {
  const { t } = useTranslation('identity');
  const style = GLOBAL_STATUS_STYLES[status] ?? 'bg-[#E2E8F0] text-[#334155]';
  return <BadgePill label={t(`statuses.global.${status}`, { defaultValue: status })} className={style} />;
}

const ACCOUNT_STATUS_STYLES: Record<string, string> = {
  ACTIVE: 'bg-[#DCFCE7] text-[#15803D] dark:bg-emerald-500/15 dark:text-emerald-300 dark:border dark:border-emerald-500/25',
  SUSPENDED: 'bg-[#FEF3C7] text-[#B45309] dark:bg-amber-500/15 dark:text-amber-300 dark:border dark:border-amber-500/25',
  REVOKED: 'bg-[#FFE4E6] text-[#BE123C] dark:bg-rose-500/15 dark:text-rose-300 dark:border dark:border-rose-500/25',
};

export function AccountStatusBadge({ status }: { status: string }) {
  const { t } = useTranslation('identity');
  const style = ACCOUNT_STATUS_STYLES[status] ?? 'bg-[#E2E8F0] text-[#334155]';
  return <BadgePill label={t(`statuses.account.${status}`, { defaultValue: status })} className={style} />;
}

const VERIFICATION_STATUS_STYLES: Record<string, string> = {
  VERIFIED: 'bg-[#DCFCE7] text-[#15803D] dark:bg-emerald-500/15 dark:text-emerald-300 dark:border dark:border-emerald-500/25',
  UNDER_REVIEW: 'bg-[#E0F2FE] text-[#0369A1] dark:bg-sky-500/15 dark:text-sky-300 dark:border dark:border-sky-500/25',
  UNVERIFIED: 'bg-[#F1F5F9] text-[#475569] dark:bg-white/10 dark:text-[#A1A1AA] dark:border dark:border-white/10',
  REJECTED: 'bg-[#FFE4E6] text-[#BE123C] dark:bg-rose-500/15 dark:text-rose-300 dark:border dark:border-rose-500/25',
};

export function VerificationStatusBadge({ status }: { status: string }) {
  const { t } = useTranslation('identity');
  const style = VERIFICATION_STATUS_STYLES[status] ?? 'bg-[#F1F5F9] text-[#475569]';
  return <BadgePill label={t(`statuses.verification.${status}`, { defaultValue: status })} className={style} />;
}

const DELETION_STATUS_STYLES: Record<string, string> = {
  PENDING: 'bg-[#FFEDD5] text-[#C2410C] dark:bg-orange-500/15 dark:text-orange-300 dark:border dark:border-orange-500/25',
  APPROVED: 'bg-[#DCFCE7] text-[#15803D] dark:bg-emerald-500/15 dark:text-emerald-300 dark:border dark:border-emerald-500/25',
  REJECTED: 'bg-[#FFE4E6] text-[#BE123C] dark:bg-rose-500/15 dark:text-rose-300 dark:border dark:border-rose-500/25',
  CANCELLED: 'bg-[#E2E8F0] text-[#334155] dark:bg-white/10 dark:text-[#A1A1AA] dark:border dark:border-white/10',
};

export function DeletionStatusBadge({ status }: { status: string }) {
  const { t } = useTranslation('identity');
  const style = DELETION_STATUS_STYLES[status] ?? 'bg-[#E2E8F0] text-[#334155]';
  return <BadgePill label={t(`statuses.deletion.${status}`, { defaultValue: status })} className={style} />;
}
