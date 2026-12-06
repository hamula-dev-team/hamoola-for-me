import React, { useState, useMemo, useEffect, useCallback } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useI18n } from '../../../core/i18n'
import {
  useOfficePreviewState,
  type WalletTransaction,
  type TransactionType,
  type TransactionStatus,
} from '../../../shared/data/officeMockStore'
import { HamoolaButton } from '../../../shared/components/HamoolaButton'
import { LiveServiceUnavailableWrapper } from '../../../shared/components/LiveServiceUnavailableWrapper'
import {
  Search,
  X,
  RotateCcw,
  Receipt,
  Truck,
  FileText,
  CheckCircle2,
  Clock,
  XCircle,
  ChevronRight,
  ChevronLeft,
  Copy,
  Check,
  Wallet,
} from 'lucide-react'

const PAGE_SIZE = 5

function formatAmount(value: number): string {
  return value.toLocaleString('en-US')
}

export interface TransactionsPageProps {
  previewMode?: boolean
}

export const TransactionsPage: React.FC<TransactionsPageProps> = ({ previewMode = false }) => {
  const isFrontendMock = import.meta.env.VITE_API_MODE !== 'live'
  if (!previewMode && !isFrontendMock) {
    return (
      <LiveServiceUnavailableWrapper
        title="سجل العمليات المالية"
        description="لا يوجد مصدر بيانات مالي موصول بسجل العمليات حتى الآن."
      />
    )
  }
  return <TransactionsPagePreview />
}

