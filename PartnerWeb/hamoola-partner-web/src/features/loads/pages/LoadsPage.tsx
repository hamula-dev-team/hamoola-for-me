import React, { useMemo, useState } from 'react'
import { useAuth } from '../../../core/auth/AuthContext'
import { resolveEffectiveEntityKind } from '../../../shared/utils/entityTheme'
import { useDashboardShell } from '../../dashboard/context/DashboardShellContext'
import type { EntityKind } from '../../dashboard/types/dashboard.types'
import { LoadsSummaryStrip } from '../components/LoadsSummaryStrip'
import { LoadsToolbar } from '../components/LoadsToolbar'
import { LoadsTable } from '../components/LoadsTable'
import { LoadDetailsDrawer } from '../components/LoadDetailsDrawer'
import { getLoadsDataset } from '../data/mockLoadsData'
import { LiveServiceUnavailableWrapper } from '../../../shared/components/LiveServiceUnavailableWrapper'
import type {
  LoadListItem,
  LoadsSortOrder,
  LoadsStatusFilter,
  PublishedDateRangeFilter,
} from '../types/loads.types'

export interface LoadsPageProps {
  previewMode?: boolean
}

const REFERENCE_TODAY_ISO = '2026-11-27'

function matchesPublishedRange(
  publishedDateIso: string,
  range: PublishedDateRangeFilter
): boolean {
  if (range === 'all') return true
  if (range === 'today') return publishedDateIso === REFERENCE_TODAY_ISO
  if (range === 'last_3_days') return publishedDateIso >= '2026-11-25'
  if (range === 'last_7_days') return publishedDateIso >= '2026-11-21'
  if (range === 'this_month') return publishedDateIso >= '2026-11-01'
  return true
}

export const LoadsPage: React.FC<LoadsPageProps> = ({ previewMode = false }) => {
  const isFrontendMock = import.meta.env.VITE_API_MODE !== 'live'
  if (!previewMode && !isFrontendMock) {
    return (
      <LiveServiceUnavailableWrapper
        title="سوق الحمولات"
        description="لا يوجد مصدر بيانات تشغيلي موصول بسوق الحمولات حتى الآن."
      />
    )
  }
  return <LoadsPagePreview previewMode={previewMode} />
}

