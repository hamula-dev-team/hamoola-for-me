import React, { useState } from 'react'
import { ArrowLeft, CheckCircle2, Clock, ShieldCheck } from 'lucide-react'
import { Button } from './Button'
import { EntityLogo3D, type EntityBadgeKind } from './VisualIdentity3D'

export interface PostRegisterWelcomeCardProps {
  entityKind: EntityBadgeKind
  entityLabel: string
  fullName?: string | null
  phoneNumber?: string | null
  onContinueOnboarding: () => void
  onDeferToDashboard: () => Promise<void>
}

export const PostRegisterWelcomeCard: React.FC<PostRegisterWelcomeCardProps> = ({
  entityKind,
  entityLabel,
  fullName,
  phoneNumber,
  onContinueOnboarding,
  onDeferToDashboard,
}) => {
  const [isDeferring, setIsDeferring] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleDefer = async () => {
    setError(null)
    setIsDeferring(true)
    try {
      await onDeferToDashboard()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر الانتقال إلى لوحة التحكم حالياً.')
    } finally {
      setIsDeferring(false)
    }
  }

  return (
    <div dir="rtl" className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-lg bg-white rounded-3xl border border-[#E2E8F0] shadow-sm p-6 sm:p-8 space-y-6">
        <div className="flex items-center gap-4">
          <EntityLogo3D entityKind={entityKind} name={fullName || entityLabel} size="lg" />
          <div className="min-w-0 space-y-1">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#ECFDF5] border border-[#A7F3D0] text-[#047857] text-[11px] font-bold">
              <CheckCircle2 className="w-3.5 h-3.5" />
              تم إنشاء الحساب بنجاح
            </span>
            <h1 className="text-xl font-black text-[#0F172A] truncate">
              مرحباً بك{fullName ? `، ${fullName}` : ''}
            </h1>
            <p className="text-xs text-[#64748B]">
              {entityLabel}
              {phoneNumber ? ` • ` : ''}
              {phoneNumber && (
                <span dir="ltr" className="font-mono font-semibold text-[#334155]">
                  {phoneNumber}
                </span>
              )}
            </p>
          </div>
        </div>

        <div className="rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] p-4 space-y-2.5 text-xs text-[#334155] leading-relaxed">
          <div className="flex items-center gap-2 font-extrabold text-[#0F172A]">
            <ShieldCheck className="w-4 h-4 text-[#047857] shrink-0" />
            <span>الخطوة التالية: توثيق المنشأة</span>
          </div>
          <p>
            يمكنك استكمال بيانات المنشأة ورفع المستندات الرسمية الآن للحصول على الاعتماد التشغيلي الكامل، أو تأجيل التوثيق والاطلاع على لوحة التحكم أولاً.
          </p>
          <p className="flex items-center gap-1.5 text-[11px] text-[#B45309] font-semibold">
            <Clock className="w-3.5 h-3.5 shrink-0" />
            <span>ستبقى العمليات التشغيلية مقيدة حتى إرسال التوثيق واعتماده من الإدارة.</span>
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-xs font-semibold text-[#991B1B]"
          >
            {error}
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-3 pt-1">
          <Button
            type="button"
            variant={entityKind === 'CompanyMerchant' ? 'emerald' : 'primary'}
            className="flex-1"
            rightIcon={<ShieldCheck className="w-4 h-4" />}
            onClick={onContinueOnboarding}
            disabled={isDeferring}
          >
            استكمال التوثيق الآن
          </Button>
          <Button
            type="button"
            variant="outline"
            className="flex-1"
            leftIcon={<ArrowLeft className="w-4 h-4" />}
            onClick={handleDefer}
            isLoading={isDeferring}
          >
            تخطي إلى لوحة التحكم
          </Button>
        </div>
      </div>
    </div>
  )
}
