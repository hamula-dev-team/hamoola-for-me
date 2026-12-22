import { Fragment } from 'react';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';

interface AuthStepProgressProps {
  currentStep: 1 | 2 | 3;
  stepLabels?: [string, string, string];
}

export function AuthStepProgress({
  currentStep,
  stepLabels,
}: AuthStepProgressProps) {
  const { t } = useTranslation('auth');

  const steps: Array<{ num: 1 | 2 | 3; label: string }> = [
    {
      num: 1,
      label: stepLabels?.[0] ?? t('screens.RegisterScreen.steps.step1'),
    },
    {
      num: 2,
      label: stepLabels?.[1] ?? t('screens.RegisterScreen.steps.step2'),
    },
    {
      num: 3,
      label: stepLabels?.[2] ?? t('screens.RegisterScreen.steps.step3'),
    },
  ];

  return (
    <nav aria-label={t('screens.RegisterScreen.steps.step1')} className="mb-6">
      <ol className="flex items-center justify-between gap-2">
        {steps.map((step, idx) => {
          const isCompleted = currentStep > step.num;
          const isActive = currentStep === step.num;

          return (
            <Fragment key={step.num}>
              <li className="flex items-center gap-2">
                <span
                  className={[
                    'flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[12px] font-bold tabular-nums',
                    isCompleted
                      ? 'bg-[#DCFCE7] text-[#15803D] dark:bg-[#14532D]/60 dark:text-[#86EFAC]'
                      : isActive
                        ? 'bg-[#0F4C81] text-white dark:bg-[#1D4ED8]'
                        : 'border border-[#CBD5E1] bg-white text-[#64748B] dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#94A3B8]',
                  ].join(' ')}
                >
                  {isCompleted ? (
                    <AppIcon name="check" size="xs" />
                  ) : (
                    <span>{step.num}</span>
                  )}
                </span>
                <span
                  className={[
                    'text-[12px] sm:text-[12.5px]',
                    isActive
                      ? 'font-bold text-[#0F172A] dark:text-[#F1F5F9]'
                      : isCompleted
                        ? 'font-semibold text-[#15803D] dark:text-[#86EFAC]'
                        : 'font-medium text-[#64748B] dark:text-[#94A3B8]',
                  ].join(' ')}
                >
                  {step.label}
                </span>
              </li>
              {idx < steps.length - 1 && (
                <li
                  aria-hidden="true"
                  className={`h-[1.5px] flex-1 ${
                    currentStep > step.num
                      ? 'bg-[#15803D]/40 dark:bg-[#4ADE80]/40'
                      : 'bg-[#E2E8F0] dark:bg-[#293548]'
                  }`}
                />
              )}
            </Fragment>
          );
        })}
      </ol>
    </nav>
  );
}
