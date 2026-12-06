import React, { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRight, PackagePlus, ShieldCheck, Truck } from 'lucide-react'
import { useAuth } from '../../../core/auth/AuthContext'
import type { FacilityOwnedVehicle } from '../../../domain'
import { mockOfficeWorkspaceService } from '../../../services/mock'
import {
  EmptyState,
  ErrorState,
  LoadingState,
  MockDataBadge,
} from '../../../shared/components/StateFeedback'
import { getEntityTheme, resolveEffectiveEntityKind } from '../../../shared/utils/entityTheme'
import { cn } from '../../../shared/utils/cn'
import { useDashboardShell } from '../../dashboard/context/DashboardShellContext'
import type { EntityKind } from '../../dashboard/types/dashboard.types'
import { LiveServiceUnavailableWrapper } from '../../../shared/components/LiveServiceUnavailableWrapper'
import { FleetVehiclesLiveView } from '../components/FleetVehiclesLiveView'

export interface VehiclesStagePlaceholderPageProps {
  previewMode?: boolean
}

const VEHICLE_STATUS_BADGE: Record<
  FacilityOwnedVehicle['status'],
  { label: string; className: string }
> = {
  Available: {
    label: 'متاحة للتشغيل',
    className: 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]',
  },
  OnTrip: {
    label: 'في رحلة نشطة',
    className: 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]',
  },
  Maintenance: {
    label: 'في الصيانة',
    className: 'bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]',
  },
}

export const VehiclesStagePlaceholderPage: React.FC<VehiclesStagePlaceholderPageProps> = ({
  previewMode = false,
}) => {
  const { user } = useAuth()
  const isFrontendMock = import.meta.env.VITE_API_MODE !== 'live'
  if (!previewMode && !isFrontendMock) {
    if (user?.accountType === 'TransportPartner') {
      return <FleetVehiclesLiveView />
    }
    return (
      <LiveServiceUnavailableWrapper
        title="إدارة المركبات والأسطول"
        description="إدارة مركبات الأسطول متاحة لحسابات TransportPartner الموحدة."
      />
    )
  }
  return <VehiclesStagePlaceholderPreview previewMode={previewMode} />
}

