import React, { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  AlertCircle,
  Award,
  Building2,
  CheckCircle2,
  FileCheck2,
  ShieldAlert,
  ShieldCheck,
  Truck,
} from 'lucide-react'
import type { TransportPartnerType } from '@hamoola/web-core'
import { useAuth } from '../../../core/auth/AuthContext'
import { HamoolaCard } from '../../../shared/components/HamoolaCard'
import { HamoolaButton } from '../../../shared/components/HamoolaButton'
import {
  COMPANY_PARTNER_ACTIVITIES,
  OFFICE_PARTNER_ACTIVITIES,
  partnerOnboardingService,
  type TransportPartnerEligibilityDto,
  type TransportPartnerLicenseDraftDto,
  type TransportPartnerOverviewDto,
} from '../../onboarding/services/partnerOnboardingService'

interface PartnerTypeLicensingPageProps {
  requiredPartnerType: TransportPartnerType
}

export const PartnerTypeLicensingPage: React.FC<PartnerTypeLicensingPageProps> = ({
  requiredPartnerType,
}) => {
  const { user, partnerType } = useAuth()
  const navigate = useNavigate()

  const [overview, setOverview] = useState<TransportPartnerOverviewDto | null>(null)
  const [eligibility, setEligibility] = useState<TransportPartnerEligibilityDto | null>(null)
  const [licenses, setLicenses] = useState<TransportPartnerLicenseDraftDto[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const isCompany = requiredPartnerType === 'Company'
  const allowedActivities = isCompany ? COMPANY_PARTNER_ACTIVITIES : OFFICE_PARTNER_ACTIVITIES

  const load = useCallback(async () => {
    if (user?.accountType !== 'TransportPartner') {
      setLoading(false)
      return
    }
    setLoading(true)
    setError(null)
    try {
      const [ovRes, elRes, licRes] = await Promise.allSettled([
        partnerOnboardingService.getOverview(),
        partnerOnboardingService.getPartnerEligibility(),
        partnerOnboardingService.getPartnerLicenseDrafts(),
      ])
      if (ovRes.status === 'fulfilled') setOverview(ovRes.value)
      if (elRes.status === 'fulfilled') setEligibility(elRes.value)
      if (licRes.status === 'fulfilled') setLicenses(licRes.value)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تحميل بيانات التراخيص.')
    } finally {
      setLoading(false)
    }
  }, [user?.accountType])

  useEffect(() => {
    void load()
  }, [load])

  return (
    <div dir="rtl" className="max-w-5xl mx-auto p-4 sm:p-6 lg:p-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-[#ECFDF5] border border-[#A7F3D0] text-[#047857] flex items-center justify-center">
            {isCompany ? <Truck className="w-5 h-5" /> : <Building2 className="w-5 h-5" />}
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-[#0B1120]">
              {isCompany ? 'تراخيص وأسطول شركة النقل' : 'تراخيص ونشاط مكتب النقل'}
            </h1>
            <p className="text-xs text-[#64748B]">
              {isCompany
                ? 'تصنيف PartnerType: Company — تراخيص النقل المتخصصة، جدول عمولة الشركات، وتشغيل الأسطول'
                : 'تصنيف PartnerType: Office — تراخيص مكاتب ووكالات الشحن، وجدول عمولة الوساطة'}
            </p>
          </div>
        </div>

        <HamoolaButton
          type="button"
          variant="primary"
          size="sm"
          onClick={() => navigate('/onboarding/complete-profile')}
          leftIcon={<FileCheck2 className="w-4 h-4" />}
        >
          تحديث بيانات التأسيس والتراخيص
        </HamoolaButton>
      </div>

      {error && (
        <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-3.5 text-xs text-[#991B1B] flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {user?.accountType !== 'TransportPartner' ? (
        <HamoolaCard className="p-6 border-[#FDE68A] bg-[#FFFBEB] space-y-2 text-xs text-[#92400E]">
          <div className="flex items-center gap-2 font-bold">
            <ShieldAlert className="w-4 h-4" />
            <span>الحساب يعمل على مسار التوافق القديم ({user?.accountType})</span>
          </div>
          <p>
            بيانات التأسيس والتراخيص الخاصة بهذا الحساب متاحة بالكامل عبر معالج استكمال الملف وإعدادات التوثيق.
          </p>
        </HamoolaCard>
      ) : loading ? (
        <HamoolaCard className="p-8 text-center text-xs text-[#64748B]">
          جاري تحميل حالة التراخيص وجدول العمولة من الخادم...
        </HamoolaCard>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <HamoolaCard className="p-5 bg-white border-[#E2E8F0] space-y-1.5">
              <span className="text-[11px] font-bold text-[#64748B]">التصنيف المعتمد (PartnerType)</span>
              <div className="text-lg font-black text-[#0B1120] flex items-center gap-2">
                <span>{partnerType === 'Company' ? 'شركة نقل (Company)' : 'مكتب نقل (Office)'}</span>
              </div>
              <p className="text-[11px] text-[#64748B]">
                حالة التحقق: {overview?.accountVerificationStatus || user.verification?.status || '—'}
              </p>
            </HamoolaCard>

            <HamoolaCard className="p-5 bg-white border-[#E2E8F0] space-y-1.5">
              <span className="text-[11px] font-bold text-[#64748B]">نسبة عمولة المنصة (ADR-001)</span>
              <div className="text-lg font-black text-[#047857] flex items-center gap-2">
                <Award className="w-4 h-4" />
                <span>
                  {overview?.commissionSchedule?.defaultPlatformFeePercent ??
                    eligibility?.commissionSchedule?.defaultPlatformFeePercent ??
                    (isCompany ? 5.0 : 3.5)}
                  %
                </span>
              </div>
              <p className="text-[11px] font-mono text-[#64748B]" dir="ltr">
                {overview?.commissionSchedule?.scheduleCode ||
                  (isCompany ? 'COMPANY_FLEET_STANDARD' : 'OFFICE_BROKERAGE_STANDARD')}
              </p>
            </HamoolaCard>

            <HamoolaCard className="p-5 bg-white border-[#E2E8F0] space-y-1.5">
              <span className="text-[11px] font-bold text-[#64748B]">الأهلية التشغيلية</span>
              <div className="text-lg font-black flex items-center gap-2">
                {eligibility?.isEligible || overview?.isOperationalEligible ? (
                  <span className="text-[#047857] inline-flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4" /> مؤهل للتشغيل
                  </span>
                ) : (
                  <span className="text-[#D97706] inline-flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4" /> قيد الاستكمال
                  </span>
                )}
              </div>
              <p className="text-[11px] text-[#64748B]">
                الأنشطة المفعّلة: {eligibility?.activeApprovedActivities?.length || 0}
              </p>
            </HamoolaCard>
          </div>

          <HamoolaCard className="p-6 bg-white border-[#E2E8F0] space-y-4">
            <h2 className="text-sm font-black text-[#0B1120]">
              الأنشطة النظامية المسموح بها لتصنيف {isCompany ? 'Company' : 'Office'}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {allowedActivities.map((act) => {
                const draft = licenses.find((l) => l.activityKind === act.id)
                return (
                  <div
                    key={act.id}
                    className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 space-y-1"
                  >
                    <div className="text-xs font-bold text-[#0B1120]">{act.label}</div>
                    <div className="text-[11px] font-mono text-[#64748B]" dir="ltr">
                      {act.id}
                    </div>
                    <div className="text-[11px] font-semibold text-[#047857]">
                      {draft ? `الحالة: ${draft.status} — رقم: ${draft.licenseNumber || '—'}` : 'لم يُضف ترخيص بعد'}
                    </div>
                  </div>
                )
              })}
            </div>
          </HamoolaCard>
        </>
      )}
    </div>
  )
}
