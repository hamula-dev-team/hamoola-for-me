import React, { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Building2, PackageSearch, PlusCircle, Search, Truck } from 'lucide-react'
import {
  DEFAULT_CARGO_CATEGORY_CATALOG,
  formatYerCurrency,
  listMarketplaceLoads,
  subscribeMarketplaceUpdates,
  type LoadRecord,
} from '@hamoola/web-core'
import { usePersistedBusinessLogo } from '@hamoola/web-ui'
import { useAuth } from '../../../core/auth/AuthContext'
import { resolveOfficeDisplayName } from '../../../shared/utils/officeDisplay'
import { getEntityTheme, resolveEffectiveEntityKind } from '../../../shared/utils/entityTheme'
import { EntityLogo } from '../../../shared/components/EntityLogo'
import { VerificationNoticeBanner } from '../../../shared/components/VerificationNoticeBanner'
import { getDashboardDataset } from '../data/mockDashboardData'
import type { EntityKind, RecentLoadItem } from '../types/dashboard.types'
import { KpiMetricCard } from '../components/KpiMetricCard'
import { AttentionQueuePanel } from '../components/AttentionQueuePanel'
import { ActiveOperationsMiniMap } from '../components/ActiveOperationsMiniMap'
import { RecentLoadsTable, type LoadTableFilter } from '../components/RecentLoadsTable'
import { useDashboardShell } from '../context/DashboardShellContext'
import { cn } from '../../../shared/utils/cn'

export interface DashboardPageProps {
  previewMode?: boolean
}

