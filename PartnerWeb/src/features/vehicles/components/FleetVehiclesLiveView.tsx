import React, { useCallback, useEffect, useState } from 'react'
import { AlertCircle, CheckCircle2, Plus, Truck } from 'lucide-react'
import { HamoolaButton } from '../../../shared/components/HamoolaButton'
import { HamoolaCard } from '../../../shared/components/HamoolaCard'
import { HamoolaInput } from '../../../shared/components/HamoolaInput'
import {
  partnerOnboardingService,
  type FleetDriverSummaryDto,
  type FleetVehicleSummaryDto,
} from '../../onboarding/services/partnerOnboardingService'

export const FleetVehiclesLiveView: React.FC = () => {
  const [vehicles, setVehicles] = useState<FleetVehicleSummaryDto[]>([])
  const [drivers, setDrivers] = useState<FleetDriverSummaryDto[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)

  const [plateNumber, setPlateNumber] = useState('')
  const [chassisNumber, setChassisNumber] = useState('')
  const [manufactureYear, setManufactureYear] = useState('2024')
  const [maxPayloadKg, setMaxPayloadKg] = useState('15000')
  const [registering, setRegistering] = useState(false)
  const [assignDriverByVehicle, setAssignDriverByVehicle] = useState<Record<string, string>>({})

  const loadData = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [vRes, dRes] = await Promise.allSettled([
        partnerOnboardingService.getFleetVehicles(),
        partnerOnboardingService.getFleetDrivers(),
      ])
      if (vRes.status === 'fulfilled') setVehicles(vRes.value)
      else setError(vRes.reason instanceof Error ? vRes.reason.message : 'تعذر تحميل المركبات.')
      if (dRes.status === 'fulfilled') setDrivers(dRes.value)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadData()
  }, [loadData])

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!plateNumber.trim() || !chassisNumber.trim()) return
    setRegistering(true)
    setError(null)
    setSuccessMsg(null)
    try {
      await partnerOnboardingService.registerFleetVehicle({
        unitRole: 'IntegratedTruck',
        vehicleType: 'Truck',
        bodyType: 'Flatbed',
        plateNumber: plateNumber.trim(),
        chassisNumber: chassisNumber.trim(),
        manufactureYear: Number(manufactureYear) || 2024,
        maxPayloadKg: Number(maxPayloadKg) || 10000,
        inputPayloadUnit: 'Kilogram',
        volumeCapacityCubicMeters: 30,
      })
      setPlateNumber('')
      setChassisNumber('')
      setSuccessMsg('تم تسجيل مركبة الأسطول بنجاح.')
      await loadData()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تسجيل المركبة.')
    } finally {
      setRegistering(false)
    }
  }

  const handleAssign = async (vehicleId: string) => {
    const driverId = assignDriverByVehicle[vehicleId]
    if (!driverId) return
    setError(null)
    setSuccessMsg(null)
    try {
      await partnerOnboardingService.assignFleetVehicleToDriver(driverId, vehicleId)
      setSuccessMsg('تم إسناد المركبة إلى سائق الأسطول بنجاح.')
      await loadData()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر إسناد المركبة.')
    }
  }

  return (
    <div dir="rtl" className="max-w-5xl mx-auto p-4 sm:p-6 lg:p-8 space-y-6">
      <div className="flex items-center gap-3">
        <div className="w-11 h-11 rounded-2xl bg-[#EFF6FF] border border-[#BFDBFE] text-[#1D4ED8] flex items-center justify-center">
          <Truck className="w-5 h-5" />
        </div>
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-[#0B1120]">مركبات الأسطول والتعيينات</h1>
          <p className="text-xs text-[#64748B]">
            إدارة مركبات شريك النقل وإسنادها مباشرة لسائقي الأسطول.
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
          <Plus className="w-4 h-4 text-[#1D4ED8]" />
          <span>تسجيل مركبة أسطول جديدة</span>
        </h2>
        <form onSubmit={handleRegister} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
          <HamoolaInput label="رقم اللوحة *" dir="ltr" value={plateNumber} onChange={(e) => setPlateNumber(e.target.value)} required />
          <HamoolaInput label="رقم الهيكل (VIN) *" dir="ltr" value={chassisNumber} onChange={(e) => setChassisNumber(e.target.value)} required />
          <HamoolaInput label="سنة الصنع" type="number" dir="ltr" value={manufactureYear} onChange={(e) => setManufactureYear(e.target.value)} />
          <HamoolaInput label="الحمولة (كجم)" type="number" dir="ltr" value={maxPayloadKg} onChange={(e) => setMaxPayloadKg(e.target.value)} />
          <HamoolaButton type="submit" variant="primary" isLoading={registering}>
            تسجيل المركبة
          </HamoolaButton>
        </form>
      </HamoolaCard>

      <HamoolaCard className="p-5 bg-white border-[#E2E8F0] space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-black text-[#0B1120]">المركبات المسجلة ({vehicles.length})</h2>
          <HamoolaButton type="button" variant="outline" size="sm" onClick={loadData}>
            تحديث القائمة
          </HamoolaButton>
        </div>

        {loading ? (
          <div className="py-8 text-center text-xs text-[#64748B]">جاري تحميل بيانات المركبات...</div>
        ) : vehicles.length === 0 ? (
          <div className="py-8 text-center text-xs text-[#64748B]">لا توجد مركبات مسجلة لهذا الحساب بعد.</div>
        ) : (
          <div className="divide-y divide-[#E2E8F0]">
            {vehicles.map((v) => (
              <div key={v.vehicleId} className="py-3.5 flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="text-sm font-bold text-[#0B1120]" dir="ltr">
                    {v.plateNumber} — {v.vehicleType} ({v.bodyType})
                  </div>
                  <div className="text-xs text-[#64748B]">
                    السنة: {v.manufactureYear} | الحمولة القصوى: {v.maxPayloadKg} كجم
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <select
                    value={assignDriverByVehicle[v.vehicleId] || v.assignedFleetDriverUserProfileId || ''}
                    onChange={(e) =>
                      setAssignDriverByVehicle((prev) => ({ ...prev, [v.vehicleId]: e.target.value }))
                    }
                    className="min-h-[38px] rounded-xl border border-[#CBD5E1] px-2.5 text-xs bg-white"
                  >
                    <option value="">اختر سائق أسطول</option>
                    {drivers.map((d) => (
                      <option key={d.driverUserProfileId} value={d.driverUserProfileId}>
                        {d.fullName}
                      </option>
                    ))}
                  </select>
                  <HamoolaButton type="button" variant="outline" size="sm" onClick={() => handleAssign(v.vehicleId)}>
                    إسناد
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
