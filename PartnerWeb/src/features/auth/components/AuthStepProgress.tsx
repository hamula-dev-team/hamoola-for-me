interface AuthStepProgressProps {
  steps: readonly string[];
  currentStep: number;
}

export function AuthStepProgress({ steps, currentStep }: AuthStepProgressProps) {
  return (
    <div className="mb-6 flex items-center gap-2">
      {steps.map((label, index) => {
        const active = index === currentStep;
        const completed = index < currentStep;
        return (
          <div key={label} className="flex flex-1 flex-col gap-1.5">
            <div
              className={`h-1.5 rounded-full transition-colors ${
                completed || active
                  ? 'bg-[#0F4C81] dark:bg-[#38BDF8]'
                  : 'bg-[#E2E8F0] dark:bg-[#293548]'
              }`}
            />
            <span
              className={`text-[11px] font-bold ${
                active
                  ? 'text-[#0F4C81] dark:text-[#38BDF8]'
                  : 'text-[#64748B] dark:text-[#94A3B8]'
              }`}
            >
              {label}
            </span>
          </div>
        );
      })}
    </div>
  );
}
