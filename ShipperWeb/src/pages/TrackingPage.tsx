import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CheckCircle2, MapPin, Truck } from 'lucide-react'
import type { LoadRecord } from '@hamoola/web-core'
import { Badge, Button, Card, EmptyState } from '@hamoola/web-ui'
import { shipperLoadsService, subscribeMarketplaceUpdates } from '../services/shipperLoadsService'

const MILESTONE_LABELS: Record<string, string> = {
  Assigned: 'مسندة للناقل',
  EnRouteToPickup: 'متجه للتحميل',
  ArrivedAtPickup: 'وصل لموقع التحميل',
  LoadingStarted: 'جاري التحميل',
  InTransit: 'في الطريق',
  ArrivedAtDropoff: 'وصل لموقع التسليم',
  DeliveredPendingConfirmation: 'بانتظار تأكيد الاستلام',
  Completed: 'مكتملة',
}

const MILESTONES = Object.keys(MILESTONE_LABELS)

export const TrackingPage: React.FC = () => {
  const navigate = useNavigate()
  const [loads, setLoads] = useState<LoadRecord[]>([])

  useEffect(() => {
    const sync = () => {
      void shipperLoadsService.listLoads().then((all) =>
        setLoads(
          all.filter((l) =>
            [
              'Assigned',
              'EnRouteToPickup',
              'ArrivedAtPickup',
              'LoadingStarted',
              'InTransit',
              'ArrivedAtDropoff',
              'DeliveredPendingConfirmation',
              'Completed',
            ].includes(l.status)
          )
        )
      )
    }
    sync()
    return subscribeMarketplaceUpdates(sync)
  }, [])

  return (
    <div dir="rtl" className="p-4 sm:p-6 lg:p-8 max-w-[1400px] mx-auto space-y-5">
      <div>
        <h1 className="text-xl font-black text-[#0B1120]">التنفيذ والتتبع المباشر</h1>
        <p className="text-xs text-[#64748B]">متابعة مراحل الرحلة الميدانية حتى رفع POD وتأكيد الاستلام.</p>
      </div>

      {loads.length === 0 ? (
        <Card className="p-8">
          <EmptyState title="لا توجد رحلات قيد التنفيذ" description="تظهر هنا الرحلات النشطة بعد تأكيد حجز الضمان وإسناد السائق." />
        </Card>
      ) : (
        <div className="space-y-4">
          {loads.map((load) => {
            const currentIdx = Math.max(0, MILESTONES.indexOf(load.status))
            return (
              <Card key={load.id} className="p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs text-[#64748B]">{load.code}</span>
                      <Badge variant="info">{MILESTONE_LABELS[load.status] ?? load.status}</Badge>
                    </div>
                    <h3 className="text-sm font-black text-[#0B1120]">{load.title}</h3>
                    <p className="text-xs text-[#475569] flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-[#047857]" />
                      <span>{load.pickup.cityName} ← {load.dropoff.cityName}</span>
                      {load.assignedDriverName && (
                        <>
                          <span>•</span>
                          <Truck className="w-3.5 h-3.5 text-[#1D4ED8]" />
                          <span>السائق: {load.assignedDriverName} ({load.assignedVehiclePlate})</span>
                        </>
                      )}
                    </p>
                  </div>
                  <Button variant="outline" size="sm" onClick={() => navigate(`/cargos/${load.id}`)}>
                    فتح تفاصيل الرحلة وPOD
                  </Button>
                </div>

                <div className="grid grid-cols-4 sm:grid-cols-8 gap-2 pt-2 border-t border-[#E2E8F0]">
                  {MILESTONES.map((step, idx) => (
                    <div
                      key={step}
                      className={`rounded-lg p-2 text-center text-[10px] font-bold border ${
                        idx <= currentIdx
                          ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#047857]'
                          : 'bg-[#F8FAFC] border-[#E2E8F0] text-[#94A3B8]'
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 mx-auto mb-1" />
                      <div className="truncate">{MILESTONE_LABELS[step] ?? step}</div>
                    </div>
                  ))}
                </div>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
