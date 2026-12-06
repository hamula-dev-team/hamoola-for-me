import React, { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import type { PublishedDriverRequestItem } from '../../orders/types/order.types'
import { getPrivateLoadsWorkspaceData } from '../data/privateLoadsData'
import { IncomingPrivateLoadsView } from '../components/IncomingPrivateLoadsView'
import { OutgoingPrivateLoadsView } from '../components/OutgoingPrivateLoadsView'
import { PrivateLoadDetailsDialog } from '../components/PrivateLoadDetailsDialog'
import { PrivateLoadsFilters } from '../components/PrivateLoadsFilters'
import { PrivateLoadsTabs } from '../components/PrivateLoadsTabs'
import { PrivateLoadsUnavailableState } from '../components/PrivateLoadsUnavailableState'
import type {
  IncomingPrivateLoadItem,
  PrivateLoadDetailsState,
  PrivateLoadNetworkFilter,
  PrivateLoadIncomingResponseAdapter,
  PrivateLoadIncomingResponseAction,
  PrivateLoadSelection,
  PrivateLoadStatus,
  PrivateLoadsTab,
} from '../types/privateLoads.types'
import type { PrivateLoadsWorkspaceData } from '../data/privateLoadsData'
import { LiveServiceUnavailableWrapper } from '../../../shared/components/LiveServiceUnavailableWrapper'

export interface PrivateLoadsPageProps {
  previewMode?: boolean
}

export interface PrivateLoadsWorkspaceProps {
  workspaceData: PrivateLoadsWorkspaceData
  detailsState?: PrivateLoadDetailsState
  /** View adapter only; omitted from the live page until an operational integration exists. */
  onIncomingResponse?: PrivateLoadIncomingResponseAdapter
}

export const PrivateLoadsPage: React.FC<PrivateLoadsPageProps> = ({ previewMode = false }) => {
  const isFrontendMock = import.meta.env.VITE_API_MODE !== 'live'
  if (!previewMode && !isFrontendMock) {
    return (
      <LiveServiceUnavailableWrapper
        title="الحمولات الخاصة"
        description="لا يوجد مصدر بيانات تشغيلي موصول بالحمولات الخاصة حتى الآن."
      />
    )
  }
  return <PrivateLoadsWorkspace workspaceData={getPrivateLoadsWorkspaceData()} />
}

/** Data-driven page body so isolated tests can provide records without changing the live source. */
export const PrivateLoadsWorkspace: React.FC<PrivateLoadsWorkspaceProps> = ({
  workspaceData,
  detailsState = 'ready',
  onIncomingResponse,
}) => {
  const [searchParams, setSearchParams] = useSearchParams()
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState<PrivateLoadStatus>('all')
  const [city, setCity] = useState('all')
  const [driverQuery, setDriverQuery] = useState('')
  const [networkFilter, setNetworkFilter] = useState<PrivateLoadNetworkFilter>('all')
  const [selection, setSelection] = useState<PrivateLoadSelection | null>(null)
  const [incomingItems, setIncomingItems] = useState(workspaceData.incoming)

  useEffect(() => {
    setIncomingItems(workspaceData.incoming)
  }, [workspaceData.incoming])

  const data = workspaceData
  const activeTab: PrivateLoadsTab = searchParams.get('tab') === 'outgoing' ? 'outgoing' : 'incoming'
  const isAvailable = data.source === 'available'

  const baseIncoming = (isAvailable ? incomingItems : []).filter((item) => item.path === 'SpecificOffice')
  const baseOutgoing = (isAvailable ? data.outgoing : []).filter((item) => item.targetPath === 'SpecificDriver')
  const currentCities = useMemo(() => {
    const values = new Set<string>()
    const currentItems = activeTab === 'incoming' ? baseIncoming : baseOutgoing
    currentItems.forEach((item) => {
      values.add(item.pickupCity)
      values.add(item.dropoffCity)
    })
    return Array.from(values).sort((a, b) => a.localeCompare(b, 'ar'))
  }, [activeTab, baseIncoming, baseOutgoing])

  const normalizedQuery = query.trim().toLocaleLowerCase('ar')
  const filteredIncoming = useMemo(() => baseIncoming.filter((item) => {
    if (status !== 'all' && item.status !== status) return false
    if (city !== 'all' && item.pickupCity !== city && item.dropoffCity !== city) return false
    if (!normalizedQuery) return true
    return [item.id, item.requesterName, item.cargoTitle, item.pickupCity, item.dropoffCity]
      .some((value) => value.toLocaleLowerCase('ar').includes(normalizedQuery))
  }), [baseIncoming, status, city, normalizedQuery])

  const filteredOutgoing = useMemo(() => baseOutgoing.filter((item) => {
    if (status !== 'all' && item.status !== status) return false
    if (city !== 'all' && item.pickupCity !== city && item.dropoffCity !== city) return false
    if (driverQuery.trim() && !item.targetDriver?.name.toLocaleLowerCase('ar').includes(driverQuery.trim().toLocaleLowerCase('ar'))) return false
    if (networkFilter === 'endorsed' && item.targetDriver?.isEndorsed !== true) return false
    if (networkFilter === 'external' && item.targetDriver?.isEndorsed !== false) return false
    if (!normalizedQuery) return true
    return [item.id, item.cargoTitle, item.targetDriver?.name || '', item.pickupCity, item.dropoffCity]
      .some((value) => value.toLocaleLowerCase('ar').includes(normalizedQuery))
  }), [baseOutgoing, status, city, driverQuery, networkFilter, normalizedQuery])

  const hasActiveFilters = normalizedQuery.length > 0 || status !== 'all' || city !== 'all' ||
    driverQuery.trim().length > 0 || networkFilter !== 'all'

  const resetFilters = () => {
    setQuery('')
    setStatus('all')
    setCity('all')
    setDriverQuery('')
    setNetworkFilter('all')
  }

  const handleTabChange = (tab: PrivateLoadsTab) => {
    const next = new URLSearchParams(searchParams)
    next.set('tab', tab)
    setSearchParams(next, { replace: true })
    setQuery('')
    setStatus('all')
    setCity('all')
    setDriverQuery('')
    setNetworkFilter('all')
    setSelection(null)
  }

  const handleOpenIncoming = (item: IncomingPrivateLoadItem) => setSelection({ kind: 'incoming', item })
  const handleOpenOutgoing = (item: PublishedDriverRequestItem) => setSelection({ kind: 'outgoing', item })
  const handleIncomingResponseApplied = (
    itemId: string,
    action: PrivateLoadIncomingResponseAction,
    outcome: 'applied' | 'expired',
  ) => {
    setIncomingItems((current) => current.map((item) => {
      if (item.id !== itemId || !item.details?.dispatch) return item

      const responseState = outcome === 'expired'
        ? 'Expired'
        : action === 'accept'
          ? 'AcceptedAwaitingOwnerConfirm'
          : 'DeclinedByOffice'
      const status = outcome === 'expired'
        ? 'Expired'
        : action === 'accept'
          ? 'AcceptedPendingConfirmation'
          : 'DeclinedByOffice'

      return {
        ...item,
        status,
        deadlineHoursRemaining: outcome === 'expired' ? 0 : item.deadlineHoursRemaining,
        details: {
          ...item.details,
          dispatch: { ...item.details.dispatch, responseState },
        },
      }
    }))
  }

  const currentSelection = selection?.kind === 'incoming'
    ? { kind: 'incoming' as const, item: incomingItems.find((item) => item.id === selection.item.id) || selection.item }
    : selection

  return (
    <main dir="rtl" data-testid="private-loads-page" className="mx-auto max-w-[1440px] p-4 sm:p-6 lg:p-8">
      <div className="animate-hamoola-enter space-y-4 sm:space-y-5">
        <header className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-1">
            <h1 className="text-xl font-black tracking-tight text-[#0B1120] sm:text-2xl">الحمولات الخاصة</h1>
            <p className="text-xs text-[#475569] sm:text-sm">الحمولات الموجهة إلى المكتب أو التي يوجهها المكتب إلى سائق محدد</p>
          </div>
        </header>

        <PrivateLoadsTabs
          activeTab={activeTab}
          onChange={handleTabChange}
        />

        <PrivateLoadsFilters
          activeTab={activeTab}
          query={query}
          status={status}
          city={city}
          cities={currentCities}
          disabled={!isAvailable}
          hasActiveFilters={hasActiveFilters}
          driverQuery={driverQuery}
          networkFilter={networkFilter}
          onQueryChange={setQuery}
          onStatusChange={setStatus}
          onCityChange={setCity}
          onDriverQueryChange={setDriverQuery}
          onNetworkFilterChange={setNetworkFilter}
          onReset={resetFilters}
        />

        <section
          id={`private-loads-panel-${activeTab}`}
          role="tabpanel"
          aria-labelledby={`private-loads-tab-${activeTab}`}
          tabIndex={0}
          className="min-w-0 space-y-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D92D20]"
        >
          {!isAvailable ? (
            <PrivateLoadsUnavailableState />
          ) : activeTab === 'incoming' ? (
            <IncomingPrivateLoadsView
              items={filteredIncoming}
              hasActiveFilters={hasActiveFilters}
              onOpenDetails={handleOpenIncoming}
              onResetFilters={resetFilters}
            />
          ) : (
            <OutgoingPrivateLoadsView
              items={filteredOutgoing}
              hasActiveFilters={hasActiveFilters}
              onOpenDetails={handleOpenOutgoing}
              onResetFilters={resetFilters}
            />
          )}
        </section>
      </div>

      <PrivateLoadDetailsDialog
        selection={currentSelection}
        detailsState={detailsState}
        onIncomingResponse={onIncomingResponse}
        onIncomingResponseApplied={handleIncomingResponseApplied}
        onClose={() => setSelection(null)}
      />
    </main>
  )
}

