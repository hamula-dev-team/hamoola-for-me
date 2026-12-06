import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  ClipboardList,
  Package,
  PackagePlus,
  ShieldCheck,
  Tag,
  Truck,
  Wallet,
} from 'lucide-react'
import type { LoadRecord } from '@hamoola/web-core'
import {
  Badge,
  Button,
  Card,
  EntityLogo3D,
  VerificationStatusBadge,
  usePersistedBusinessLogo,
} from '@hamoola/web-ui'
import { useCommercialAuth } from '../state/CommercialAuthContext'
import { useCommercialWorkspace } from '../state/CommercialWorkspaceContext'
import { shipperLoadsService, subscribeMarketplaceUpdates } from '../services/shipperLoadsService'

const STATUS_BADGE: Record<string, { label: string; variant: 'neutral' | 'info' | 'warning' | 'success' | 'error' }> = {
  Draft: { label: 'مسودة', variant: 'neutral' },
  Published: { label: 'منشورة', variant: 'info' },
  Awarded: { label: 'بانتظار تأكيد الضمان', variant: 'warning' },
  PaymentExpired: { label: 'انتهت مهلة الضمان', variant: 'error' },
  Assigned: { label: 'مسندة للتنفيذ', variant: 'info' },
  InTransit: { label: 'في الطريق', variant: 'info' },
  DeliveredPendingConfirmation: { label: 'بانتظار تأكيد التسليم', variant: 'warning' },
  Completed: { label: 'مكتملة', variant: 'success' },
  Closed: { label: 'مغلقة', variant: 'success' },
}

