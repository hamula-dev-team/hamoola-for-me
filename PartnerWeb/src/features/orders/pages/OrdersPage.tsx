import React, { useMemo, useState } from 'react'
import { useLocation, useSearchParams } from 'react-router-dom'
import { PlusCircle } from 'lucide-react'
import { useAuth } from '../../../core/auth/AuthContext'
import { resolveEffectiveEntityKind } from '../../../shared/utils/entityTheme'
import { useDashboardShell } from '../../dashboard/context/DashboardShellContext'
import type { EntityKind } from '../../dashboard/types/dashboard.types'
import { getOrdersWorkspaceDataset } from '../data/mockOrdersData'
import { LiveServiceUnavailableWrapper } from '../../../shared/components/LiveServiceUnavailableWrapper'
import type {
  AssignedOperationItem,
  FacilityInternalDriver,
  FacilityManagedVehicle,
  FinalAgreementRejectionReasonCode,
  IncomingRequestItem,
  OrdersWorkspaceTab,
  PublishedDriverBid,
  PublishedDriverRequestItem,
  RequestEditDelta,
} from '../types/order.types'
import { formatCurrencyAmount } from '../components/OrderBadges'
import { OrdersSummaryStrip } from '../components/OrdersSummaryStrip'
import { OrdersTabsBar } from '../components/OrdersTabsBar'
import { OrdersFilterBar } from '../components/OrdersFilterBar'
import { IncomingOrdersView } from '../components/IncomingOrdersView'
import { PublishedRequestsView } from '../components/PublishedRequestsView'
import { AssignedOperationsView } from '../components/AssignedOperationsView'
import { OrderDetailsDrawer, type DrawerSelection } from '../components/OrderDetailsDrawer'
import {
  CancelAssignmentModal,
  CreateRequestEntryModal,
  DispatchChoiceAndInternalModal,
  EditPublishedRequestModal,
  FinalAgreementConfirmModal,
  RejectConfirmationModal,
  SpecificResponseModal,
  SubmitOfficeBidModal,
  UnitChangeRequestModal,
} from '../components/OrderActionModals'

export interface OrdersPageProps {
  previewMode?: boolean
  defaultTab?: OrdersWorkspaceTab
}

export const OrdersPage: React.FC<OrdersPageProps> = ({
  previewMode = false,
  defaultTab = 'incoming',
}) => {
  const isFrontendMock = import.meta.env.VITE_API_MODE !== 'live'
  if (!previewMode && !isFrontendMock) {
    return (
      <LiveServiceUnavailableWrapper
        title="حمولاتي وطلبات النقل"
        description="لا يوجد مصدر بيانات تشغيلي موصول بطلبات وحمولات المنشأة حتى الآن."
      />
    )
  }
  return <OrdersPagePreview previewMode={previewMode} defaultTab={defaultTab} />
}

