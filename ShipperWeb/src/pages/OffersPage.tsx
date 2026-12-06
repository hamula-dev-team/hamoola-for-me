import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import type { LoadRecord } from '@hamoola/web-core'
import { Badge, Button, Card, EmptyState } from '@hamoola/web-ui'
import { shipperLoadsService, subscribeMarketplaceUpdates } from '../services/shipperLoadsService'

export const OffersPage: React.FC = () => {
  const navigate = useNavigate()
  const [loads, setLoads] = useState<LoadRecord[]>([])

  useEffect(() => {
    const sync = () => {
      void shipperLoadsService.listLoads().then(setLoads)
    }
    sync()
    return subscribeMarketplaceUpdates(sync)
  }, [])

  const rows = loads.flatMap((load) =>
    load.offers.map((offer) => ({ load, offer }))
  )

  return (
    <div dir="rtl" className="p-4 sm:p-6 lg:p-8 max-w-[1400px] mx-auto space-y-5">
      <div>
        <h1 className="text-xl font-black text-[#0B1120]">العروض والمقارنة</h1>
        <p className="text-xs text-[#64748B]">جميع عروض الأسعار المقدمة على حمولاتك المنشورة مع تمييز العروض المعدلة.</p>
      </div>

      {rows.length === 0 ? (
        <Card className="p-8">
          <EmptyState title="لا توجد عروض واردة حالياً" description="ستظهر هنا العروض فور تقديمها من شركاء النقل أو السائقين المستقلين." />
        </Card>
      ) : (
        <div className="space-y-3">
          {rows.map(({ load, offer }) => (
            <Card key={offer.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-mono text-xs text-[#64748B]">{load.code}</span>
                  <span className="text-sm font-black text-[#0B1120]">{offer.providerDisplayName}</span>
                  {offer.isModified && <Badge variant="warning">مُعدّل (نسخة #{offer.version})</Badge>}
                  <Badge variant={offer.status === 'Pending' ? 'info' : offer.status === 'Accepted' ? 'success' : 'neutral'}>
                    {offer.status === 'Pending' ? 'قيد المراجعة' : offer.status === 'Accepted' ? 'مقبول' : offer.status === 'Rejected' ? 'مرفوض' : offer.status}
                  </Badge>
                </div>
                <p className="text-xs text-[#475569]">{load.title}</p>
                {offer.notes && <p className="text-[11px] text-[#64748B]">{offer.notes}</p>}
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <div className="text-left">
                  <div className="text-base font-black text-[#047857]">{offer.priceSar.toLocaleString('en-US')} ر.ي</div>
                  <div className="text-[10px] text-[#64748B]">{offer.providerType === 'TransportPartner' ? 'شريك نقل' : 'سائق مستقل'}</div>
                </div>
                <Button variant="emerald" size="sm" onClick={() => navigate(`/cargos/${load.id}`)}>
                  معاينة وقبول
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
