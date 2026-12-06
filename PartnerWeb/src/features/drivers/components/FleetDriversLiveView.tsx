import React, { useCallback, useEffect, useState } from 'react'
import { AlertCircle, CheckCircle2, Phone, ShieldAlert, Truck, UserPlus, Users2 } from 'lucide-react'
import { HamoolaButton } from '../../../shared/components/HamoolaButton'
import { HamoolaCard } from '../../../shared/components/HamoolaCard'
import { HamoolaInput } from '../../../shared/components/HamoolaInput'
import {
  partnerOnboardingService,
  type FleetDriverSummaryDto,
} from '../../onboarding/services/partnerOnboardingService'

export const FleetDriversLiveView: React.FC = () => {
  const [drivers, setDrivers] = useState<FleetDriverSummaryDto[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)

  const [fullName, setFullName] = useState('')
  const [phoneNumber, setPhoneNumber] = useState('')
  const [adding, setAdding] = useState(false)
  const [busyDriverId, setBusyDriverId] = useState<string | null>(null)

  const loadDrivers = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const list = await partnerOnboardingService.getFleetDrivers()
      setDrivers(list)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تحميل قائمة سائقي الأسطول.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadDrivers()
  }, [loadDrivers])

  const handleAddDriver = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!fullName.trim() || !phoneNumber.trim()) return
    setAdding(true)
    setError(null)
    setSuccessMsg(null)
    try {
      await partnerOnboardingService.addFleetDriver(fullName.trim(), phoneNumber.trim())
      setFullName('')
      setPhoneNumber('')
      setSuccessMsg('تم إضافة سائق الأسطول بنجاح. يمكنه الآن الدخول لتطبيق الجوال عبر OTP.')
      await loadDrivers()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر إضافة سائق الأسطول.')
    } finally {
      setAdding(false)
    }
  }

  const handleStatusChange = async (
    driverId: string,
    action: 'Suspend' | 'Reactivate' | 'Unlink'
  ) => {
    setBusyDriverId(driverId)
    setError(null)
    setSuccessMsg(null)
    try {
      await partnerOnboardingService.updateFleetDriverStatus(driverId, action)
      setSuccessMsg('تم تحديث حالة سائق الأسطول.')
      await loadDrivers()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تحديث حالة السائق.')
    } finally {
      setBusyDriverId(null)
    }
  }

  return (
    <div dir="rtl" className="max-w-5xl mx-auto p-4 sm:p-6 lg:p-8 space-y-6">
      <div className="flex items-center gap-3">
        <div className="w-11 h-11 rounded-2xl bg-[#ECFDF5] border border-[#A7F3D0] text-[#047857] flex items-center justify-center">
          <Users2 className="w-5 h-5" />
        </div>
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-[#0B1120]">إدارة سائقي الأسطول (FleetDrivers)</h1>
          <p className="text-xs text-[#64748B]">
            أضف سائقي أسطولك برقم الجوال وفق ADR-002 (دخولهم عبر تطبيق الجوال بـ OTP دون بيانات أسعار أو عمولات).
          </p>
        </div>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-3.5 text-xs text-[#991B1B] flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {successMsg && (
        <div role="status" className="rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] p-3.5 text-xs text-[#065F46] font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      <HamoolaCard className="p-5 bg-white border-[#E2E8F0]">
        <h2 className="text-sm font-black text-[#0B1120] mb-4 flex items-center gap-2">
          <UserPlus className="w-4 h-4 text-[#047857]" />
          <span>إضافة سائق أسطول جديد</span>
        </h2>
        <form onSubmit={handleAddDriver} className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
          <HamoolaInput
            label="الاسم الكامل للسائق *"
            placeholder="مثال: سالم محمد العتيبي"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            required
          />
          <HamoolaInput
            label="رقم جوال السائق *"
            dir="ltr"
            placeholder="+9677XXXXXXXX"
            value={phoneNumber}
            onChange={(e) => setPhoneNumber(e.target.value)}
            required
          />
          <HamoolaButton type="submit" variant="primary" isLoading={adding} leftIcon={<UserPlus className="w-4 h-4" />}>
            إضافة السائق
          </HamoolaButton>
        </form>
      </HamoolaCard>

      <HamoolaCard className="p-5 bg-white border-[#E2E8F0] space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-black text-[#0B1120]">السائقون المرتبطون ({drivers.length})</h2>
          <HamoolaButton type="button" variant="outline" size="sm" onClick={loadDrivers}>
            تحديث القائمة
          </HamoolaButton>
        </div>

        {loading ? (
          <div className="py-8 text-center text-xs text-[#64748B]">جاري تحميل بيانات سائقي الأسطول...</div>
        ) : drivers.length === 0 ? (
          <div className="py-8 text-center text-xs text-[#64748B]">
            لا يوجد سائقو أسطول مضافون حتى الآن. أضف أول سائق من النموذج أعلاه.
          </div>
        ) : (
          <div className="divide-y divide-[#E2E8F0]">
            {drivers.map((d) => (
              <div key={d.driverUserProfileId} className="py-3.5 flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="text-sm font-bold text-[#0B1120]">{d.fullName}</div>
                  <div className="flex flex-wrap items-center gap-3 text-xs text-[#64748B]">
                    <span className="inline-flex items-center gap-1 font-mono" dir="ltr">
                      <Phone className="w-3.5 h-3.5" />
                      {d.phoneNumberE164}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-[#F1F5F9] text-[#334155] font-semibold text-[11px]">
                      {d.fleetStatus}
                    </span>
                    {d.assignedVehicle && (
                      <span className="inline-flex items-center gap-1 text-[#047857] font-semibold">
                        <Truck className="w-3.5 h-3.5" />
                        {d.assignedVehicle.plateNumber}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {d.fleetStatus === 'Suspended' ? (
                    <HamoolaButton
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={busyDriverId === d.driverUserProfileId}
                      onClick={() => handleStatusChange(d.driverUserProfileId, 'Reactivate')}
                    >
                      إعادة تفعيل
                    </HamoolaButton>
                  ) : (
                    <HamoolaButton
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={busyDriverId === d.driverUserProfileId}
                      onClick={() => handleStatusChange(d.driverUserProfileId, 'Suspend')}
                    >
                      تعليق
                    </HamoolaButton>
                  )}
                  <HamoolaButton
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={busyDriverId === d.driverUserProfileId}
                    onClick={() => handleStatusChange(d.driverUserProfileId, 'Unlink')}
                    leftIcon={<ShieldAlert className="w-3.5 h-3.5 text-[#DC2626]" />}
                  >
                    فصل
                  </HamoolaButton>
                </div>
              </div>
            ))}
          </div>
        )}
      </HamoolaCard>
    </div>
  )
}
