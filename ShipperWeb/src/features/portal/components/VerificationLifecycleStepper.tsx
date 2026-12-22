import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import type { AccountVerificationStatus } from '../../../shared/session/shipperSession.ts';

interface VerificationLifecycleStepperProps {
  status: AccountVerificationStatus;
  attemptNumber?: number;
  submittedAt?: string | null;
  reviewedAt?: string | null;
}

function formatDateSlot(iso: string | null | undefined): string {
  if (!iso) return '—';
  return iso.slice(0, 16).replace('T', ' ');
}

export function VerificationLifecycleStepper({
  status,
  attemptNumber = 0,
  submittedAt,
  reviewedAt,
}: VerificationLifecycleStepperProps) {
  const { t } = useTranslation('verification');

  const isUnverified = status === 'UNVERIFIED';
  const isUnderReview = status === 'UNDER_REVIEW';
  const isRejected = status === 'REJECTED';
  const isVerified = status === 'VERIFIED';

  const step1Done = !isUnverified;
  const step2Done = isVerified;
  const step2Active = isUnderReview;
  const step2Rejected = isRejected;

  return (
    <section className="hamoola-fade-in rounded-2xl border border-[#E2E8F0] bg-white p-5 dark:border-[#293548] dark:bg-[#131C31]">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h2 className="text-[15px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
            {t('screens.LifecycleStepper.title')}
          </h2>
          {attemptNumber > 0 && (
            <span
              dir="ltr"
              className="rounded-full bg-[#EFF6FF] px-2.5 py-0.5 text-[11.5px] font-bold text-[#0F4C81] tabular-nums dark:bg-[#172554] dark:text-[#93C5FD]"
            >
              {t('screens.LifecycleStepper.attemptBadge', {
                attempt: attemptNumber,
              })}
            </span>
          )}
        </div>

        {(submittedAt || reviewedAt) && (
          <div className="flex flex-wrap items-center gap-4 text-[12px] text-[#64748B] dark:text-[#94A3B8]">
            {submittedAt && (
              <span>
                {t('screens.LifecycleStepper.submittedAtLabel')}:{' '}
                <span
                  dir="ltr"
                  className="inline-block font-semibold text-[#0F172A] tabular-nums dark:text-[#F1F5F9]"
                >
                  {formatDateSlot(submittedAt)}
                </span>
              </span>
            )}
            {reviewedAt && (
              <span>
                {t('screens.LifecycleStepper.reviewedAtLabel')}:{' '}
                <span
                  dir="ltr"
                  className="inline-block font-semibold text-[#0F172A] tabular-nums dark:text-[#F1F5F9]"
                >
                  {formatDateSlot(reviewedAt)}
                </span>
              </span>
            )}
          </div>
        )}
      </div>

      <ol
        role="list"
        className="grid grid-cols-1 gap-4 md:grid-cols-3 md:gap-3"
      >
        {/* Step 1: Submit */}
        <li className="flex items-start gap-3">
          <div className="flex flex-col items-center">
            <span
              className={[
                'flex h-10 w-10 shrink-0 items-center justify-center rounded-full border transition-colors duration-200',
                step1Done
                  ? 'border-[#0F4C81] bg-[#0F4C81] text-white dark:border-[#1D4ED8] dark:bg-[#1D4ED8]'
                  : 'border-[#0F4C81] bg-[#EFF6FF] text-[#0F4C81] dark:border-[#60A5FA] dark:bg-[#172554] dark:text-[#60A5FA]',
              ].join(' ')}
            >
              <AppIcon name={step1Done ? 'check' : 'upload'} size="sm" />
            </span>
          </div>
          <div className="min-w-0 flex-1 pt-0.5 text-start">
            <div className="flex items-center gap-2">
              <p className="text-[13.5px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                {t('screens.LifecycleStepper.steps.submit.title')}
              </p>
              <span
                aria-hidden="true"
                className={[
                  'hidden h-0.5 flex-1 md:block',
                  step1Done
                    ? 'border-t-2 border-solid border-[#0F4C81] dark:border-[#60A5FA]'
                    : 'border-t-2 border-dashed border-[#CBD5E1] dark:border-[#334155]',
                ].join(' ')}
              />
            </div>
            <p className="mt-0.5 text-[12px] text-[#64748B] dark:text-[#94A3B8]">
              {step1Done
                ? t('screens.LifecycleStepper.steps.submit.descSubmitted')
                : t('screens.LifecycleStepper.steps.submit.descUnverified')}
            </p>
          </div>
        </li>

        {/* Step 2: Review */}
        <li className="flex items-start gap-3">
          <span
            className={[
              'flex h-10 w-10 shrink-0 items-center justify-center rounded-full border transition-colors duration-200',
              step2Done
                ? 'border-[#15803D] bg-[#15803D] text-white'
                : step2Active
                  ? 'hamoola-pulse-dot border-[#0F4C81] bg-[#0F4C81] text-white dark:border-[#1D4ED8] dark:bg-[#1D4ED8]'
                  : step2Rejected
                    ? 'border-[#DC2626] bg-[#FEF2F2] text-[#DC2626] dark:border-[#F87171] dark:bg-[#7F1D1D]/40 dark:text-[#FCA5A5]'
                    : 'border-[#CBD5E1] bg-[#F8FAFC] text-[#94A3B8] dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#64748B]',
            ].join(' ')}
          >
            <AppIcon
              name={
                step2Done
                  ? 'check'
                  : step2Rejected
                    ? 'shieldAlert'
                    : 'clock'
              }
              size="sm"
            />
          </span>
          <div className="min-w-0 flex-1 pt-0.5 text-start">
            <div className="flex items-center gap-2">
              <p className="text-[13.5px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                {t('screens.LifecycleStepper.steps.review.title')}
              </p>
              <span
                aria-hidden="true"
                className={[
                  'hidden h-0.5 flex-1 md:block',
                  isVerified
                    ? 'border-t-2 border-solid border-[#15803D]'
                    : 'border-t-2 border-dashed border-[#CBD5E1] dark:border-[#334155]',
                ].join(' ')}
              />
            </div>
            <p className="mt-0.5 text-[12px] text-[#64748B] dark:text-[#94A3B8]">
              {step2Done
                ? t('screens.LifecycleStepper.steps.review.descDone')
                : step2Active
                  ? t('screens.LifecycleStepper.steps.review.descActive')
                  : step2Rejected
                    ? t('screens.LifecycleStepper.steps.review.descRejected')
                    : t('screens.LifecycleStepper.steps.review.descIdle')}
            </p>
          </div>
        </li>

        {/* Step 3: Decision */}
        <li className="flex items-start gap-3">
          <span
            className={[
              'flex h-10 w-10 shrink-0 items-center justify-center rounded-full border transition-colors duration-200',
              isVerified
                ? 'border-[#15803D] bg-[#15803D] text-white'
                : isRejected
                  ? 'border-[#DC2626] bg-[#DC2626] text-white'
                  : 'border-[#CBD5E1] bg-[#F8FAFC] text-[#94A3B8] dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#64748B]',
            ].join(' ')}
          >
            <AppIcon
              name={
                isVerified
                  ? 'shieldCheck'
                  : isRejected
                    ? 'shieldAlert'
                    : 'packageBox'
              }
              size="sm"
            />
          </span>
          <div className="min-w-0 flex-1 pt-0.5 text-start">
            <p className="text-[13.5px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
              {t('screens.LifecycleStepper.steps.decision.title')}
            </p>
            <p className="mt-0.5 text-[12px] text-[#64748B] dark:text-[#94A3B8]">
              {isVerified
                ? t('screens.LifecycleStepper.steps.decision.descApproved')
                : isRejected
                  ? t('screens.LifecycleStepper.steps.decision.descRejected')
                  : t('screens.LifecycleStepper.steps.decision.descPending')}
            </p>
          </div>
        </li>
      </ol>
    </section>
  );
}
