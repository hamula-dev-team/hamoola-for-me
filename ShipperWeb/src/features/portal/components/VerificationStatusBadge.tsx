import { useTranslation } from 'react-i18next';
import type {
  DocumentExpiryStatus,
  DocumentLifecycleStatus,
} from '../../../shared/session/shipperSession.ts';

interface VerificationStatusBadgeProps {
  status: DocumentLifecycleStatus;
  expiryStatus?: DocumentExpiryStatus;
}

export function VerificationStatusBadge({
  status,
  expiryStatus = 'VALID',
}: VerificationStatusBadgeProps) {
  const { t } = useTranslation('verification');

  let labelKey = 'screens.ProfileDocumentsScreen.statuses.NOT_SUBMITTED';
  let styleClass =
    'border-line-subtle bg-canvas text-ink-secondary';

  if (status === 'UNDER_REVIEW') {
    labelKey = 'screens.ProfileDocumentsScreen.statuses.UNDER_REVIEW';
    styleClass =
      'border-primary-border bg-primary-soft text-primary-text';
  } else if (status === 'REJECTED') {
    labelKey = 'screens.ProfileDocumentsScreen.statuses.REJECTED';
    styleClass =
      'border-danger-border bg-danger-soft text-danger-strong';
  } else if (status === 'EXPIRED' || (status === 'APPROVED' && expiryStatus === 'EXPIRED')) {
    labelKey = 'screens.ProfileDocumentsScreen.statuses.EXPIRED';
    styleClass =
      'border-danger-border bg-danger-soft text-danger-strong';
  } else if (status === 'APPROVED' && expiryStatus === 'EXPIRING_SOON') {
    labelKey = 'screens.ProfileDocumentsScreen.statuses.EXPIRING_SOON';
    styleClass =
      'border-warning-border bg-warning-soft text-warning-strong';
  } else if (status === 'APPROVED') {
    labelKey = 'screens.ProfileDocumentsScreen.statuses.APPROVED';
    styleClass =
      'border-success-border bg-success-soft text-success-strong';
  }

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[12px] font-bold ${styleClass}`}
    >
      {t(labelKey)}
    </span>
  );
}
