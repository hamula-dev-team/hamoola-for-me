import React from 'react'
import { Database, Lock, ShieldCheck } from 'lucide-react'

export interface UnavailableServicePanelProps {
  title: string
  description?: string
  verificationStatus?: string | null
  onboardingHref?: string
  onActionClick?: () => void
  testId?: string
}

export const UnavailableServicePanel: React.FC<UnavailableServicePanelProps> = ({
  title,
  description = 'لا يوجد مصدر بيانات تشغيلي موصول بهذه الخدمة حتى الآن. لن يتم عرض بيانات افتراضية.',
  verificationStatus,
  onboardingHref,
  onActionClick,
  testId = 'live-service-unavailable',
}) => {
  const isApproved = verificationStatus === 'Approved'

  return (
    <div dir="rtl" className="p-4 sm:p-6 lg:p-8 max-w-4xl mx-auto">
      <div
        role="status"
        aria-live="polite"
        data-testid={testId}
        className="rounded-2xl border border-[#E2E8F0] bg-white px-6 py-12 text-center shadow-2xs space-y-4"
      >
        <div className="w-12 h-12 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B] flex items-center justify-center mx-auto">
          {isApproved ? <Database className="w-5 h-5" /> : <Lock className="w-5 h-5 text-[#D97706]" />}
        </div>
        <div className="space-y-1.5">
          <h1 className="text-lg font-extrabold text-[#0B1120]">{title}</h1>
          <p className="text-xs font-bold text-[#334155]">
            {isApproved ? 'الخدمة غير متاحة حالياً' : 'التوثيق غير مكتمل — العمليات مقيدة حتى اعتماد الحساب'}
          </p>
          <p className="text-xs text-[#64748B] max-w-md mx-auto leading-relaxed">{description}</p>
        </div>

        {!isApproved && (onActionClick || onboardingHref) && (
          <div className="pt-2">
            {onActionClick ? (
              <button
                type="button"
                onClick={onActionClick}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0F172A] hover:bg-[#1E293B] text-white text-xs font-bold transition-colors cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>مراجعة أو استكمال التوثيق</span>
              </button>
            ) : (
              <a
                href={onboardingHref}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0F172A] hover:bg-[#1E293B] text-white text-xs font-bold transition-colors"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>مراجعة أو استكمال التوثيق</span>
              </a>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