const LoadsPagePreview: React.FC<LoadsPageProps> = ({ previewMode = false }) => {
  const { user, partnerType, isAuthenticated } = useAuth()
  const shellCtx = useDashboardShell()

  const resolvedAccountType: EntityKind = resolveEffectiveEntityKind({
    previewMode,
    isAuthenticated,
    userAccountType: user?.accountType,
    userPartnerType: partnerType,
    previewEntityKind: shellCtx?.previewEntityKind,
  })

  const dataset = useMemo(() => getLoadsDataset(resolvedAccountType), [resolvedAccountType])

  // Toolbar search + filters + sorting + pagination
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<LoadsStatusFilter>('all')
  const [pickupCityFilter, setPickupCityFilter] = useState<string>('all')
  const [dropoffCityFilter, setDropoffCityFilter] = useState<string>('all')
  const [publishedRangeFilter, setPublishedRangeFilter] =
    useState<PublishedDateRangeFilter>('all')
  const [cargoTypeFilter, setCargoTypeFilter] = useState<string>('all')
  const [sortOrder, setSortOrder] = useState<LoadsSortOrder>('newest')
  const [currentPage, setCurrentPage] = useState<number>(1)
  const [pageSize, setPageSize] = useState<number>(10)
  const [selectedLoad, setSelectedLoad] = useState<LoadListItem | null>(null)

  const combinedSearch = searchQuery.trim() !== '' ? searchQuery : shellCtx?.searchQuery ?? ''

  const activeFilterCount = useMemo(() => {
    let count = 0
    if (statusFilter !== 'all') count += 1
    if (pickupCityFilter !== 'all') count += 1
    if (dropoffCityFilter !== 'all') count += 1
    if (publishedRangeFilter !== 'all') count += 1
    if (cargoTypeFilter !== 'all') count += 1
    return count
  }, [
    statusFilter,
    pickupCityFilter,
    dropoffCityFilter,
    publishedRangeFilter,
    cargoTypeFilter,
  ])

  const hasActiveFilters = activeFilterCount > 0 || combinedSearch.trim() !== ''

  const filteredAndSortedLoads = useMemo(() => {
    const q = combinedSearch.trim().toLowerCase()

    const filtered = dataset.loads.filter((load) => {
      if (statusFilter !== 'all' && load.status !== statusFilter) return false
      if (pickupCityFilter !== 'all' && load.pickupCity !== pickupCityFilter) return false
      if (dropoffCityFilter !== 'all' && load.dropoffCity !== dropoffCityFilter) return false
      if (!matchesPublishedRange(load.publishedDateIso, publishedRangeFilter)) return false
      if (cargoTypeFilter !== 'all' && load.cargoType !== cargoTypeFilter) return false

      if (!q) return true
      return (
        load.loadNumber.toLowerCase().includes(q) ||
        load.cargoType.toLowerCase().includes(q) ||
        load.pickupCity.toLowerCase().includes(q) ||
        load.pickupPoint.toLowerCase().includes(q) ||
        load.dropoffCity.toLowerCase().includes(q) ||
        load.dropoffPoint.toLowerCase().includes(q)
      )
    })

    const indexed = filtered.map((item, idx) => ({ item, idx }))
    indexed.sort((a, b) => {
      const dateCmp = a.item.publishedDateIso.localeCompare(b.item.publishedDateIso)
      if (dateCmp !== 0) {
        return sortOrder === 'newest' ? -dateCmp : dateCmp
      }
      const numCmp = a.item.loadNumber.localeCompare(b.item.loadNumber)
      if (numCmp !== 0) {
        return sortOrder === 'newest' ? -numCmp : numCmp
      }
      return sortOrder === 'newest' ? a.idx - b.idx : b.idx - a.idx
    })

    return indexed.map((entry) => entry.item)
  }, [
    dataset.loads,
    combinedSearch,
    statusFilter,
    pickupCityFilter,
    dropoffCityFilter,
    publishedRangeFilter,
    cargoTypeFilter,
    sortOrder,
  ])

  const totalPages = Math.max(1, Math.ceil(filteredAndSortedLoads.length / pageSize))
  const safeCurrentPage = Math.min(currentPage, totalPages)

  const paginatedLoads = useMemo(() => {
    const start = (safeCurrentPage - 1) * pageSize
    return filteredAndSortedLoads.slice(start, start + pageSize)
  }, [filteredAndSortedLoads, safeCurrentPage, pageSize])

  const handleSearchChange = (value: string) => {
    setSearchQuery(value)
    if (value === '' && shellCtx?.searchQuery) {
      shellCtx.setSearchQuery('')
    }
    setCurrentPage(1)
  }

  const handleStatusChange = (value: LoadsStatusFilter) => {
    setStatusFilter(value)
    setCurrentPage(1)
  }

  const handlePickupCityChange = (value: string) => {
    setPickupCityFilter(value)
    setCurrentPage(1)
  }

  const handleDropoffCityChange = (value: string) => {
    setDropoffCityFilter(value)
    setCurrentPage(1)
  }

  const handlePublishedRangeChange = (value: PublishedDateRangeFilter) => {
    setPublishedRangeFilter(value)
    setCurrentPage(1)
  }

  const handleCargoTypeChange = (value: string) => {
    setCargoTypeFilter(value)
    setCurrentPage(1)
  }

  const handleSortOrderChange = (value: LoadsSortOrder) => {
    setSortOrder(value)
    setCurrentPage(1)
  }

  const handlePageSizeChange = (size: number) => {
    setPageSize(size)
    setCurrentPage(1)
  }

  const handleResetAll = () => {
    setSearchQuery('')
    shellCtx?.setSearchQuery('')
    setStatusFilter('all')
    setPickupCityFilter('all')
    setDropoffCityFilter('all')
    setPublishedRangeFilter('all')
    setCargoTypeFilter('all')
    setSortOrder('newest')
    setCurrentPage(1)
  }

  return (
    <div dir="rtl" className="p-4 sm:p-6 lg:p-8 max-w-[1440px] mx-auto">
      <div className="space-y-5 animate-hamoola-enter">
        {/* 1. Screen Header (Title + Short Subtitle + Displayed Count Only) */}
        <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div className="space-y-1">
            <h2 className="text-xl sm:text-2xl font-black text-[#0B1120] tracking-tight">الحمولات</h2>
            <p className="text-xs sm:text-sm text-[#475569]">
              استعرض الحمولات المنشورة وتابع تفاصيلها وحالاتها
            </p>
          </div>

          <div className="inline-flex items-center gap-2 self-start sm:self-auto px-3.5 py-2 rounded-xl bg-white border border-[#E2E8F0] shadow-2xs text-xs font-bold text-[#0B1120] tabular-nums">
            <span className="w-2 h-2 rounded-full bg-[#D92D20]" />
            {hasActiveFilters ? (
              <span>
                {filteredAndSortedLoads.length} من أصل {dataset.summaryCounts.total} حمولة
              </span>
            ) : (
              <span>{filteredAndSortedLoads.length} حمولة معروضة</span>
            )}
          </div>
        </header>

        {/* 2. Summary Indicators (Compact Clickable Status Filters) */}
        <LoadsSummaryStrip
          counts={dataset.summaryCounts}
          activeStatus={statusFilter}
          onSelectStatus={handleStatusChange}
        />

        {/* 3. Search & Filter Toolbar */}
        <LoadsToolbar
          searchQuery={combinedSearch}
          statusFilter={statusFilter}
          pickupCityFilter={pickupCityFilter}
          dropoffCityFilter={dropoffCityFilter}
          publishedRangeFilter={publishedRangeFilter}
          cargoTypeFilter={cargoTypeFilter}
          sortOrder={sortOrder}
          pickupCities={dataset.pickupCities}
          dropoffCities={dataset.dropoffCities}
          cargoTypes={dataset.cargoTypes}
          hasActiveFilters={hasActiveFilters}
          activeFilterCount={activeFilterCount}
          onSearchChange={handleSearchChange}
          onStatusChange={handleStatusChange}
          onPickupCityChange={handlePickupCityChange}
          onDropoffCityChange={handleDropoffCityChange}
          onPublishedRangeChange={handlePublishedRangeChange}
          onCargoTypeChange={handleCargoTypeChange}
          onSortOrderChange={handleSortOrderChange}
          onResetAll={handleResetAll}
        />

        {/* 4. Loads Table & Mobile Cards + Pagination */}
        <LoadsTable
          loads={paginatedLoads}
          totalFilteredCount={filteredAndSortedLoads.length}
          currentPage={safeCurrentPage}
          totalPages={totalPages}
          pageSize={pageSize}
          selectedLoadId={selectedLoad?.id}
          hasActiveFilters={hasActiveFilters}
          onPageChange={setCurrentPage}
          onPageSizeChange={handlePageSizeChange}
          onSelectLoad={setSelectedLoad}
          onResetFilters={handleResetAll}
        />
      </div>

      {/* 5. Right-Side Load Details Drawer + Image Lightbox (outside transform container so fixed covers full viewport) */}
      <LoadDetailsDrawer load={selectedLoad} onClose={() => setSelectedLoad(null)} />
    </div>
  )
}