const OrdersPagePreview: React.FC<OrdersPageProps> = ({
  previewMode = false,
  defaultTab = 'incoming',
}) => {
  const { user, partnerType, isAuthenticated } = useAuth()
  const shellCtx = useDashboardShell()
  const location = useLocation()
  const [searchParams, setSearchParams] = useSearchParams()

  const resolvedEntityKind: EntityKind = resolveEffectiveEntityKind({
    previewMode,
    isAuthenticated,
    userAccountType: user?.accountType,
    userPartnerType: partnerType,
    previewEntityKind: shellCtx?.previewEntityKind,
  })

  const initialTabFromRoute = (): OrdersWorkspaceTab => {
    const qTab = searchParams.get('tab')
    if (qTab === 'incoming' || qTab === 'published' || qTab === 'assigned') return qTab
    if (location.pathname.endsWith('/outgoing') || location.pathname.endsWith('/mine')) {
      return 'published'
    }
    return defaultTab
  }

  const initialDataset = useMemo(
    () => getOrdersWorkspaceDataset(resolvedEntityKind),
    [resolvedEntityKind]
  )

  const [activeTab, setActiveTab] = useState<OrdersWorkspaceTab>(initialTabFromRoute)
  const [incomingList, setIncomingList] = useState<IncomingRequestItem[]>(initialDataset.incoming)
  const [publishedList, setPublishedList] = useState<PublishedDriverRequestItem[]>(
    initialDataset.published
  )
  const [assignedList, setAssignedList] = useState<AssignedOperationItem[]>(initialDataset.assigned)

  // Keep entity-kind preview switch synchronized
  React.useEffect(() => {
    setIncomingList(initialDataset.incoming)
    setPublishedList(initialDataset.published)
    setAssignedList(initialDataset.assigned)
    setDrawerSelection(null)
  }, [initialDataset])

  // Filters & sorting
  const [searchQuery, setSearchQuery] = useState('')
  const [pathFilter, setPathFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')
  const [cityFilter, setCityFilter] = useState('all')
  const [sortOrder, setSortOrder] = useState<'newest' | 'deadline' | 'price_desc'>('newest')

  // Drawer & Modals
  const [drawerSelection, setDrawerSelection] = useState<DrawerSelection>(null)
  const [specificModal, setSpecificModal] = useState<{
    item: IncomingRequestItem
    mode: 'accept' | 'decline'
  } | null>(null)
  const [submitBidItem, setSubmitBidItem] = useState<IncomingRequestItem | null>(null)
  const [dispatchChoiceItem, setDispatchChoiceItem] = useState<IncomingRequestItem | null>(null)
  const [editingPublishedItem, setEditingPublishedItem] =
    useState<PublishedDriverRequestItem | null>(null)
  const [finalConfirmModal, setFinalConfirmModal] = useState<{
    request: PublishedDriverRequestItem
    offer?: PublishedDriverBid
  } | null>(null)
  const [rejectModal, setRejectModal] = useState<{
    request: PublishedDriverRequestItem
    offer?: PublishedDriverBid
  } | null>(null)
  const [cancelAssignmentOp, setCancelAssignmentOp] = useState<AssignedOperationItem | null>(null)
  const [unitChangeOp, setUnitChangeOp] = useState<AssignedOperationItem | null>(null)
  const [isCreateEntryOpen, setIsCreateEntryOpen] = useState(false)

  const notify = (msg: string) => {
    shellCtx?.showShellToast(msg)
  }

  const handleTabChange = (tab: OrdersWorkspaceTab) => {
    setActiveTab(tab)
    setPathFilter('all')
    setStatusFilter('all')
    setCityFilter('all')
    setSortOrder('newest')
    const next = new URLSearchParams(searchParams)
    next.set('tab', tab)
    setSearchParams(next, { replace: true })
  }

  const handleOverviewCardClick = (
    target: 'incoming' | 'published' | 'assigned' | 'pending_confirm'
  ) => {
    if (target === 'pending_confirm') {
      setActiveTab('published')
      setPathFilter('all')
      setStatusFilter('PendingFinalConfirmation')
      setCityFilter('all')
      return
    }
    handleTabChange(target)
  }

  const handleResetFilters = () => {
    setSearchQuery('')
    shellCtx?.setSearchQuery('')
    setPathFilter('all')
    setStatusFilter('all')
    setCityFilter('all')
    setSortOrder('newest')
  }

  const combinedSearch = searchQuery.trim() !== '' ? searchQuery : shellCtx?.searchQuery ?? ''
  const hasActiveFilters =
    combinedSearch.trim() !== '' ||
    pathFilter !== 'all' ||
    statusFilter !== 'all' ||
    cityFilter !== 'all'

  // Summary Counts
  const counts = useMemo(() => {
    const incomingActionable = incomingList.filter(
      (i) =>
        (i.path === 'SpecificOffice' && i.status === 'AwaitingOfficeResponse') ||
        (i.path === 'AllOffices' && i.status === 'OpenForBids') ||
        (i.status === 'Agreed' && !i.dispatchCompletedTo)
    ).length

    const publishedActionable = publishedList.filter(
      (p) =>
        p.status === 'PendingFinalConfirmation' ||
        p.status === 'UnderAgreementReview' ||
        p.status === 'RequiresDriverReResponse' ||
        (p.targetPath === 'AllDrivers' && p.offers.some((o) => o.status === 'Submitted'))
    ).length

    const assignedPrePickup = assignedList.filter(
      (a) => a.executionStatus === 'AwaitingPickup'
    ).length

    const pendingFinalConfirmationTotal = publishedList.filter(
      (p) => p.status === 'PendingFinalConfirmation' || p.status === 'UnderAgreementReview'
    ).length

    return {
      incomingTotal: incomingList.length,
      incomingActionable,
      publishedTotal: publishedList.length,
      publishedActionable,
      assignedTotal: assignedList.length,
      assignedPrePickup,
      pendingFinalConfirmationTotal,
    }
  }, [incomingList, publishedList, assignedList])

  // Available cities for current tab
  const availableCities = useMemo(() => {
    const set = new Set<string>()
    if (activeTab === 'incoming') {
      incomingList.forEach((i) => {
        set.add(i.pickupCity)
        set.add(i.dropoffCity)
      })
    } else if (activeTab === 'published') {
      publishedList.forEach((p) => {
        set.add(p.pickupCity)
        set.add(p.dropoffCity)
      })
    } else {
      assignedList.forEach((a) => {
        set.add(a.pickupCity)
        set.add(a.dropoffCity)
      })
    }
    return Array.from(set)
  }, [activeTab, incomingList, publishedList, assignedList])

  // Filtered Lists
  const filteredIncoming = useMemo(() => {
    const q = combinedSearch.trim().toLowerCase()
    const list = incomingList.filter((item) => {
      if (pathFilter !== 'all' && item.path !== pathFilter) return false
      if (statusFilter !== 'all' && item.status !== statusFilter) return false
      if (cityFilter !== 'all' && item.pickupCity !== cityFilter && item.dropoffCity !== cityFilter) {
        return false
      }
      if (!q) return true
      return (
        item.id.toLowerCase().includes(q) ||
        item.cargoTitle.toLowerCase().includes(q) ||
        item.requesterName.toLowerCase().includes(q) ||
        item.pickupCity.toLowerCase().includes(q) ||
        item.dropoffCity.toLowerCase().includes(q)
      )
    })

    if (sortOrder === 'price_desc') {
      return [...list].sort((a, b) => b.priceAmount - a.priceAmount)
    }
    if (sortOrder === 'deadline') {
      return [...list].sort((a, b) => {
        const aVal = a.deadlineHoursRemaining > 0 ? a.deadlineHoursRemaining : 9999
        const bVal = b.deadlineHoursRemaining > 0 ? b.deadlineHoursRemaining : 9999
        return aVal - bVal
      })
    }
    return list
  }, [incomingList, combinedSearch, pathFilter, statusFilter, cityFilter, sortOrder])

  const filteredPublished = useMemo(() => {
    const q = combinedSearch.trim().toLowerCase()
    const list = publishedList.filter((item) => {
      if (pathFilter !== 'all' && item.targetPath !== pathFilter) return false
      if (statusFilter !== 'all' && item.status !== statusFilter) return false
      if (cityFilter !== 'all' && item.pickupCity !== cityFilter && item.dropoffCity !== cityFilter) {
        return false
      }
      if (!q) return true
      return (
        item.id.toLowerCase().includes(q) ||
        item.cargoTitle.toLowerCase().includes(q) ||
        item.pickupCity.toLowerCase().includes(q) ||
        item.dropoffCity.toLowerCase().includes(q) ||
        (item.targetDriver?.name.toLowerCase().includes(q) ?? false) ||
        item.offers.some((o) => o.driverName.toLowerCase().includes(q))
      )
    })

    if (sortOrder === 'price_desc') {
      return [...list].sort((a, b) => b.budgetAmount - a.budgetAmount)
    }
    if (sortOrder === 'deadline') {
      return [...list].sort((a, b) => {
        const aVal = a.deadlineHoursRemaining > 0 ? a.deadlineHoursRemaining : 9999
        const bVal = b.deadlineHoursRemaining > 0 ? b.deadlineHoursRemaining : 9999
        return aVal - bVal
      })
    }
    return list
  }, [publishedList, combinedSearch, pathFilter, statusFilter, cityFilter, sortOrder])

  const filteredAssigned = useMemo(() => {
    const q = combinedSearch.trim().toLowerCase()
    const list = assignedList.filter((item) => {
      if (pathFilter !== 'all' && item.driverKind !== pathFilter) return false
      if (statusFilter !== 'all' && item.executionStatus !== statusFilter) return false
      if (cityFilter !== 'all' && item.pickupCity !== cityFilter && item.dropoffCity !== cityFilter) {
        return false
      }
      if (!q) return true
      return (
        item.id.toLowerCase().includes(q) ||
        item.sourceRequestId.toLowerCase().includes(q) ||
        item.cargoTitle.toLowerCase().includes(q) ||
        item.driver.name.toLowerCase().includes(q) ||
        item.vehicle.plateNumber.toLowerCase().includes(q) ||
        item.pickupCity.toLowerCase().includes(q) ||
        item.dropoffCity.toLowerCase().includes(q)
      )
    })

    if (sortOrder === 'price_desc') {
      return [...list].sort((a, b) => b.agreedPrice - a.agreedPrice)
    }
    return list
  }, [assignedList, combinedSearch, pathFilter, statusFilter, cityFilter, sortOrder])

  // ─── Action Handlers (Immutable updates + keeping Drawer synchronized) ────

  const syncDrawerIfSame = (
    kind: 'incoming' | 'published' | 'assigned',
    updated: IncomingRequestItem | PublishedDriverRequestItem | AssignedOperationItem
  ) => {
    setDrawerSelection((prev) => {
      if (!prev || prev.kind !== kind || prev.item.id !== updated.id) return prev
      if (kind === 'incoming') return { kind: 'incoming', item: updated as IncomingRequestItem }
      if (kind === 'published') return { kind: 'published', item: updated as PublishedDriverRequestItem }
      return { kind: 'assigned', item: updated as AssignedOperationItem }
    })
  }

  const handleConfirmSpecificResponse = (
    item: IncomingRequestItem,
    mode: 'accept' | 'decline'
  ) => {
    const updated: IncomingRequestItem = {
      ...item,
      status: mode === 'accept' ? 'AcceptedPendingConfirmation' : 'DeclinedByOffice',
      deadlineLabel: mode === 'accept' ? 'بانتظار التأكيد النهائي للمرسل' : 'تم الاعتذار عن الطلب',
      deadlineHoursRemaining: 0,
    }
    setIncomingList((prev) => prev.map((x) => (x.id === item.id ? updated : x)))
    syncDrawerIfSame('incoming', updated)
    setSpecificModal(null)
    notify(
      mode === 'accept'
        ? `تم قبول ${item.id} وبانتظار التأكيد النهائي.`
        : `تم تسجيل الاعتذار عن ${item.id}.`
    )
  }

  const handleSubmitOfficeBid = (item: IncomingRequestItem, amount: number, note: string) => {
    const ourLabel =
      resolvedEntityKind === 'TransportCompany'
        ? 'شركتنا (عرض مقدم)'
        : 'مكتبنا (عرض مقدم)'

    const updated: IncomingRequestItem = {
      ...item,
      status: 'BidSubmitted',
      deadlineLabel: 'عرضنا مقدم للمفاضلة',
      competingBidsCount: item.competingBidsCount + 1,
      officeBid: {
        id: `MY-BID-${Date.now()}`,
        amount,
        currency: item.currency,
        submittedAt: 'الآن',
        note: note || undefined,
      },
      competingBidsPreview: [
        {
          id: `MY-BID-${Date.now()}`,
          bidderLabel: ourLabel,
          bidderKind: resolvedEntityKind,
          amount,
          currency: item.currency,
          submittedAt: 'الآن',
          isOurBid: true,
          statusLabel: 'عرض مفتوح',
        },
        ...(item.competingBidsPreview || []),
      ],
    }
    setIncomingList((prev) => prev.map((x) => (x.id === item.id ? updated : x)))
    syncDrawerIfSame('incoming', updated)
    setSubmitBidItem(null)
    notify(`تم تقديم العرض (${formatCurrencyAmount(amount, item.currency)}) على ${item.id}.`)
  }

  // Decision 032: Preliminary Selection keeps ALL OTHER bids open!
  const handlePreliminarySelectOffer = (
    request: PublishedDriverRequestItem,
    offer: PublishedDriverBid
  ) => {
    const updated: PublishedDriverRequestItem = {
      ...request,
      status: 'UnderAgreementReview',
      preliminaryOfferId: offer.id,
      deadlineLabel: 'عرض قيد مراجعة الاتفاق',
      offers: request.offers.map((o) =>
        o.id === offer.id ? { ...o, status: 'UnderAgreementReview' } : o
      ),
    }
    setPublishedList((prev) => prev.map((r) => (r.id === request.id ? updated : r)))
    syncDrawerIfSame('published', updated)
    notify(`تم الاختيار المبدئي لعرض ${offer.driverName} مع إبقاء بقية العروض مفتوحة.`)
  }

  const handleWithdrawPreliminary = (request: PublishedDriverRequestItem) => {
    const updated: PublishedDriverRequestItem = {
      ...request,
      status: 'OpenForOffers',
      preliminaryOfferId: undefined,
      deadlineLabel: 'مفتوح للمفاضلة',
      offers: request.offers.map((o) =>
        o.status === 'UnderAgreementReview' ? { ...o, status: 'Submitted' } : o
      ),
    }
    setPublishedList((prev) => prev.map((r) => (r.id === request.id ? updated : r)))
    syncDrawerIfSame('published', updated)
    notify(`تم التراجع عن الاختيار المبدئي للطلب ${request.id}.`)
  }

  // Decision 031: Final Agreement Confirmation creates Assigned Operation & closes other bids
  const handleFinalConfirmAgreement = (
    request: PublishedDriverRequestItem,
    offer?: PublishedDriverBid
  ) => {
    const newOpId = `OPR-${910 + assignedList.length}`
    const agreedPrice = offer ? offer.amount : request.budgetAmount
    const currency = offer ? offer.currency : request.currency

    const updatedReq: PublishedDriverRequestItem = {
      ...request,
      status: 'Agreed',
      linkedOperationId: newOpId,
      deadlineLabel: 'تم الاتفاق النهائي',
      deadlineHoursRemaining: 0,
      offers: request.offers.map((o) => {
        if (offer && o.id === offer.id) return { ...o, status: 'Confirmed' }
        if (o.status === 'Submitted' || o.status === 'UnderAgreementReview') {
          return { ...o, status: 'ClosedByOtherAssignment' }
        }
        return o
      }),
    }

    const newOperation: AssignedOperationItem = {
      id: newOpId,
      sourceRequestId: request.id,
      cargoTitle: request.cargoTitle,
      weightDisplay: request.weightDisplay,
      pickupCity: request.pickupCity,
      pickupAddress: request.pickupAddress,
      dropoffCity: request.dropoffCity,
      dropoffAddress: request.dropoffAddress,
      loadingDate: request.loadingDate,
      agreedPrice,
      currency,
      driverKind: 'IndependentDriver',
      sourcePathLabel:
        request.targetPath === 'SpecificDriver'
          ? 'توجيه خاص لسائق مستقل محدد'
          : 'عرض سائق مستقل (جميع السائقين)',
      driver: {
        id: offer?.driverId || request.targetDriver?.id || 'DRV-IND-NEW',
        name: offer?.driverName || request.targetDriver?.name || 'سائق مستقل',
        phone: offer?.driverPhone || request.targetDriver?.phone || '770000000',
        accountBadgeLabel: 'حساب مستقل في حمولة',
        isEndorsed: offer?.isEndorsed ?? request.targetDriver?.isEndorsed,
      },
      vehicle: {
        id: 'IND-VEH-NEW',
        kind: request.vehicleType.includes('قاطرة') ? 'TractorWithTrailer' : 'SingleTruck',
        label: offer?.vehicleType || request.targetDriver?.vehicleType || request.vehicleType,
        plateNumber: offer?.plateNumber || request.targetDriver?.plateNumber || 'ع د ن 10200',
        ownershipLabel: 'مركبة مسجلة للسائق المستقل',
      },
      executionStatus: 'AwaitingPickup',
      escrowStatus: {
        requiredAmount: agreedPrice,
        reservedAmount: agreedPrice,
        currency,
        isFullyReserved: true,
        payoutScheduleLabel: 'صرف 30% بعد الاستلام و70% بعد تأكيد التسليم',
      },
      trackingStatusLabel: 'بانتظار استلام البضاعة',
      timeline: [
        {
          id: `TL-${Date.now()}`,
          time: 'الآن',
          title: 'تأكيد الاتفاق النهائي وإتمام حجز 100% للسائق المستقل',
          actor: 'المنشأة والمالية',
        },
      ],
    }

    setPublishedList((prev) => prev.map((r) => (r.id === request.id ? updatedReq : r)))
    setAssignedList((prev) => [newOperation, ...prev])
    syncDrawerIfSame('published', updatedReq)
    setFinalConfirmModal(null)
    notify(`تم تأكيد الاتفاق النهائي للطلب ${request.id} وإدراجه في العمليات المسندة (${newOpId}).`)
  }

  // Decision 033: Reject Final Confirmation with mandatory approved reason (+ mandatory note if "other")
  const handleRejectFinalConfirmation = (
    request: PublishedDriverRequestItem,
    reasonCode: FinalAgreementRejectionReasonCode,
    reasonLabel: string,
    note: string | undefined,
    offer?: PublishedDriverBid
  ) => {
    const feedback = { reasonCode, reasonLabel, note, rejectedAt: 'الآن' }

    if (request.targetPath === 'AllDrivers' && offer) {
      const updatedOffers = request.offers.map((o) =>
        o.id === offer.id ? { ...o, status: 'Rejected' as const, rejectionFeedback: feedback } : o
      )
      const hasRemainingOpen = updatedOffers.some((o) => o.status === 'Submitted')
      const updatedReq: PublishedDriverRequestItem = {
        ...request,
        status: hasRemainingOpen ? 'OpenForOffers' : 'RejectedAtConfirmation',
        preliminaryOfferId: undefined,
        deadlineLabel: hasRemainingOpen ? 'مفتوح لاختيار عرض بديل' : 'مرفوض عند التأكيد النهائي',
        offers: updatedOffers,
      }
      setPublishedList((prev) => prev.map((r) => (r.id === request.id ? updatedReq : r)))
      syncDrawerIfSame('published', updatedReq)
    } else {
      const updatedReq: PublishedDriverRequestItem = {
        ...request,
        status: 'RejectedAtConfirmation',
        specificDriverResponse: undefined,
        rejectionFeedback: feedback,
        deadlineLabel: 'تم رفض التأكيد النهائي',
      }
      setPublishedList((prev) => prev.map((r) => (r.id === request.id ? updatedReq : r)))
      syncDrawerIfSame('published', updatedReq)
    }

    setRejectModal(null)
    notify(`تم رفض التأكيد النهائي وإشعار السائق بالسبب المحدد.`)
  }

  // Decision 034 Section 5: Editing Published Requests
  const handleSaveEditPublished = (
    request: PublishedDriverRequestItem,
    updates: {
      budgetAmount: number
      loadingDate: string
      handlingTerms: string
      notes: string
    }
  ) => {
    const deltas: RequestEditDelta[] = []
    if (updates.budgetAmount !== request.budgetAmount) {
      deltas.push({
        fieldLabel: request.pricingMode === 'FixedPreSet' ? 'السعر المحدد' : 'الميزانية الاسترشادية',
        beforeValue: formatCurrencyAmount(request.budgetAmount, request.currency),
        afterValue: formatCurrencyAmount(updates.budgetAmount, request.currency),
      })
    }
    if (updates.loadingDate !== request.loadingDate) {
      deltas.push({
        fieldLabel: 'تاريخ التحميل',
        beforeValue: request.loadingDate,
        afterValue: updates.loadingDate,
      })
    }
    if (updates.handlingTerms !== request.handlingTerms) {
      deltas.push({
        fieldLabel: 'الشروط المؤثرة',
        beforeValue: request.handlingTerms,
        afterValue: updates.handlingTerms,
      })
    }

    const materialChange = deltas.length > 0
    const nextVersion = request.version + 1
    let nextStatus = request.status
    let nextSpecificResp = request.specificDriverResponse
    let requiresReResp = request.requiresDriverReResponse
    let nextOffers = request.offers
    let impactSummary = 'تم تحديث بيانات الطلب دون تأثير على الصلاحية.'

    if (materialChange) {
      if (request.targetPath === 'SpecificDriver' && request.specificDriverResponse === 'Accepted') {
        nextStatus = 'RequiresDriverReResponse'
        nextSpecificResp = 'InvalidatedByEdit'
        requiresReResp = true
        impactSummary = 'تم إبطال القبول السابق وتُلزم إعادة استجابة السائق على الشروط الجديدة.'
      } else if (request.targetPath === 'SpecificDriver') {
        impactSummary = 'أُشعر السائق المحدد بالشروط المحدثة.'
      } else if (
        request.targetPath === 'AllDrivers' &&
        request.offers.some((o) => o.status === 'Submitted')
      ) {
        nextOffers = request.offers.map((o) =>
          o.status === 'Submitted' ? { ...o, status: 'ExpiredDueToRequestModification' } : o
        )
        nextStatus = 'OpenForOffers'
        impactSummary = 'انتهت العروض السابقة بسبب تعديل الشروط ويتطلب الأمر عروضاً جديدة.'
      }
    }

    const updated: PublishedDriverRequestItem = {
      ...request,
      version: nextVersion,
      budgetAmount: updates.budgetAmount,
      loadingDate: updates.loadingDate,
      handlingTerms: updates.handlingTerms,
      notes: updates.notes || undefined,
      status: nextStatus,
      specificDriverResponse: nextSpecificResp,
      requiresDriverReResponse: requiresReResp,
      deadlineLabel: requiresReResp ? 'بانتظار إعادة استجابة السائق' : request.deadlineLabel,
      offers: nextOffers,
      editHistory: [
        {
          id: `ED-${Date.now()}`,
          version: nextVersion,
          editedAt: 'الآن',
          changedFields:
            deltas.length > 0
              ? deltas
              : [{ fieldLabel: 'الملاحظات', beforeValue: request.notes || '—', afterValue: updates.notes || '—' }],
          impactSummary,
          invalidatedResponses:
            materialChange &&
            (request.specificDriverResponse === 'Accepted' ||
              request.offers.some((o) => o.status === 'Submitted')),
        },
        ...request.editHistory,
      ],
    }

    setPublishedList((prev) => prev.map((r) => (r.id === request.id ? updated : r)))
    syncDrawerIfSame('published', updated)
    setEditingPublishedItem(null)
    notify(`تم حفظ تعديل الطلب ${request.id} (النسخة v${nextVersion}).`)
  }

  // Dispatch Incoming Agreed Request -> Direct Internal Driver OR Independent Drivers
  const handleDirectAssignInternal = (
    incoming: IncomingRequestItem,
    driver: FacilityInternalDriver,
    vehicle: FacilityManagedVehicle
  ) => {
    const newOpId = `OPR-${910 + assignedList.length}`
    const newOp: AssignedOperationItem = {
      id: newOpId,
      sourceRequestId: incoming.id,
      cargoTitle: incoming.cargoTitle,
      weightDisplay: incoming.weightDisplay,
      pickupCity: incoming.pickupCity,
      pickupAddress: incoming.pickupAddress,
      dropoffCity: incoming.dropoffCity,
      dropoffAddress: incoming.dropoffAddress,
      loadingDate: incoming.loadingDate,
      agreedPrice: incoming.priceAmount,
      currency: incoming.currency,
      driverKind: 'InternalDriver',
      sourcePathLabel: 'إسناد مباشر لسائق تابع للمنشأة',
      driver: {
        id: driver.id,
        name: driver.name,
        phone: driver.phone,
        accountBadgeLabel: 'سجل داخلي في المنشأة',
      },
      vehicle: {
        id: vehicle.id,
        kind: vehicle.kind,
        label: vehicle.label,
        plateNumber: vehicle.plateNumber,
        trailerPlateNumber: vehicle.trailerPlateNumber,
        ownershipLabel: 'مركبة من أسطول المنشأة',
      },
      executionStatus: 'AwaitingPickup',
      trackingStatusLabel: 'بانتظار استلام البضاعة',
      timeline: [
        {
          id: `TL-${Date.now()}`,
          time: 'الآن',
          title: `إسناد مباشر للسائق التابع ${driver.name} والمركبة ${vehicle.plateNumber}`,
          actor: 'المنشأة',
        },
      ],
    }

    const updatedIncoming: IncomingRequestItem = {
      ...incoming,
      dispatchCompletedTo: 'internal_assigned',
      linkedReferenceId: newOpId,
    }

    setIncomingList((prev) => prev.map((i) => (i.id === incoming.id ? updatedIncoming : i)))
    setAssignedList((prev) => [newOp, ...prev])
    setDispatchChoiceItem(null)
    setDrawerSelection(null)
    setActiveTab('assigned')
    notify(`تم الإسناد المباشر للسائق التابع ${driver.name} (${newOpId}).`)
  }

  const handlePublishIncomingToDrivers = (
    incoming: IncomingRequestItem,
    targetPath: 'AllDrivers' | 'SpecificDriver'
  ) => {
    const newPubId = `DRV-REQ-${710 + publishedList.length}`
    const newPub: PublishedDriverRequestItem = {
      id: newPubId,
      targetPath,
      targetPathLabel: targetPath === 'AllDrivers' ? 'جميع السائقين المستقلين' : 'سائق مستقل محدد',
      sourceIncomingId: incoming.id,
      cargoTitle: incoming.cargoTitle,
      cargoCategory: incoming.cargoCategory,
      weightDisplay: incoming.weightDisplay,
      vehicleType: incoming.vehicleType,
      bodyType: incoming.bodyType,
      pickupCity: incoming.pickupCity,
      pickupAddress: incoming.pickupAddress,
      dropoffCity: incoming.dropoffCity,
      dropoffAddress: incoming.dropoffAddress,
      distanceKm: incoming.distanceKm,
      loadingDate: incoming.loadingDate,
      expectedDuration: incoming.expectedDuration,
      pricingMode: targetPath === 'SpecificDriver' ? 'FixedPreSet' : 'IndicativeBudget',
      budgetAmount: Math.round(incoming.priceAmount * 0.85),
      currency: incoming.currency,
      handlingTerms: incoming.termsSummary,
      targetDriver:
        targetPath === 'SpecificDriver'
          ? {
              id: 'DRV-IND-109',
              name: 'علي حمود السماوي',
              phone: '771204980',
              vehicleType: incoming.vehicleType,
              plateNumber: 'ع د ن 15430',
              isVerified: true,
              isEndorsed: true,
              completedTrips: 39,
            }
          : undefined,
      specificDriverResponse: targetPath === 'SpecificDriver' ? 'Pending' : undefined,
      requiresDriverReResponse: false,
      deadlineLabel: targetPath === 'SpecificDriver' ? 'متبقي 24 ساعة' : 'متبقي 3 أيام',
      deadlineHoursRemaining: targetPath === 'SpecificDriver' ? 24 : 72,
      publishedAtLabel: 'الآن',
      version: 1,
      status: targetPath === 'SpecificDriver' ? 'AwaitingDriverResponse' : 'OpenForOffers',
      editHistory: [],
      offers: [],
    }

    const updatedIncoming: IncomingRequestItem = {
      ...incoming,
      dispatchCompletedTo: 'independent_published',
      linkedReferenceId: newPubId,
    }

    setIncomingList((prev) => prev.map((i) => (i.id === incoming.id ? updatedIncoming : i)))
    setPublishedList((prev) => [newPub, ...prev])
    setDispatchChoiceItem(null)
    setDrawerSelection(null)
    setActiveTab('published')
    notify(`تم نشر الطلب ${newPubId} إلى السائقين المستقلين.`)
  }

  // Create entry sample preview
  const handleCreateSamplePreview = (targetPath: 'AllDrivers' | 'SpecificDriver') => {
    const newPubId = `DRV-REQ-${720 + publishedList.length}`
    const sample: PublishedDriverRequestItem = {
      id: newPubId,
      targetPath,
      targetPathLabel: targetPath === 'AllDrivers' ? 'جميع السائقين المستقلين' : 'سائق مستقل محدد',
      cargoTitle: 'شحنة مواد غذائية معبأة — 20 طن',
      cargoCategory: 'مواد غذائية',
      weightDisplay: '20 طن',
      vehicleType: 'شاحنة ثقيلة',
      bodyType: 'صندوق مغلق',
      pickupCity: 'عدن',
      pickupAddress: 'ميناء عدن للحاويات',
      dropoffCity: 'صنعاء',
      dropoffAddress: 'منطقة حزيز الصناعية',
      distanceKm: 365,
      loadingDate: '2026-12-01',
      expectedDuration: '12 ساعة',
      pricingMode: targetPath === 'SpecificDriver' ? 'FixedPreSet' : 'IndicativeBudget',
      budgetAmount: 215000,
      currency: 'YER',
      handlingTerms: 'تثبيت كامل وحماية من الرطوبة.',
      targetDriver:
        targetPath === 'SpecificDriver'
          ? {
              id: 'DRV-IND-101',
              name: 'صالح محسن الرداعي',
              phone: '777102938',
              vehicleType: 'شاحنة ثقيلة فولفو',
              plateNumber: 'ع د ن 33412',
              isVerified: true,
              isEndorsed: true,
              completedTrips: 48,
            }
          : undefined,
      specificDriverResponse: targetPath === 'SpecificDriver' ? 'Pending' : undefined,
      requiresDriverReResponse: false,
      deadlineLabel: targetPath === 'SpecificDriver' ? 'متبقي 24 ساعة' : 'متبقي 3 أيام',
      deadlineHoursRemaining: targetPath === 'SpecificDriver' ? 24 : 72,
      publishedAtLabel: 'الآن',
      version: 1,
      status: targetPath === 'SpecificDriver' ? 'AwaitingDriverResponse' : 'OpenForOffers',
      editHistory: [],
      offers: [],
    }
    setPublishedList((prev) => [sample, ...prev])
    setIsCreateEntryOpen(false)
    setActiveTab('published')
    notify(`تم إنشاء طلب معاينة جديد (${newPubId}).`)
  }

  // Tab 3 Operations Handlers
  const handleCompleteEscrowReserve = (op: AssignedOperationItem) => {
    if (!op.escrowStatus) return
    const updated: AssignedOperationItem = {
      ...op,
      escrowStatus: {
        ...op.escrowStatus,
        reservedAmount: op.escrowStatus.requiredAmount,
        isFullyReserved: true,
        payoutScheduleLabel: 'صرف 30% بعد الاستلام و70% بعد تأكيد التسليم',
      },
      trackingStatusLabel: 'بانتظار استلام البضاعة',
      timeline: [
        ...op.timeline,
        {
          id: `TL-${Date.now()}`,
          time: 'الآن',
          title: 'إكمال حجز 100% من مستحقات السائق المستقل',
          actor: 'المالية',
        },
      ],
    }
    setAssignedList((prev) => prev.map((a) => (a.id === op.id ? updated : a)))
    syncDrawerIfSame('assigned', updated)
    notify(`تم إكمال الحجز المالي 100% للعملية ${op.id}.`)
  }

  const handleConfirmCancelAssignment = (op: AssignedOperationItem, reason: string) => {
    const updated: AssignedOperationItem = {
      ...op,
      executionStatus: 'CancelledPrePickup',
      cancellationReason: reason,
      trackingStatusLabel: 'تم إلغاء الإسناد قبل الاستلام',
      timeline: [
        ...op.timeline,
        {
          id: `TL-${Date.now()}`,
          time: 'الآن',
          title: `إلغاء الإسناد قبل الاستلام: ${reason}`,
          actor: 'المنشأة',
        },
      ],
    }
    setAssignedList((prev) => prev.map((a) => (a.id === op.id ? updated : a)))
    syncDrawerIfSame('assigned', updated)
    setCancelAssignmentOp(null)
    notify(`تم إلغاء إسناد العملية ${op.id} وإتاحة اختيار بديل.`)
  }

  const handleSubmitUnitChange = (
    op: AssignedOperationItem,
    payload: { reason: string; requestedUnitLabel: string; requestedPlate: string }
  ) => {
    const isPostPickup = op.executionStatus !== 'AwaitingPickup'
    const updated: AssignedOperationItem = {
      ...op,
      unitChangeRequest: {
        id: `TRK-CHG-${Date.now().toString().slice(-3)}`,
        status: isPostPickup ? 'EmergencyAdminReview' : 'PendingPlatformValidation',
        reason: payload.reason,
        requestedUnitLabel: payload.requestedUnitLabel,
        requestedPlate: payload.requestedPlate,
        submittedAt: 'الآن',
      },
      timeline: [
        ...op.timeline,
        {
          id: `TL-${Date.now()}`,
          time: 'الآن',
          title: isPostPickup
            ? `تقديم طلب تغيير طارئ للإدارة (${payload.requestedPlate})`
            : `تقديم طلب تغيير وحدة للتحقق (${payload.requestedPlate})`,
          actor: 'المنشأة',
        },
      ],
    }
    setAssignedList((prev) => prev.map((a) => (a.id === op.id ? updated : a)))
    syncDrawerIfSame('assigned', updated)
    setUnitChangeOp(null)
    notify(`تم إرسال طلب تغيير الوحدة للعملية ${op.id}.`)
  }

  return (
    <div dir="rtl" className="p-4 sm:p-6 lg:p-8 max-w-[1440px] mx-auto">
      <div className="space-y-4 sm:space-y-5 animate-hamoola-enter">
        {/* 1. Screen Header */}
        <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div className="space-y-1">
            <h2 className="text-xl sm:text-2xl font-black text-[#0B1120] tracking-tight">
              طلبات النقل
            </h2>
            <p className="text-xs sm:text-sm text-[#475569]">
              إدارة الطلبات الواردة، طلباتنا المنشورة، وعمليات النقل المسندة
            </p>
          </div>

          <button
            type="button"
            onClick={() => setIsCreateEntryOpen(true)}
            className="min-h-[42px] px-4 rounded-xl bg-[#D92D20] hover:bg-[#B91C1C] text-white text-xs font-extrabold inline-flex items-center gap-2 self-start sm:self-auto shadow-xs cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D92D20]"
          >
            <PlusCircle className="w-4 h-4" />
            <span>إنشاء طلب نقل</span>
          </button>
        </header>

        {/* 2. Top Compact Summary KPIs */}
        <OrdersSummaryStrip
          incomingTotal={counts.incomingTotal}
          incomingActionable={counts.incomingActionable}
          publishedTotal={counts.publishedTotal}
          publishedActionable={counts.publishedActionable}
          assignedTotal={counts.assignedTotal}
          assignedPrePickup={counts.assignedPrePickup}
          pendingFinalConfirmationTotal={counts.pendingFinalConfirmationTotal}
          activeTab={activeTab}
          onSelectOverviewCard={handleOverviewCardClick}
        />

        {/* 3. Main 3 Tabs Bar */}
        <OrdersTabsBar activeTab={activeTab} onTabChange={handleTabChange} counts={counts} />

        {/* 4. Tab-Appropriate Search & Filter Bar */}
        <OrdersFilterBar
          activeTab={activeTab}
          searchQuery={combinedSearch}
          pathFilter={pathFilter}
          statusFilter={statusFilter}
          cityFilter={cityFilter}
          sortOrder={sortOrder}
          cities={availableCities}
          hasActiveFilters={hasActiveFilters}
          onSearchChange={(val) => {
            setSearchQuery(val)
            if (val === '' && shellCtx?.searchQuery) shellCtx.setSearchQuery('')
          }}
          onPathFilterChange={setPathFilter}
          onStatusFilterChange={setStatusFilter}
          onCityFilterChange={setCityFilter}
          onSortOrderChange={setSortOrder}
          onResetFilters={handleResetFilters}
        />

        {/* 5. Active Tab Content */}
        {activeTab === 'incoming' && (
          <IncomingOrdersView
            items={filteredIncoming}
            selectedId={drawerSelection?.kind === 'incoming' ? drawerSelection.item.id : null}
            hasActiveFilters={hasActiveFilters}
            onSelect={(item) => setDrawerSelection({ kind: 'incoming', item })}
            onAcceptSpecific={(item) => setSpecificModal({ item, mode: 'accept' })}
            onDeclineSpecific={(item) => setSpecificModal({ item, mode: 'decline' })}
            onOpenSubmitBid={setSubmitBidItem}
            onOpenDispatchChoice={setDispatchChoiceItem}
            onResetFilters={handleResetFilters}
          />
        )}

        {activeTab === 'published' && (
          <PublishedRequestsView
            items={filteredPublished}
            selectedId={drawerSelection?.kind === 'published' ? drawerSelection.item.id : null}
            hasActiveFilters={hasActiveFilters}
            onSelect={(item) => setDrawerSelection({ kind: 'published', item })}
            onOpenEdit={setEditingPublishedItem}
            onResetFilters={handleResetFilters}
          />
        )}

        {activeTab === 'assigned' && (
          <AssignedOperationsView
            items={filteredAssigned}
            selectedId={drawerSelection?.kind === 'assigned' ? drawerSelection.item.id : null}
            hasActiveFilters={hasActiveFilters}
            onSelect={(item) => setDrawerSelection({ kind: 'assigned', item })}
            onOpenCancelAssignment={setCancelAssignmentOp}
            onOpenUnitChange={setUnitChangeOp}
            onResetFilters={handleResetFilters}
          />
        )}
      </div>

      {/* 6. Right-Side Sliding Details Drawer (outside animated wrapper so fixed spans full viewport) */}
      <OrderDetailsDrawer
        selection={drawerSelection}
        onClose={() => setDrawerSelection(null)}
        onAcceptSpecific={(item) => setSpecificModal({ item, mode: 'accept' })}
        onDeclineSpecific={(item) => setSpecificModal({ item, mode: 'decline' })}
        onOpenSubmitBid={setSubmitBidItem}
        onOpenDispatchChoice={setDispatchChoiceItem}
        onOpenEditPublished={setEditingPublishedItem}
        onPreliminarySelectOffer={handlePreliminarySelectOffer}
        onWithdrawPreliminary={handleWithdrawPreliminary}
        onOpenFinalConfirm={(request, offer) => setFinalConfirmModal({ request, offer })}
        onOpenRejectConfirmation={(request, offer) => setRejectModal({ request, offer })}
        onCompleteEscrowReserve={handleCompleteEscrowReserve}
        onOpenCancelAssignment={setCancelAssignmentOp}
        onOpenUnitChange={setUnitChangeOp}
      />

      {/* 7. Contextual Confirmation & Action Modals */}
      {specificModal && (
        <SpecificResponseModal
          item={specificModal.item}
          mode={specificModal.mode}
          onClose={() => setSpecificModal(null)}
          onConfirm={handleConfirmSpecificResponse}
        />
      )}

      {submitBidItem && (
        <SubmitOfficeBidModal
          item={submitBidItem}
          onClose={() => setSubmitBidItem(null)}
          onSubmit={handleSubmitOfficeBid}
        />
      )}

      {finalConfirmModal && (
        <FinalAgreementConfirmModal
          request={finalConfirmModal.request}
          offer={finalConfirmModal.offer}
          onClose={() => setFinalConfirmModal(null)}
          onConfirm={handleFinalConfirmAgreement}
        />
      )}

      {rejectModal && (
        <RejectConfirmationModal
          request={rejectModal.request}
          offer={rejectModal.offer}
          onClose={() => setRejectModal(null)}
          onSubmitReject={handleRejectFinalConfirmation}
        />
      )}

      {editingPublishedItem && (
        <EditPublishedRequestModal
          item={editingPublishedItem}
          onClose={() => setEditingPublishedItem(null)}
          onSaveEdit={handleSaveEditPublished}
        />
      )}

      {dispatchChoiceItem && (
        <DispatchChoiceAndInternalModal
          incoming={dispatchChoiceItem}
          internalDrivers={initialDataset.internalDrivers}
          managedVehicles={initialDataset.managedVehicles}
          onClose={() => setDispatchChoiceItem(null)}
          onPublishToIndependentDrivers={handlePublishIncomingToDrivers}
          onDirectAssignInternal={handleDirectAssignInternal}
        />
      )}

      {cancelAssignmentOp && (
        <CancelAssignmentModal
          operation={cancelAssignmentOp}
          onClose={() => setCancelAssignmentOp(null)}
          onConfirmCancel={handleConfirmCancelAssignment}
        />
      )}

      {unitChangeOp && (
        <UnitChangeRequestModal
          operation={unitChangeOp}
          onClose={() => setUnitChangeOp(null)}
          onSubmitChange={handleSubmitUnitChange}
        />
      )}

      {isCreateEntryOpen && (
        <CreateRequestEntryModal
          onClose={() => setIsCreateEntryOpen(false)}
          onCreateSamplePreview={handleCreateSamplePreview}
        />
      )}
    </div>
  )
}