const VehiclesStagePlaceholderPreview: React.FC<VehiclesStagePlaceholderPageProps> = ({
  previewMode = false,
}) => {
  const { user, partnerType, isAuthenticated } = useAuth()
  const shellCtx = useDashboardShell()
  const navigate = useNavigate()

  const entityKind: EntityKind = resolveEffectiveEntityKind({
    previewMode,
    isAuthenticated,
    userAccountType: user?.accountType,
    userPartnerType: partnerType,
    previewEntityKind: shellCtx?.previewEntityKind,
  })

  const entityTheme = getEntityTheme(entityKind)

  const [vehicles, setVehicles] = useState<FacilityOwnedVehicle[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const loadVehicles = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const items = await mockOfficeWorkspaceService.listOwnedVehicles(entityKind)
      setVehicles(items)
    } catch {
      setError('تعذر تحميل قائمة المركبات المملوكة حالياً.')
    } finally {
      setLoading(false)
    }
  }, [entityKind])

  useEffect(() => {
    void loadVehicles()
  }, [loadVehicles])

  const backToDashboard = () => {
    navigate(previewMode ? `/dashboard-preview?type=${entityKind}` : '/')
  }

  return (
    <div dir="rtl" className="p-4 sm:p-6 lg:p-8 max-w-[1440px] mx-auto space-y-5 animate-hamoola-enter">
      {/* Header Banner */}
      <section className="bg-white rounded-xl border border-[#E2E8F0] p-5 sm:p-6 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={cn(
                'inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-xs font-bold',
                entityTheme.badgeClass
              )}
            >
              <Truck className="w-3.5 h-3.5" />
              <span>{entityTheme.label}</span>
            </span>
            <MockDataBadge />
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#F8FAFC] border border-[#CBD5E1] text-[11px] font-bold text-[#334155]">
              <ShieldCheck className="w-3.5 h-3.5 text-[#10B981]" />
              <span>ملكية V1: المركبات المملوكة للمنشأة فقط (Owned)</span>
            </span>
          </div>

          <h2 className="text-lg sm:text-xl font-black text-[#0F172A]">المركبات المملوكة للمنشأة</h2>
          <p className="text-xs sm:text-sm text-[#475569] leading-relaxed">
            عرض تمهيدي في المرحلة الأولى لأسطول المركبات المملوكة للمنشأة ({vehicles.length} مركبات مسجلة تجريبياً).
            تُدار عمليات الإضافة والتحديث والتعطيل الكاملة في المرحلة الثالثة.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={backToDashboard}
            className="min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-xs font-bold text-[#0F172A] cursor-pointer"
          >
            <ArrowRight className="w-4 h-4" />
            <span>العودة للوحة العمليات</span>
          </button>

          <button
            type="button"
            onClick={() => navigate(previewMode ? '/preview/loads/mine' : '/loads/mine')}
            className="min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#D92D20] hover:bg-[#B91C1C] text-xs font-bold text-white cursor-pointer"
          >
            <PackagePlus className="w-4 h-4" />
            <span>حمولاتي وإسناد الأسطول</span>
          </button>
        </div>
      </section>

      {loading ? (
        <LoadingState title="جاري تحميل سجل المركبات المملوكة..." rows={3} />
      ) : error ? (
        <ErrorState description={error} onRetry={loadVehicles} />
      ) : vehicles.length === 0 ? (
        <EmptyState
          title="لا توجد مركبات مملوكة مسجلة"
          description="عند إتاحة إدارة الأسطول الكاملة، ستتمكن المنشأة من تسجيل المركبات المملوكة لها فقط وربطها بالسائقين الداخليين."
          actionLabel="العودة للوحة العمليات"
          onAction={backToDashboard}
        />
      ) : (
        <section aria-label="سجل المركبات المملوكة">
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {vehicles.map((vehicle) => {
              const badge = VEHICLE_STATUS_BADGE[vehicle.status]
              return (
                <article
                  key={vehicle.id}
                  className="bg-white rounded-xl border border-[#E2E8F0] p-4 shadow-2xs space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-extrabold text-[#0F172A]">
                        {vehicle.vehicleTypeLabel}
                      </h3>
                      <p className="text-xs text-[#64748B] mt-0.5">{vehicle.bodyTypeLabel}</p>
                    </div>
                    <span
                      className={cn(
                        'inline-flex items-center px-2.5 py-0.5 rounded-full border text-[11px] font-bold shrink-0',
                        badge.className
                      )}
                    >
                      {badge.label}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#F1F5F9] text-xs">
                    <div>
                      <span className="text-[#64748B] block">رقم اللوحة</span>
                      <strong dir="ltr" className="font-mono text-[#0F172A]">
                        {vehicle.plateNumber}
                      </strong>
                    </div>
                    <div>
                      <span className="text-[#64748B] block">الحمولة القصوى</span>
                      <strong className="text-[#0F172A] tabular-nums">{vehicle.maxLoadTons} طن</strong>
                    </div>
                    <div>
                      <span className="text-[#64748B] block">نوع الملكية</span>
                      <strong className="text-[#0F172A]">مملوكة للمنشأة (Owned)</strong>
                    </div>
                    <div>
                      <span className="text-[#64748B] block">التجهيز</span>
                      <strong className="text-[#0F172A]">
                        {vehicle.supportsRefrigeration ? 'مبردة' : 'نقل قياسي'}
                      </strong>
                    </div>
                  </div>
                </article>
              )
            })}
          </div>
        </section>
      )}
    </div>
  )
}

export default VehiclesStagePlaceholderPage