export const DashboardPage: React.FC<DashboardPageProps> = ({ previewMode = false }) => {
  const { user, partnerType, isAuthenticated, refreshCurrentUser, fetchBusinessLogoBlob } = useAuth()
  const shellCtx = useDashboardShell()
  const navigate = useNavigate()
  const [isRefreshingStatus, setIsRefreshingStatus] = useState(false)
  const [tableFilter, setTableFilter] = useState<LoadTableFilter>('all')
  const [sharedLoads, setSharedLoads] = useState<LoadRecord[]>(() => listMarketplaceLoads())

  useEffect(() => {
    const sync = () => setSharedLoads(listMarketplaceLoads())
    sync()
    return subscribeMarketplaceUpdates(sync)
  }, [])

  const persistedLogoUrl = usePersistedBusinessLogo(
    previewMode ? null : user?.businessLogoDocumentId,
    fetchBusinessLogoBlob
  )

  const resolvedAccountType: EntityKind = resolveEffectiveEntityKind({
    previewMode,
    isAuthenticated,
    userAccountType: user?.accountType,
    userPartnerType: partnerType,
    previewEntityKind: shellCtx?.previewEntityKind,
  })
  const entityTheme = useMemo(() => getEntityTheme(resolvedAccountType), [resolvedAccountType])
  const entityDisplayName = useMemo(() => {
    if (previewMode) return entityTheme.label
    return resolveOfficeDisplayName({
      userFullName: user?.fullName,
      fallback: entityTheme.label,
    })
  }, [entityTheme.label, previewMode, user?.fullName])

  const baseDataset = useMemo(() => getDashboardDataset(resolvedAccountType), [resolvedAccountType])

  const mergedLoads: RecentLoadItem[] = useMemo(() => {
    const livePublished: RecentLoadItem[] = sharedLoads
      .filter(
        (r) =>
          r.originKind === 'ShipperLoad' &&
          r.status === 'Published' &&
          r.targetAudience !== 'IndependentDriversOnly'
      )
      .map((r) => {
        const catName =
          DEFAULT_CARGO_CATEGORY_CATALOG.find((c) => c.code === r.categoryCode)?.nameAr ?? r.categoryCode
        const hasPending = r.offers.some((o) => o.status === 'Pending')
        const tons = Math.max(0.1, Math.round((r.totalWeightKg / 1000) * 10) / 10)
        return {
          id: r.id,
          loadNumber: r.code,
          pickupPoint: `${r.pickup.cityName} — نقطة التحميل`,
          pickupCity: r.pickup.cityName,
          dropoffPoint: `${r.dropoff.cityName} — نقطة التسليم`,
          dropoffCity: r.dropoff.cityName,
          cargoType: catName,
          cargoWeight: `${tons.toLocaleString('en-US')} طن`,
          vehicleRequired: r.preferredTruckType || 'حسب المواصفات',
          merchantName: 'شاحن موثق',
          status: hasPending ? 'offer_review' : 'available',
          statusLabel: hasPending ? 'قيد مراجعة العروض' : 'متاح للتقديم',
          publishedAt: r.createdAtUtc.slice(0, 10),
          publishedRelative: 'مباشر الآن',
          estimatedRate: formatYerCurrency(r.fixedPriceSar ?? r.indicativeBudgetSar ?? 1850000),
          notes: r.title,
        }
      })

    const codes = new Set(livePublished.map((l) => l.loadNumber))
    return [
      ...livePublished,
      ...baseDataset.recentLoads.filter((l) => !codes.has(l.loadNumber)),
    ]
  }, [baseDataset.recentLoads, sharedLoads])

  const kpis = useMemo(() => {
    const openMarketCount = mergedLoads.filter((l) => l.status === 'available').length
    return baseDataset.kpis.map((kpi) =>
      kpi.id === 'available_loads'
        ? { ...kpi, value: Math.max(kpi.value ?? 0, openMarketCount) }
        : kpi
    )
  }, [baseDataset.kpis, mergedLoads])

  const filteredLoads = useMemo(() => {
    const q = (shellCtx?.searchQuery ?? '').trim().toLowerCase()
    return mergedLoads.filter((load) => {
      if (tableFilter !== 'all' && load.status !== tableFilter) return false
      if (!q) return true
      return (
        load.loadNumber.toLowerCase().includes(q) ||
        load.cargoType.toLowerCase().includes(q) ||
        load.pickupCity.toLowerCase().includes(q) ||
        load.dropoffCity.toLowerCase().includes(q)
      )
    })
  }, [mergedLoads, shellCtx?.searchQuery, tableFilter])

  const fleetSummary = [
    { label: 'مركبات متاحة للتشغيل', value: resolvedAccountType === 'TransportCompany' ? '14 مركبة' : '7 مركبات' },
    { label: 'سائقو الأسطول المعتمدون', value: resolvedAccountType === 'TransportCompany' ? '18 سائقاً' : '9 سائقين' },
    { label: 'حمولات متاحة بالسوق الآن', value: `${mergedLoads.filter((l) => l.status === 'available').length} حمولة` },
  ]

  const notify = (message: string) => shellCtx?.showShellToast(message)
  const toRoute = (path: string) => (previewMode ? `/preview${path}` : path)
  const verification = user?.verification
  const showVerificationBanner = !previewMode && verification?.status !== 'Approved'

  const handleRefreshVerificationStatus = async (): Promise<boolean> => {
    setIsRefreshingStatus(true)
    try {
      const updatedUser = await refreshCurrentUser()
      if (updatedUser?.verification?.status === 'Approved') {
        notify('تم اعتماد وتوثيق المنشأة بنجاح.')
        return true
      }
      notify('تم تحديث حالة التوثيق.')
      return false
    } catch {
      notify('تعذر تحديث حالة التوثيق حالياً.')
      return false
    } finally {
      setIsRefreshingStatus(false)
    }
  }

  const EntityIcon = resolvedAccountType === 'TransportCompany' ? Truck : Building2

  return (
    <div dir="rtl" className="p-4 sm:p-6 lg:p-8 max-w-[1440px] mx-auto space-y-5 sm:space-y-6 animate-hamoola-enter">
      <section
        className={cn(
          'bg-white rounded-xl border border-[#E2E8F0] border-r-4 p-4 sm:p-6 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-4 sm:gap-5',
          entityTheme.accentBorderClass
        )}
      >
        <div className="flex items-center gap-3.5 min-w-0">
          <EntityLogo
            entityKind={resolvedAccountType}
            name={entityDisplayName}
            logoUrl={previewMode ? undefined : persistedLogoUrl}
            size="lg"
          />
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className={cn('inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-xs font-bold', entityTheme.badgeClass)}>
                <EntityIcon className="w-3.5 h-3.5" />
                <span>{entityTheme.label}</span>
              </span>
              <span className="text-xs font-bold text-[#334155] truncate">{entityDisplayName}</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-[#0F172A] tracking-tight">لوحة العمليات</h2>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => navigate(toRoute('/loads/market'))}
            className="min-h-[42px] inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] active:scale-[0.985] text-xs font-bold text-[#0F172A] transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D92D20]"
          >
            <PackageSearch className="w-4 h-4 text-[#334155]" />
            <span>استعراض السوق</span>
          </button>
          <button
            type="button"
            onClick={() => shellCtx?.focusSearchInput()}
            className="min-h-[42px] inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] active:scale-[0.985] text-xs font-bold text-[#0F172A] transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D92D20]"
          >
            <Search className="w-4 h-4 text-[#334155]" />
            <span>بحث سريع</span>
          </button>
          <button
            type="button"
            onClick={() => navigate(toRoute('/loads/mine'))}
            className="min-h-[42px] inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#D92D20] hover:bg-[#B91C1C] active:scale-[0.985] text-xs font-bold text-white shadow-xs transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D92D20] focus-visible:ring-offset-2"
          >
            <PlusCircle className="w-4 h-4" />
            <span>إنشاء حمولة</span>
          </button>
        </div>
      </section>

      {showVerificationBanner && (
        <VerificationNoticeBanner
          status={verification?.status}
          submissionNumber={verification?.submissionNumber}
          publicNotes={verification?.publicNotes}
          submittedAtUtc={verification?.submittedAtUtc}
          onRefreshStatus={handleRefreshVerificationStatus}
          isRefreshing={isRefreshingStatus}
        />
      )}

      <section aria-labelledby="fleet-summary-title" className="bg-white rounded-xl border border-[#E2E8F0] px-4 py-3 sm:px-5 shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
          <h2 id="fleet-summary-title" className="text-sm font-extrabold text-[#0F172A]">ملخص الأسطول والسوق</h2>
          <span className="text-xs font-semibold text-[#047857]">متصل بسجل السوق الموحد</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-4">
          {fleetSummary.map((item) => (
            <div key={item.label} className="flex items-center justify-between gap-3 rounded-lg bg-[#F8FAFC] px-3 py-2.5 text-xs">
              <span className="text-[#475569]">{item.label}</span>
              <strong className="font-mono tabular-nums text-[#0F172A]">{item.value}</strong>
            </div>
          ))}
        </div>
      </section>

      <section aria-labelledby="dashboard-metrics-title" className="space-y-3">
        <h2 id="dashboard-metrics-title" className="text-sm font-extrabold text-[#0F172A]">مؤشرات النشاط</h2>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {kpis.map((metric) => (
            <KpiMetricCard
              key={metric.id}
              metric={metric}
              isSelected={Boolean(metric.filterTarget && tableFilter === metric.filterTarget)}
              onSelect={(selected) => {
                if (selected.filterTarget) {
                  setTableFilter((prev) => (prev === selected.filterTarget ? 'all' : selected.filterTarget))
                }
              }}
            />
          ))}
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-stretch">
        <div className="lg:col-span-5">
          <AttentionQueuePanel
            counters={baseDataset.attentionCounters}
            items={baseDataset.attentionItems}
            onItemAction={() => navigate(toRoute('/loads/market'))}
            isDataAvailable
          />
        </div>
        <div className="lg:col-span-7">
          <ActiveOperationsMiniMap
            operations={baseDataset.activeOperations}
            onOpenFullMap={() => navigate(toRoute('/map'))}
          />
        </div>
      </div>

      <RecentLoadsTable
        loads={filteredLoads}
        totalCount={mergedLoads.length}
        activeFilter={tableFilter}
        searchQuery={shellCtx?.searchQuery ?? ''}
        onFilterChange={setTableFilter}
        onClearSearch={() => shellCtx?.setSearchQuery('')}
        onSelectLoad={() => navigate(toRoute('/loads/market'))}
        isDataAvailable
      />
    </div>
  )
}

export default DashboardPage
