import React, { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Eye, PackagePlus, Search, Trash2 } from 'lucide-react'
import type { LoadRecord } from '@hamoola/web-core'
import { Badge, Button, Card, EmptyState, cn } from '@hamoola/web-ui'
import { shipperLoadsService, subscribeMarketplaceUpdates } from '../services/shipperLoadsService'
import { useCommercialWorkspace } from '../state/CommercialWorkspaceContext'

const TABS = [
  { key: 'all', label: 'الكل' },
  { key: 'Draft', label: 'المسودات' },
  { key: 'Published', label: 'المنشورة' },
  { key: 'Awarded', label: 'بانتظار الضمان' },
  { key: 'active_trip', label: 'قيد التنفيذ' },
  { key: 'completed', label: 'المكتملة والمغلقة' },
]

export const CargosPage: React.FC = () => {
  const navigate = useNavigate()
  const { showToast } = useCommercialWorkspace()
  const [loads, setLoads] = useState<LoadRecord[]>([])
  const [tab, setTab] = useState('all')
  const [query, setQuery] = useState('')

  const reload = async () => {
    const items = await shipperLoadsService.listLoads()
    setLoads(items)
  }

  useEffect(() => {
    void reload()
    return subscribeMarketplaceUpdates(() => {
      void reload()
    })
  }, [])

  const filtered = useMemo(() => {
    return loads.filter((l) => {
      if (tab === 'Draft' && l.status !== 'Draft') return false
      if (tab === 'Published' && l.status !== 'Published') return false
      if (tab === 'Awarded' && l.status !== 'Awarded' && l.status !== 'PaymentExpired') return false
      if (tab === 'active_trip' && !['Assigned', 'EnRouteToPickup', 'LoadingStarted', 'InTransit', 'DeliveredPendingConfirmation'].includes(l.status)) return false
      if (tab === 'completed' && !['Completed', 'Closed', 'Archived'].includes(l.status)) return false
      if (query.trim()) {
        const q = query.trim().toLowerCase()
        return (
          l.title.toLowerCase().includes(q) ||
          l.code.toLowerCase().includes(q) ||
          l.pickup.cityName.includes(q) ||
          l.dropoff.cityName.includes(q)
        )
      }
      return true
    })
  }, [loads, tab, query])

  return (
    <div dir="rtl" className="p-4 sm:p-6 lg:p-8 max-w-[1400px] mx-auto space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-black text-[#0B1120]">حمولاتي</h1>
          <p className="text-xs text-[#64748B]">إدارة الشحنات والمسودات والعروض ومتابعة حالة النقل.</p>
        </div>
        <Button variant="emerald" leftIcon={<PackagePlus className="w-4 h-4" />} onClick={() => navigate('/cargos/new')}>
          حمولة جديدة
        </Button>
      </div>

      <Card className="p-4 space-y-4">
        <div className="flex flex-wrap gap-2">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={cn(
                'px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer',
                tab === t.key
                  ? 'bg-[#047857] text-white'
                  : 'bg-[#F1F5F9] text-[#475569] hover:bg-[#E2E8F0]'
              )}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="relative max-w-sm">
          <Search className="w-4 h-4 text-[#94A3B8] absolute right-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="البحث بالعنوان أو الكود أو المدينة..."
            className="w-full min-h-[42px] rounded-xl border border-[#CBD5E1] bg-white pr-9 pl-3 text-xs text-[#0F172A]"
          />
        </div>
      </Card>

      {filtered.length === 0 ? (
        <Card className="p-8">
          <EmptyState
            title="لا توجد حمولات مطابقة"
            description="يمكنك إنشاء حمولة جديدة أو تعديل خيارات التصفية."
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-3">
          {filtered.map((load) => (
            <Card key={load.id} className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-1.5 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-mono text-xs font-bold text-[#64748B]">{load.code}</span>
                  <Badge variant={load.status === 'Draft' ? 'neutral' : load.status === 'Awarded' ? 'warning' : 'info'}>
                    {load.status === 'Draft'
                      ? 'مسودة'
                      : load.status === 'Published'
                        ? 'منشورة'
                        : load.status === 'Awarded'
                          ? 'بانتظار الضمان'
                          : load.status === 'Assigned'
                            ? 'مسندة'
                            : load.status === 'InTransit'
                              ? 'في الطريق'
                              : load.status === 'Completed'
                                ? 'مكتملة'
                                : load.status}
                  </Badge>
                  {load.activeCycleNumber > 0 && (
                    <Badge variant="neutral">الجولة #{load.activeCycleNumber}</Badge>
                  )}
                  <Badge variant="neutral">
                    {load.pricingMode === 'FixedPriceInstantBook' ? 'حجز فوري' : 'عروض أسعار'}
                  </Badge>
                </div>
                <h3 className="text-sm font-black text-[#0B1120]">{load.title}</h3>
                <p className="text-xs text-[#475569]">
                  {load.pickup.cityName} ← {load.dropoff.cityName} • الوزن: {load.totalWeightKg.toLocaleString('en-US')} KG • الأصناف: {load.items.length}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {load.status === 'Draft' && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={async () => {
                      await shipperLoadsService.deleteDraft(load.id)
                      showToast('تم حذف المسودة.')
                      await reload()
                    }}
                    leftIcon={<Trash2 className="w-3.5 h-3.5 text-[#DC2626]" />}
                  >
                    حذف
                  </Button>
                )}
                <Button
                  type="button"
                  variant="emerald"
                  size="sm"
                  onClick={() => navigate(`/cargos/${load.id}`)}
                  leftIcon={<Eye className="w-3.5 h-3.5" />}
                >
                  التفاصيل والإدارة
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
