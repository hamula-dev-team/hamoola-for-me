import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router-dom';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { AuthSplitShell } from '../components/AuthSplitShell.tsx';

type BlockReason =
  | 'locked'
  | 'banned'
  | 'suspended'
  | 'revoked'
  | 'deleted'
  | 'pending_deletion';

const REASON_KEYS: Record<BlockReason, { title: string; body: string }> = {
  locked: {
    title: 'auth:screens.SecurityBlockScreen.lockedTitle',
    body: 'auth:screens.SecurityBlockScreen.lockedBody',
  },
  banned: {
    title: 'auth:screens.SecurityBlockScreen.bannedTitle',
    body: 'auth:screens.SecurityBlockScreen.bannedBody',
  },
  suspended: {
    title: 'auth:screens.SecurityBlockScreen.suspendedTitle',
    body: 'auth:screens.SecurityBlockScreen.suspendedBody',
  },
  revoked: {
    title: 'auth:screens.SecurityBlockScreen.revokedTitle',
    body: 'auth:screens.SecurityBlockScreen.revokedBody',
  },
  deleted: {
    title: 'auth:screens.SecurityBlockScreen.deletedTitle',
    body: 'auth:screens.SecurityBlockScreen.deletedBody',
  },
  pending_deletion: {
    title: 'auth:screens.SecurityBlockScreen.pendingDeletionTitle',
    body: 'auth:screens.SecurityBlockScreen.pendingDeletionBody',
  },
};

function formatCountdown(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function SecurityBlockPage() {
  const { t } = useTranslation(['auth', 'common']);
  const [searchParams] = useSearchParams();
  const raw = searchParams.get('reason') ?? 'locked';
  const reason: BlockReason =
    raw in REASON_KEYS ? (raw as BlockReason) : 'locked';
  const copy = REASON_KEYS[reason];

  const initialSeconds = useMemo(() => {
    const minsParam = Number(searchParams.get('minutes') ?? '0');
    return Number.isFinite(minsParam) && minsParam > 0
      ? Math.round(minsParam * 60)
      : 0;
  }, [searchParams]);

  const [remainingSeconds, setRemainingSeconds] = useState(initialSeconds);

  useEffect(() => {
    if (reason !== 'locked' || remainingSeconds <= 0) return;
    const id = window.setInterval(() => {
      setRemainingSeconds((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [reason, remainingSeconds]);

  return (
    <AuthSplitShell>
      <div className="rounded-2xl border border-danger-border bg-surface p-6 text-center shadow-sm sm:p-8">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-danger-soft text-danger-strong">
          <AppIcon name="shield-alert" size="xl" />
        </div>

        <h2 className="mt-4 text-[20px] font-extrabold text-ink">
          {t(copy.title)}
        </h2>
        <p className="mt-2 text-[13px] leading-relaxed text-ink-muted">
          {t(copy.body)}
        </p>

        {reason === 'locked' && remainingSeconds > 0 && (
          <div className="mt-4 inline-flex items-center gap-2 rounded-xl border border-warning-border bg-warning-soft px-4 py-2 text-[13px] font-bold text-warning-strong">
            <AppIcon name="clock" size="sm" />
            <span>
              {t('auth:screens.SecurityBlockScreen.lockedCountdown', {
                time: formatCountdown(remainingSeconds),
              })}
            </span>
          </div>
        )}

        <div className="mt-6 flex flex-col gap-2.5">
          {reason === 'locked' && (
            <Link
              to="/forgot-password"
              className="flex h-11 items-center justify-center rounded-xl bg-primary text-[14px] font-bold text-on-accent hover:bg-primary-hover"
            >
              {t('auth:screens.SecurityBlockScreen.forgotPasswordBtn')}
            </Link>
          )}
          {reason === 'deleted' && (
            <Link
              to="/register"
              className="flex h-11 items-center justify-center rounded-xl bg-primary text-[14px] font-bold text-on-accent hover:bg-primary-hover"
            >
              {t('auth:screens.SecurityBlockScreen.createNewAccountBtn')}
            </Link>
          )}
          <Link
            to="/login"
            className="flex h-11 items-center justify-center rounded-xl border border-line-subtle text-[14px] font-bold text-ink hover:bg-surface-hover"
          >
            {t('auth:screens.SecurityBlockScreen.backToLoginBtn')}
          </Link>
        </div>
      </div>
    </AuthSplitShell>
  );
}