const TransactionsPagePreview: React.FC = () => {
  const { t } = useI18n()
  const navigate = useNavigate()
  const { transactions } = useOfficePreviewState()

  const [searchQuery, setSearchQuery] = useState('')
  const [typeFilter, setTypeFilter] = useState<'all' | TransactionType>('all')
  const [statusFilter, setStatusFilter] = useState<'all' | TransactionStatus>('all')
  const [currentPage, setCurrentPage] = useState(1)
  const [selectedTx, setSelectedTx] = useState<WalletTransaction | null>(null)
  const [copiedRef, setCopiedRef] = useState(false)
  const [toastMessage, setToastMessage] = useState<string | null>(null)

  const showToast = useCallback((message: string) => {
    setToastMessage(message)
  }, [])

  useEffect(() => {
    if (!toastMessage) return
    const timer = window.setTimeout(() => setToastMessage(null), 4000)
    return () => window.clearTimeout(timer)
  }, [toastMessage])

  useEffect(() => {
    if (!selectedTx) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelectedTx(null)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [selectedTx])

  const hasActiveFilters =
    searchQuery.trim() !== '' || typeFilter !== 'all' || statusFilter !== 'all'

  const filteredTransactions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return transactions.filter((tx) => {
      if (typeFilter !== 'all' && tx.type !== typeFilter) return false
      if (statusFilter !== 'all' && tx.status !== statusFilter) return false
      if (q) {
        const matches =
          tx.id.toLowerCase().includes(q) ||
          (tx.relatedTrip && tx.relatedTrip.toLowerCase().includes(q)) ||
          (tx.relatedRequest && tx.relatedRequest.toLowerCase().includes(q)) ||
          tx.beneficiary.toLowerCase().includes(q) ||
          tx.payer.toLowerCase().includes(q) ||
          tx.referenceNo.toLowerCase().includes(q) ||
          tx.title.toLowerCase().includes(q)
        if (!matches) return false
      }
      return true
    })
  }, [transactions, searchQuery, typeFilter, statusFilter])

  const totalPages = Math.max(1, Math.ceil(filteredTransactions.length / PAGE_SIZE))
  const safePage = Math.min(currentPage, totalPages)
  const paginatedTransactions = filteredTransactions.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  )

  const handleResetFilters = () => {
    setSearchQuery('')
    setTypeFilter('all')
    setStatusFilter('all')
    setCurrentPage(1)
  }

  const handleCopyReference = async (refNo: string) => {
    try {
      await navigator.clipboard?.writeText(refNo)
    } catch {
      // Clipboard API unavailable
    }
    setCopiedRef(true)
    showToast(t('wallet.transactions.drawer.copiedReferenceToast', { reference: refNo }))
    window.setTimeout(() => setCopiedRef(false), 2000)
  }

  const typeLabels: Record<TransactionType, string> = {
    deposit: t('wallet.transactions.types.deposit'),
    driver_payment: t('wallet.transactions.types.driver_payment'),
    withdrawal: t('wallet.transactions.types.withdrawal'),
    refund: t('wallet.transactions.types.refund'),
  }

  const renderStatusBadge = (status: TransactionStatus) => {
    if (status === 'completed') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
          <CheckCircle2 className="w-3.5 h-3.5 text-[#10B981]" />
          <span>{t('wallet.transactions.statuses.completed')}</span>
        </span>
      )
    }
    if (status === 'rejected') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-[#FEF2F2] text-[#991B1B] border border-[#FECACA]">
          <XCircle className="w-3.5 h-3.5 text-[#EF4444]" />
          <span>{t('wallet.transactions.statuses.rejected')}</span>
        </span>
      )
    }
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A]">
        <Clock className="w-3.5 h-3.5 text-[#D97706]" />
        <span>{t('wallet.transactions.statuses.pending')}</span>
      </span>
    )
  }

  const renderLinkedChip = (tx: WalletTransaction) => {
    if (tx.relatedTrip) {
      return (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            navigate('/trips')
          }}
          title={t('wallet.transactions.viewTripTitle', { id: tx.relatedTrip })}
          className="min-h-[36px] inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#EFF6FF] text-[#1D4ED8] border border-[#BFDBFE] hover:bg-[#DBEAFE] text-xs font-bold font-mono tabular-nums transition-colors cursor-pointer"
          dir="ltr"
        >
          <Truck className="w-3.5 h-3.5 shrink-0" />
          <span>{tx.relatedTrip}</span>
        </button>
      )
    }
    if (tx.relatedRequest) {
      return (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            navigate('/orders')
          }}
          title={t('wallet.transactions.viewOrderTitle', { id: tx.relatedRequest })}
          className="min-h-[36px] inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#FFF0E6] text-[#C2410C] border border-[#FDBA74] hover:bg-[#FFE4D6] text-xs font-bold font-mono tabular-nums transition-colors cursor-pointer"
          dir="ltr"
        >
          <FileText className="w-3.5 h-3.5 shrink-0" />
          <span>{tx.relatedRequest}</span>
        </button>
      )
    }
    return <span className="text-xs text-[#94A3B8]">{t('common.dash')}</span>
  }

  return (
    <div dir="rtl" className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-6 left-6 z-50 bg-[#0F172A] text-white px-4 py-3 rounded-xl shadow-lg border border-[#334155] flex items-center gap-2.5 text-xs font-semibold"
        >
          <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Top Back Bar */}
      <div className="flex items-center justify-between gap-3">
        <span className="inline-flex items-center px-3 py-1 rounded-full bg-white border border-[#E2E8F0] text-xs font-bold text-[#475569] tabular-nums">
          {t('wallet.transactions.resultsCount', { count: filteredTransactions.length })}
        </span>

        <Link
          to="/wallet"
          className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl border border-[#E2E8F0] bg-white hover:bg-[#F8FAFC] text-xs sm:text-sm font-semibold text-[#0F172A] transition-colors"
        >
          <Wallet className="w-4 h-4 text-[#FF6B00]" />
          <span>{t('wallet.transactions.backToWallet')}</span>
        </Link>
      </div>

      {/* Filters Toolbar */}
      <section className="bg-white rounded-2xl border border-[#E2E8F0] p-4 shadow-xs">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          <div className="md:col-span-5">
            <label
              htmlFor="tx-search"
              className="block text-xs font-semibold text-[#334155] mb-1.5"
            >
              {t('wallet.transactions.searchLabel')}
            </label>
            <div className="relative flex items-center">
              <Search className="w-4 h-4 text-[#94A3B8] absolute right-3.5 pointer-events-none" />
              <input
                id="tx-search"
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value)
                  setCurrentPage(1)
                }}
                placeholder={t('wallet.transactions.searchPlaceholder')}
                className="w-full min-h-[44px] rounded-xl border border-[#CBD5E1] bg-white pr-10 pl-10 py-2 text-sm text-[#0F172A] placeholder-[#94A3B8] focus:border-[#FF6B00] focus:outline-none focus:ring-2 focus:ring-[#FF6B00]/20"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('')
                    setCurrentPage(1)
                  }}
                  aria-label={t('wallet.transactions.clearSearchAria')}
                  className="absolute left-2 min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center text-[#64748B] hover:text-[#0F172A] hover:bg-[#F1F5F9] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          <div className="md:col-span-3">
            <label
              htmlFor="tx-type-filter"
              className="block text-xs font-semibold text-[#334155] mb-1.5"
            >
              {t('wallet.transactions.typeLabel')}
            </label>
            <select
              id="tx-type-filter"
              value={typeFilter}
              onChange={(e) => {
                setTypeFilter(e.target.value as 'all' | TransactionType)
                setCurrentPage(1)
              }}
              className="w-full min-h-[44px] rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-sm text-[#0F172A] focus:border-[#FF6B00] focus:outline-none focus:ring-2 focus:ring-[#FF6B00]/20"
            >
              <option value="all">{t('wallet.transactions.types.all')}</option>
              <option value="deposit">{t('wallet.transactions.types.deposit')}</option>
              <option value="driver_payment">
                {t('wallet.transactions.types.driver_payment')}
              </option>
              <option value="withdrawal">{t('wallet.transactions.types.withdrawal')}</option>
              <option value="refund">{t('wallet.transactions.types.refund')}</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <label
              htmlFor="tx-status-filter"
              className="block text-xs font-semibold text-[#334155] mb-1.5"
            >
              {t('wallet.transactions.statusLabel')}
            </label>
            <select
              id="tx-status-filter"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as 'all' | TransactionStatus)
                setCurrentPage(1)
              }}
              className="w-full min-h-[44px] rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-sm text-[#0F172A] focus:border-[#FF6B00] focus:outline-none focus:ring-2 focus:ring-[#FF6B00]/20"
            >
              <option value="all">{t('wallet.transactions.statuses.all')}</option>
              <option value="completed">{t('wallet.transactions.statuses.completed')}</option>
              <option value="pending">{t('wallet.transactions.statuses.pending')}</option>
              <option value="rejected">{t('wallet.transactions.statuses.rejected')}</option>
            </select>
          </div>

          <div className="md:col-span-2 flex items-center justify-between md:justify-end gap-2">
            <HamoolaButton
              type="button"
              variant="outline"
              size="md"
              disabled={!hasActiveFilters}
              onClick={handleResetFilters}
              leftIcon={<RotateCcw className="w-4 h-4" />}
              className="w-full md:w-auto"
            >
              {t('wallet.transactions.resetFilters')}
            </HamoolaButton>
          </div>
        </div>

        <div className="mt-3 pt-3 border-t border-[#F1F5F9] flex items-center justify-between text-xs text-[#64748B]">
          <span className="tabular-nums font-semibold">
            {t('wallet.transactions.resultsCount', { count: filteredTransactions.length })}
          </span>
        </div>
      </section>

      {/* Transactions Content */}
      <section className="bg-white rounded-2xl border border-[#E2E8F0] shadow-xs overflow-hidden">
        {filteredTransactions.length === 0 ? (
          <div className="py-14 px-4 text-center">
            <div className="w-14 h-14 rounded-2xl bg-[#F8FAFC] text-[#94A3B8] flex items-center justify-center mx-auto mb-3">
              <Receipt className="w-7 h-7" />
            </div>
            <h2 className="text-base font-bold text-[#0F172A]">
              {t('wallet.transactions.emptyTitle')}
            </h2>
            <p className="text-xs text-[#64748B] max-w-md mx-auto mt-1 mb-5">
              {hasActiveFilters
                ? t('wallet.transactions.emptyWithFilters')
                : t('wallet.transactions.emptyDefault')}
            </p>
            {hasActiveFilters && (
              <HamoolaButton
                type="button"
                variant="outline"
                size="sm"
                onClick={handleResetFilters}
                leftIcon={<RotateCcw className="w-4 h-4" />}
              >
                {t('wallet.transactions.resetFilters')}
              </HamoolaButton>
            )}
          </div>
        ) : (
          <>
            {/* Desktop 6-Column Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-right border-collapse">
                <thead>
                  <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-xs font-bold text-[#475569]">
                    <th className="py-3.5 px-4">{t('wallet.transactions.columns.id')}</th>
                    <th className="py-3.5 px-4">{t('wallet.transactions.columns.operation')}</th>
                    <th className="py-3.5 px-4">{t('wallet.transactions.columns.linked')}</th>
                    <th className="py-3.5 px-4">{t('wallet.transactions.columns.amount')}</th>
                    <th className="py-3.5 px-4">{t('wallet.transactions.columns.status')}</th>
                    <th className="py-3.5 px-4">{t('wallet.transactions.columns.dateTime')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9] text-sm">
                  {paginatedTransactions.map((tx) => {
                    const isPositive = tx.amount > 0
                    return (
                      <tr
                        key={tx.id}
                        onClick={() => {
                          setSelectedTx(tx)
                          setCopiedRef(false)
                        }}
                        className="hover:bg-[#F8FAFC] transition-colors cursor-pointer"
                      >
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation()
                              setSelectedTx(tx)
                              setCopiedRef(false)
                            }}
                            aria-label={t('wallet.transactions.openDetailsAria', { id: tx.id })}
                            className="font-mono tabular-nums text-xs font-bold text-[#0F172A] hover:text-[#FF6B00] underline-offset-4 hover:underline cursor-pointer"
                            dir="ltr"
                          >
                            {tx.id}
                          </button>
                        </td>

                        <td className="py-3.5 px-4">
                          <div className="font-bold text-[#0F172A] text-xs sm:text-sm">
                            {tx.title}
                          </div>
                          <div className="text-xs text-[#64748B] mt-0.5">{tx.channel}</div>
                        </td>

                        <td className="py-3.5 px-4 whitespace-nowrap">
                          {renderLinkedChip(tx)}
                        </td>

                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <div className="inline-flex items-baseline gap-1.5">
                            <span
                              className={`font-mono tabular-nums font-black text-sm ${
                                isPositive ? 'text-[#059669]' : 'text-[#0F172A]'
                              }`}
                              dir="ltr"
                            >
                              {isPositive ? '+' : '-'}
                              {formatAmount(Math.abs(tx.amount))}
                            </span>
                            <span className="text-xs text-[#64748B]">{tx.currency}</span>
                          </div>
                        </td>

                        <td className="py-3.5 px-4 whitespace-nowrap">
                          {renderStatusBadge(tx.status)}
                        </td>

                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <div className="text-xs font-medium text-[#0F172A] tabular-nums">
                            {tx.date}
                          </div>
                          <div
                            className="text-[11px] font-mono tabular-nums text-[#64748B] mt-0.5"
                            dir="ltr"
                          >
                            {tx.time}
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Card View */}
            <div className="md:hidden divide-y divide-[#F1F5F9]">
              {paginatedTransactions.map((tx) => {
                const isPositive = tx.amount > 0
                return (
                  <div
                    key={tx.id}
                    className="p-4 space-y-3 hover:bg-[#F8FAFC] transition-colors"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedTx(tx)
                            setCopiedRef(false)
                          }}
                          className="font-mono tabular-nums text-xs font-bold text-[#FF6B00] hover:underline cursor-pointer"
                          dir="ltr"
                        >
                          {tx.id}
                        </button>
                        <div className="text-sm font-bold text-[#0F172A] mt-0.5">{tx.title}</div>
                        <div className="text-xs text-[#64748B]">{tx.channel}</div>
                      </div>

                      <div className="text-left shrink-0">
                        <div
                          className={`text-sm font-black font-mono tabular-nums ${
                            isPositive ? 'text-[#059669]' : 'text-[#0F172A]'
                          }`}
                          dir="ltr"
                        >
                          {isPositive ? '+' : '-'}
                          {formatAmount(Math.abs(tx.amount))}
                        </div>
                        <div className="text-[11px] text-[#64748B]">{tx.currency}</div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="flex items-center gap-2">
                        {renderStatusBadge(tx.status)}
                        {renderLinkedChip(tx)}
                      </div>

                      <div className="text-[11px] text-[#64748B] tabular-nums">
                        {tx.date} · <span className="font-mono" dir="ltr">{tx.time}</span>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>

            {/* Pagination Footer */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 sm:px-6 py-3.5 border-t border-[#E2E8F0] bg-[#F8FAFC]">
              <span className="text-xs text-[#64748B] tabular-nums">
                {t('wallet.transactions.paginationSummary', {
                  shown: paginatedTransactions.length,
                  total: filteredTransactions.length,
                  page: safePage,
                  totalPages,
                })}
              </span>

              {totalPages > 1 && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    className="min-h-[40px] px-3 py-1.5 rounded-lg border border-[#E2E8F0] bg-white text-xs font-semibold text-[#0F172A] hover:bg-[#F1F5F9] disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center gap-1 cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                    <span>{t('wallet.transactions.prevPage')}</span>
                  </button>

                  {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((pageNum) => (
                    <button
                      key={pageNum}
                      type="button"
                      onClick={() => setCurrentPage(pageNum)}
                      className={`min-w-[40px] min-h-[40px] rounded-lg border text-xs font-mono tabular-nums font-bold cursor-pointer ${
                        pageNum === safePage
                          ? 'bg-[#FF6B00] text-white border-[#FF6B00]'
                          : 'bg-white text-[#334155] border-[#E2E8F0] hover:bg-[#F1F5F9]'
                      }`}
                    >
                      {pageNum}
                    </button>
                  ))}

                  <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    className="min-h-[40px] px-3 py-1.5 rounded-lg border border-[#E2E8F0] bg-white text-xs font-semibold text-[#0F172A] hover:bg-[#F1F5F9] disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center gap-1 cursor-pointer"
                  >
                    <span>{t('wallet.transactions.nextPage')}</span>
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          </>
        )}
      </section>

      {/* Transaction Details Side Drawer */}
      {selectedTx && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-[#0F172A]/50 backdrop-blur-xs"
          onClick={() => setSelectedTx(null)}
        >
          <aside
            role="dialog"
            aria-modal="true"
            aria-labelledby="tx-drawer-title"
            className="w-full max-w-md bg-white h-full shadow-2xl border-r border-[#E2E8F0] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 px-6 py-4 border-b border-[#E2E8F0] bg-[#F8FAFC]">
              <div>
                <div className="text-xs text-[#64748B]">
                  {t('wallet.transactions.drawer.pretitle')}
                </div>
                <div className="flex items-center gap-2.5 mt-1">
                  <h2
                    id="tx-drawer-title"
                    className="text-base font-black font-mono tabular-nums text-[#0F172A]"
                    dir="ltr"
                  >
                    {selectedTx.id}
                  </h2>
                  {renderStatusBadge(selectedTx.status)}
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSelectedTx(null)}
                aria-label={t('wallet.transactions.drawer.closeAria')}
                className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-[#64748B] hover:text-[#0F172A] hover:bg-[#E2E8F0]/60 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-5">
              {/* Hero Amount */}
              <div className="rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] p-5 text-center">
                <div className="text-xs text-[#64748B]">
                  {t('wallet.transactions.drawer.amountLabel')}
                </div>
                <div className="mt-1.5 flex items-baseline justify-center gap-2">
                  <span
                    className={`text-2xl font-black font-mono tabular-nums ${
                      selectedTx.amount > 0 ? 'text-[#059669]' : 'text-[#0F172A]'
                    }`}
                    dir="ltr"
                  >
                    {selectedTx.amount > 0 ? '+' : '-'}
                    {formatAmount(Math.abs(selectedTx.amount))}
                  </span>
                  <span className="text-xs font-bold text-[#64748B]">
                    {selectedTx.currency}
                  </span>
                </div>
                <div className="text-sm font-bold text-[#0F172A] mt-1">{selectedTx.title}</div>
              </div>

              {/* Financial Breakdown */}
              <div className="rounded-xl border border-[#E2E8F0] p-4 space-y-3">
                <h3 className="text-xs font-bold text-[#64748B]">
                  {t('wallet.transactions.drawer.breakdownTitle')}
                </h3>
                <dl className="space-y-2.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-[#64748B]">{t('wallet.transactions.drawer.typeLabel')}</dt>
                    <dd className="font-semibold text-[#0F172A]">
                      {typeLabels[selectedTx.type]}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-[#64748B]">
                      {t('wallet.transactions.drawer.channelLabel')}
                    </dt>
                    <dd className="font-semibold text-[#0F172A]">{selectedTx.channel}</dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-[#64748B]">
                      {t('wallet.transactions.drawer.referenceLabel')}
                    </dt>
                    <dd className="flex items-center gap-1.5">
                      <span
                        className="font-mono tabular-nums font-bold text-[#0F172A]"
                        dir="ltr"
                      >
                        {selectedTx.referenceNo}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopyReference(selectedTx.referenceNo)}
                        aria-label={t('wallet.transactions.drawer.copyReferenceAria', {
                          reference: selectedTx.referenceNo,
                        })}
                        className="min-w-[32px] min-h-[32px] rounded-lg flex items-center justify-center text-[#64748B] hover:text-[#FF6B00] hover:bg-[#FFF0E6] transition-colors cursor-pointer"
                      >
                        {copiedRef ? (
                          <Check className="w-3.5 h-3.5 text-[#10B981]" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-[#64748B]">
                      {t('wallet.transactions.drawer.dateTimeLabel')}
                    </dt>
                    <dd className="font-semibold text-[#0F172A] tabular-nums">
                      {selectedTx.date} ·{' '}
                      <span className="font-mono" dir="ltr">
                        {selectedTx.time}
                      </span>
                    </dd>
                  </div>
                </dl>
              </div>

              {/* Payer & Beneficiary */}
              <div className="rounded-xl border border-[#E2E8F0] p-4 space-y-3">
                <h3 className="text-xs font-bold text-[#64748B]">
                  {t('wallet.transactions.drawer.partiesTitle')}
                </h3>
                <dl className="space-y-2.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-[#64748B]">
                      {t('wallet.transactions.drawer.payerLabel')}
                    </dt>
                    <dd className="font-semibold text-[#0F172A]">{selectedTx.payer}</dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-[#64748B]">
                      {t('wallet.transactions.drawer.beneficiaryLabel')}
                    </dt>
                    <dd className="font-semibold text-[#0F172A]">{selectedTx.beneficiary}</dd>
                  </div>
                </dl>
              </div>

              {/* Linked Trip / Order */}
              {(selectedTx.relatedTrip || selectedTx.relatedRequest) && (
                <div className="rounded-xl border border-[#E2E8F0] p-4 space-y-3">
                  <h3 className="text-xs font-bold text-[#64748B]">
                    {t('wallet.transactions.drawer.linkedTitle')}
                  </h3>
                  <div className="space-y-2 text-xs">
                    {selectedTx.relatedTrip && (
                      <div className="flex items-center justify-between">
                        <span className="text-[#64748B]">
                          {t('wallet.transactions.drawer.relatedTripLabel')}
                        </span>
                        <span className="font-mono tabular-nums font-bold text-[#1D4ED8]" dir="ltr">
                          {selectedTx.relatedTrip}
                        </span>
                      </div>
                    )}
                    {selectedTx.relatedRequest && (
                      <div className="flex items-center justify-between">
                        <span className="text-[#64748B]">
                          {t('wallet.transactions.drawer.relatedOrderLabel')}
                        </span>
                        <span className="font-mono tabular-nums font-bold text-[#C2410C]" dir="ltr">
                          {selectedTx.relatedRequest}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2 pt-1">
                    {selectedTx.relatedTrip && (
                      <HamoolaButton
                        type="button"
                        variant="primary"
                        size="sm"
                        onClick={() => {
                          setSelectedTx(null)
                          navigate('/trips')
                        }}
                        leftIcon={<Truck className="w-4 h-4" />}
                      >
                        {t('wallet.transactions.drawer.openTripsAction')}
                      </HamoolaButton>
                    )}
                    {selectedTx.relatedRequest && (
                      <HamoolaButton
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setSelectedTx(null)
                          navigate('/orders')
                        }}
                        leftIcon={<FileText className="w-4 h-4" />}
                      >
                        {t('wallet.transactions.drawer.openOrdersAction')}
                      </HamoolaButton>
                    )}
                  </div>
                </div>
              )}

              {/* Description */}
              {selectedTx.description && (
                <div className="rounded-xl border border-[#E2E8F0] p-4 space-y-2">
                  <h3 className="text-xs font-bold text-[#64748B]">
                    {t('wallet.transactions.drawer.descriptionTitle')}
                  </h3>
                  <p className="text-xs leading-relaxed text-[#334155]">
                    {selectedTx.description}
                  </p>
                </div>
              )}
            </div>
          </aside>
        </div>
      )}
    </div>
  )
}
