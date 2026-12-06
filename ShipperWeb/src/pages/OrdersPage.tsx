import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import type { LoadRecord } from '@hamoola/web-core'
import { Badge, Button, Card, EmptyState } from '@hamoola/web-ui'
import { shipperLoadsService, subscribeMarketplaceUpdates } from '../services/shipperLoadsService'

export const OrdersPage: React.FC = () => {
  const navigate = useNavigate()
  const [loads, setLoads] = useState<LoadRecord[]>([])

  useEffect(() => {
    const sync = () => {
      void shipperLoadsService.listLoads().then((all) =>
        setLoads(
          all.filter((l) =>
            ['Awarded', 'PaymentExpired', 'Assigned', 'EnRouteToPickup', 'LoadingStarted', 'InTransit', 'DeliveredPendingConfirmation', 'Completed', 'Closed'].includes(l.status)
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
        <h1 className="text-xl font-black text-[#0B1120]">الترسية والضمان المالي</h1>
        <p className="text-xs text-[#64748B]">متابعة الشحنات المرساة وحالات تأكيد الضمان المالي والتسليم.</p>
      </div>

      {loads.length === 0 ? (
        <Card className="p-8">
          <EmptyState title="لا توجد عمليات ترسية نشطة" description="تظهر هنا الحمولات بمجرد قبول عرض أو إتمام الحجز الفوري." />
        </Card>
      ) : (
        <div className="space-y-3">
          {loads.map((load) => (
            <Card key={load.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-mono text-xs text-[#64748B]">{load.code}</span>
                  <Badge variant={load.status === 'Awarded' ? 'warning' : load.status === 'Completed' ? 'success' : 'info'}>
                    {load.status === 'Awarded' ? 'بانتظار تأكيد الضمان' : load.status === 'Assigned' ? 'مسندة للناقل' : load.status === 'InTransit' ? 'في الطريق' : load.status === 'Completed' ? 'مكتملة' : load.status}
                  </Badge>
                  {load.escrow && (
                    <Badge variant="neutral">
                      الضمان: {load.escrow.status === 'PendingConfirmation' ? 'بانتظار التأكيد' : load.escrow.status === 'Reserved' ? 'محجوز' : load.escrow.status === 'Released' ? 'محرّر' : load.escrow.status}
                    </Badge>
                  )}
                </div>
                <h3 className="text-sm font-black text-[#0B1120]">{load.title}</h3>
                <p className="text-xs text-[#64748B]">
                  الناقل الفائز: {load.awardedProviderName || '—'} {load.escrow ? `• ${load.escrow.grossAmountSar.toLocaleString('en-US')} ر.ي` : ''}
                </p>
              </div>
              <Button variant="emerald" size="sm" onClick={() => navigate(`/cargos/${load.id}`)}>
                إدارة الترسية والضمان
              </Button>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
