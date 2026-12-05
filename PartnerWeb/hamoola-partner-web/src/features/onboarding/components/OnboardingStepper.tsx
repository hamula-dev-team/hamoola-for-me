import React from 'react'
import { useI18n } from '../../../core/i18n'
import { Check } from 'lucide-react'
import { cn } from '../../../shared/utils/cn'

export type OnboardingStepKey = 'owner' | 'commercial' | 'license' | 'review'

export interface StepIndicatorItem {
  key: OnboardingStepKey
  number: number
  label: string
  isComplete?: boolean
  progressLabel?: string
}

interface OnboardingStepperProps {
  activeStep: OnboardingStepKey
  steps: StepIndicatorItem[]
  onStepClick?: (key: OnboardingStepKey) => void
}

export const OnboardingStepper: React.FC<OnboardingStepperProps> = ({
  activeStep,
  steps,
  onStepClick,
}) => {
  const { t } = useI18n()

  return (
    <nav aria-label={t('onboarding.completeProfile.stepsAriaLabel')} className="mb-6">
      <ol className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        {steps.map((step) => {
          const isCurrent = step.key === activeStep
          const isDone = Boolean(step.isComplete) && !isCurrent
          const isInteractive = Boolean(onStepClick)

          return (
            <li key={step.key}>
              <button
                type="button"
                disabled={!isInteractive}
                aria-current={isCurrent ? 'step' : undefined}
                onClick={() => onStepClick?.(step.key)}
                className={cn(
                  'w-full min-h-[52px] px-3 py-2.5 rounded-xl border text-right flex items-center justify-between gap-2 transition-all',
                  isInteractive ? 'cursor-pointer' : 'cursor-default',
                  isCurrent
                    ? 'bg-white border-[#FF6B00] ring-2 ring-[#FF6B00]/15 shadow-xs'
                    : isDone
                    ? 'bg-[#ECFDF5]/70 border-[#A7F3D0] hover:bg-[#ECFDF5]'
                    : 'bg-white border-[#E2E8F0] hover:border-[#CBD5E1]'
                )}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={cn(
                      'w-6 h-6 rounded-full text-xs font-mono tabular-nums font-bold flex items-center justify-center shrink-0',
                      isCurrent
                        ? 'bg-[#FF6B00] text-white'
                        : isDone
                        ? 'bg-[#10B981] text-white'
                        : 'bg-[#F1F5F9] text-[#64748B]'
                    )}
                  >
                    {isDone ? <Check className="w-3.5 h-3.5" /> : step.number}
                  </span>
                  <span
                    className={cn(
                      'text-xs font-bold truncate',
                      isCurrent
                        ? 'text-[#0F172A]'
                        : isDone
                        ? 'text-[#065F46]'
                        : 'text-[#475569]'
                    )}
                  >
                    {step.label}
                  </span>
                </div>

                {step.progressLabel && !isCurrent && (
                  <span
                    dir="ltr"
                    className={cn(
                      'text-[10px] font-mono tabular-nums font-bold px-1.5 py-0.5 rounded-md shrink-0',
                      isDone
                        ? 'bg-[#D1FAE5] text-[#065F46]'
                        : 'bg-[#F1F5F9] text-[#64748B]'
                    )}
                  >
                    {step.progressLabel}
                  </span>
                )}
              </button>
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