export const DashboardPage: React.FC = () => {
  const navigate = useNavigate()
  const { user, isCommercialApproved, fetchBusinessLogoBlob } = useCommercialAuth()
  const { companyName, commercialDraft } = useCommercialWorkspace()
  const persistedLogoUrl = usePersistedBusinessLogo(user?.businessLogoDocumentId, fetchBusinessLogoBlob)

  const [loads, setLoads] = useState<LoadRecord[]>([])
  const [walletBalance, setWalletBalance] = useState<number>(0)

  useEffect(() => {
    const sync = () => {
      void shipperLoadsService.listLoads().then(setLoads)
      setWalletBalance(shipperLoadsService.getWalletBalance())
    }
    sync()
    return subscribeMarketplaceUpdates(sync)
  }, [])

  const status = user?.verification?.status
  const crNumber =
    commercialDraft?.companyMerchant?.commercialRegistrationNumber ||
    user?.commercialProfile?.commercialRegisterNumber

  const activeLoadsCount = loads.filter((l) => l.status === 'Published' || l.status === 'Draft').length
  const pendingOffersCount = loads.reduce(
    (sum, l) => sum + l.offers.filter((o) => o.status === 'Pending').length,
    0
  )
  const inExecutionCount = loads.filter((l) =>
    ['Awarded', 'Assigned', 'EnRouteToPickup', 'LoadingStarted', 'InTransit', 'DeliveredPendingConfirmation'].includes(l.status)
  ).length
  const completedCount = loads.filter((l) => l.status === 'Completed' || l.status === 'Closed').length

  const kpis = [
    { label: 'مسودات ومنشورة', value: activeLoadsCount, sub: 'في السوق أو الإعداد', icon: Package, href: '/cargos' },
    { label: 'عروض بانتظار القرار', value: pendingOffersCount, sub: 'من شركاء وسائقين', icon: Tag, href: '/offers' },
    { label: 'قيد الضمان والتنفيذ', value: inExecutionCount, sub: 'رحلات وضمانات نشطة', icon: ClipboardList, href: '/orders' },
    { label: 'الرصيد المتاح (المحفظة)', value: `${walletBalance.toLocaleString('en-US')} ر.ي`, sub: `${completedCount} شحنة مكتملة`, icon: Wallet, href: '/orders' },
  ]

  const recentLoads = loads.slice(0, 5)
  const incomingOffers = loads.flatMap((l) =>
    l.offers.filter((o) => o.status === 'Pending').map((o) => ({ load: l, offer: o }))
  )

  return (
    <div dir="rtl" className="p-4 sm:p-6 lg:p-8 max-w-[1400px] mx-auto space-y-6">
      <Card className="border-r-4 border-r-[#047857] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <EntityLogo3D
            entityKind="CompanyMerchant"
            name={companyName}
            logoUrl={persistedLogoUrl}
            size="lg"
          />
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-xl font-black text-[#0B1120] truncate">{companyName}</h1>
              <VerificationStatusBadge status={status} />
              <Badge variant={isCommercialApproved ? 'success' : 'info'}>
                {isCommercialApproved ? 'ملف تجاري معتمد' : 'شاحن عادي'}
              </Badge>
            </div>
            {crNumber && (
              <p className="text-xs text-[#64748B]">
                السجل التجاري: <span className="font-mono font-bold text-[#0F172A]">{crNumber}</span>
              </p>
            )}
            {!isCommercialApproved && (
              <p className="text-[11px] font-semibold text-[#1D4ED8]">
                يمكنك ترقية حسابك بالملف التجاري لتخصيص فئة الناقلين والاستفادة من مزايا المنشآت.
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {!isCommercialApproved && (
            <Button variant="outline" leftIcon={<ShieldCheck className="w-4 h-4" />} onClick={() => navigate('/onboarding')}>
              ترقية للملف التجاري
            </Button>
          )}
          <Button
            variant="emerald"
            leftIcon={<PackagePlus className="w-4 h-4" />}
            onClick={() => navigate('/cargos/new')}
          >
            إنشاء حمولة جديدة
          </Button>
        </div>
      </Card>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {kpis.map((item, idx) => {
          const Icon = item.icon
          const borderAccents = [
            'border-t-[#1D4ED8]',
            'border-t-[#F59E0B]',
            'border-t-[#047857]',
            'border-t-[#0B1120]',
          ]
          return (
            <Card
              key={item.label}
              onClick={() => navigate(item.href)}
              className={`p-4 space-y-2 cursor-pointer border-t-4 ${borderAccents[idx % 4]} hover:shadow-md transition-all`}
            >
              <div className="flex items-center justify-between text-xs font-bold text-[#64748B]">
                <span>{item.label}</span>
                <Icon className="w-4 h-4 text-[#047857]" />
              </div>
              <div className="text-xl sm:text-2xl font-black text-[#0B1120] tabular-nums">{item.value}</div>
              <p className="text-[11px] text-[#64748B]">{item.sub}</p>
            </Card>
          )
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-black text-[#0B1120]">أحدث الحمولات</h2>
            <Button variant="ghost" size="sm" onClick={() => navigate('/cargos')} leftIcon={<ArrowLeft className="w-3.5 h-3.5" />}>
              عرض الكل
            </Button>
          </div>
          <div className="divide-y divide-[#E2E8F0]">
            {recentLoads.map((load) => {
              const badge = STATUS_BADGE[load.status] ?? { label: load.status, variant: 'neutral' as const }
              return (
                <div
                  key={load.id}
                  onClick={() => navigate(`/cargos/${load.id}`)}
                  className="py-3 flex items-center justify-between gap-3 cursor-pointer hover:bg-[#F8FAFC] px-2 rounded-lg transition-colors"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[#0F172A] truncate">{load.title}</div>
                    <div className="text-[11px] text-[#64748B] mt-0.5">
                      {load.code} • {load.pickup.cityName} ← {load.dropoff.cityName} • {load.totalWeightKg.toLocaleString('en-US')} كجم
                    </div>
                  </div>
                  <Badge variant={badge.variant}>{badge.label}</Badge>
                </div>
              )
            })}
          </div>
        </Card>

        <Card className="p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-black text-[#0B1120]">أحدث العروض الواردة</h2>
            <Button variant="ghost" size="sm" onClick={() => navigate('/offers')} leftIcon={<ArrowLeft className="w-3.5 h-3.5" />}>
              مقارنة العروض
            </Button>
          </div>
          {incomingOffers.length === 0 ? (
            <div className="py-8 text-center text-xs text-[#64748B]">
              <Truck className="w-8 h-8 text-[#CBD5E1] mx-auto mb-2" />
              لا توجد عروض معلقة حالياً.
            </div>
          ) : (
            <div className="divide-y divide-[#E2E8F0]">
              {incomingOffers.map(({ load, offer }) => (
                <div
                  key={offer.id}
                  onClick={() => navigate(`/cargos/${load.id}`)}
                  className="py-3 flex items-center justify-between gap-3 cursor-pointer hover:bg-[#F8FAFC] px-2 rounded-lg transition-colors"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-[#0F172A]">{offer.providerDisplayName}</span>
                      {offer.isModified && <Badge variant="warning">مُعدّل</Badge>}
                    </div>
                    <div className="text-[11px] text-[#64748B] truncate mt-0.5">{load.title}</div>
                  </div>
                  <div className="text-left shrink-0">
                    <div className="text-sm font-black text-[#047857]">{offer.priceSar.toLocaleString('en-US')} ر.ي</div>
                    <div className="text-[10px] text-[#64748B]">{offer.providerType === 'TransportPartner' ? 'شريك نقل' : 'سائق مستقل'}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  )
}
