import React, { useState, useEffect, useCallback } from 'react'
import { Link } from 'react-router-dom'
import { useI18n } from '../../../core/i18n'
import {
  useOfficePreviewState,
  officePreviewStore,
  type TopupRequestStatus,
} from '../../../shared/data/officeMockStore'
import { HamoolaButton } from '../../../shared/components/HamoolaButton'
import { HamoolaInput } from '../../../shared/components/HamoolaInput'
import { LiveServiceUnavailableWrapper } from '../../../shared/components/LiveServiceUnavailableWrapper'
import {
  Wallet,
  Plus,
  ArrowUpCircle,
  ArrowDownCircle,
  Clock,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  ChevronLeft,
  Smartphone,
  Landmark,
  Copy,
  Check,
  X,
  Send,
  ShieldCheck,
  Receipt,
} from 'lucide-react'

type WalletTab = 'recent_tx' | 'topup_requests'

const TOPUP_PRESETS = [25000, 50000, 100000, 250000] as const

function formatAmount(value: number): string {
  return value.toLocaleString('en-US')
}

export interface WalletPageProps {
  previewMode?: boolean
}

export const WalletPage: React.FC<WalletPageProps> = ({ previewMode = false }) => {
  const isFrontendMock = import.meta.env.VITE_API_MODE !== 'live'
  if (!previewMode && !isFrontendMock) {
    return (
      <LiveServiceUnavailableWrapper
        title="المحفظة المالية"
        description="لا يوجد مصدر بيانات مالي موصول بالمحفظة حتى الآن."
      />
    )
  }
  return <WalletPagePreview />
}

const WalletPagePreview: React.FC = () => {
  const { t } = useI18n()
  const {
    walletBalance,
    heldDeposits,
    walletCurrency,
    walletProviders,
    topupRequests,
    transactions,
  } = useOfficePreviewState()

  const [activeTab, setActiveTab] = useState<WalletTab>('recent_tx')
  const [toastMessage, setToastMessage] = useState<string | null>(null)

  // Topup Modal State
  const [isTopupOpen, setIsTopupOpen] = useState(false)
  const [selectedProviderId, setSelectedProviderId] = useState<string>('')
  const [topupAmount, setTopupAmount] = useState<string>('50000')
  const [topupReference, setTopupReference] = useState<string>('')
  const [topupError, setTopupError] = useState<string | null>(null)
  const [copiedAccount, setCopiedAccount] = useState(false)

  // Withdraw Modal State
  const [isWithdrawOpen, setIsWithdrawOpen] = useState(false)
  const [withdrawAmount, setWithdrawAmount] = useState<string>('30000')
  const [withdrawAccount, setWithdrawAccount] = useState<string>('')
  const [withdrawError, setWithdrawError] = useState<string | null>(null)

  const showToast = useCallback((message: string) => {
    setToastMessage(message)
  }, [])

  useEffect(() => {
    if (!toastMessage) return
    const timer = window.setTimeout(() => {
      setToastMessage(null)
    }, 4000)
    return () => window.clearTimeout(timer)
  }, [toastMessage])

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isTopupOpen) setIsTopupOpen(false)
        if (isWithdrawOpen) setIsWithdrawOpen(false)
      }
    }
    if (isTopupOpen || isWithdrawOpen) {
      window.addEventListener('keydown', handleKeyDown)
      return () => window.removeEventListener('keydown', handleKeyDown)
    }
  }, [isTopupOpen, isWithdrawOpen])

  const pendingTopups = topupRequests.filter((r) => r.status === 'pending_review')
  const pendingCount = pendingTopups.length
  const recentTransactions = transactions.slice(0, 6)

  const activeProvider =
    walletProviders.find((p) => p.id === selectedProviderId) || walletProviders[0]

  const parsedTopupAmount = Number(topupAmount)
  const validTopupPreview =
    Number.isFinite(parsedTopupAmount) && parsedTopupAmount > 0 ? parsedTopupAmount : 0
  const expectedBalanceAfterTopup = walletBalance + validTopupPreview

  const openTopupModal = () => {
    setSelectedProviderId(walletProviders[0]?.id || '')
    setTopupAmount('50000')
    setTopupReference('')
    setTopupError(null)
    setCopiedAccount(false)
    setIsTopupOpen(true)
  }

  const openWithdrawModal = () => {
    setWithdrawAmount(walletBalance >= 30000 ? '30000' : String(Math.max(walletBalance, 0)))
    setWithdrawAccount('')
    setWithdrawError(null)
    setIsWithdrawOpen(true)
  }

  const handleCopyAccount = async (accountNumber: string) => {
    try {
      await navigator.clipboard?.writeText(accountNumber)
    } catch {
      // Clipboard API unavailable in restricted contexts
    }
    setCopiedAccount(true)
    showToast(t('wallet.topupModal.copiedToast', { account: accountNumber }))
    window.setTimeout(() => setCopiedAccount(false), 2000)
  }

  const handleSubmitTopup = (e: React.FormEvent) => {
    e.preventDefault()
    if (!activeProvider) {
      setTopupError(t('wallet.topupModal.errors.providerRequired'))
      return
    }
    const numericAmount = Number(topupAmount)
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setTopupError(t('wallet.topupModal.errors.invalidAmount'))
      return
    }
    const cleanRef = topupReference.trim()
    if (!cleanRef) {
      setTopupError(t('wallet.topupModal.errors.referenceRequired'))
      return
    }

    officePreviewStore.submitTopupRequest({
      providerId: activeProvider.id,
      amount: numericAmount,
      referenceNumber: cleanRef,
    })

    setIsTopupOpen(false)
    setActiveTab('topup_requests')
    showToast(
      t('wallet.topupModal.successToast', {
        amount: formatAmount(numericAmount),
        currency: walletCurrency,
      })
    )
  }

  const handleSubmitWithdraw = (e: React.FormEvent) => {
    e.preventDefault()
    const numericAmount = Number(withdrawAmount)
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setWithdrawError(t('wallet.withdrawModal.errors.invalidAmount'))
      return
    }
    if (numericAmount > walletBalance) {
      setWithdrawError(
        t('wallet.withdrawModal.errors.exceedsBalance', {
          balance: formatAmount(walletBalance),
          currency: walletCurrency,
        })
      )
      return
    }
    const cleanAccount = withdrawAccount.trim()
    if (!cleanAccount) {
      setWithdrawError(t('wallet.withdrawModal.errors.bankAccountRequired'))
      return
    }

    const ok = officePreviewStore.submitWithdrawalRequest({
      amount: numericAmount,
      bankAccount: cleanAccount,
    })

    if (!ok) {
      setWithdrawError(
        t('wallet.withdrawModal.errors.exceedsBalance', {
          balance: formatAmount(walletBalance),
          currency: walletCurrency,
        })
      )
      return
    }

    setIsWithdrawOpen(false)
    setActiveTab('recent_tx')
    showToast(
      t('wallet.withdrawModal.successToast', {
        amount: formatAmount(numericAmount),
        currency: walletCurrency,
      })
    )
  }

  const renderTopupStatusBadge = (status: TopupRequestStatus) => {
    if (status === 'approved') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
          <CheckCircle2 className="w-3.5 h-3.5 text-[#10B981]" />
          <span>{t('wallet.page.topupStatus.approved')}</span>
        </span>
      )
    }
    if (status === 'rejected') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-[#FEF2F2] text-[#991B1B] border border-[#FECACA]">
          <XCircle className="w-3.5 h-3.5 text-[#EF4444]" />
          <span>{t('wallet.page.topupStatus.rejected')}</span>
        </span>
      )
    }
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A]">
        <Clock className="w-3.5 h-3.5 text-[#D97706]" />
        <span>{t('wallet.page.topupStatus.pending_review')}</span>
      </span>
    )
  }

  return (
    <div dir="rtl" className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
      {/* Auto-dismissing Toast */}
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

      {/* Hero Balance Card */}
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-l from-[#0F172A] via-[#132946] to-[#1E3A5F] text-white p-6 sm:p-8 shadow-md border border-[#1E3A5F]">
        <div className="pointer-events-none absolute -left-16 -top-16 w-56 h-56 rounded-full bg-[#FF6B00]/15 blur-2xl" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-white/75">
              <Wallet className="w-4 h-4 text-[#FF6B00]" />
              <span>{t('wallet.page.availableBalanceLabel')}</span>
            </div>

            <div className="mt-2.5 flex items-baseline gap-2.5">
              <span
                className="text-3xl sm:text-4xl font-black font-mono tabular-nums tracking-tight text-white"
                dir="ltr"
              >
                {formatAmount(walletBalance)}
              </span>
              <span className="text-sm font-bold text-white/80">{walletCurrency}</span>
            </div>

            {heldDeposits > 0 && (
              <div className="mt-3.5 inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#F59E0B]/20 border border-[#F59E0B]/40 text-[#FDE68A] text-xs font-semibold">
                <Clock className="w-3.5 h-3.5 shrink-0" />
                <span className="tabular-nums">
                  {t('wallet.page.heldPendingBadge', {
                    amount: formatAmount(heldDeposits),
                    currency: walletCurrency,
                  })}
                </span>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <HamoolaButton
              type="button"
              variant="primary"
              size="md"
              onClick={openTopupModal}
              leftIcon={<Plus className="w-4 h-4" />}
            >
              {t('wallet.page.fundAction')}
            </HamoolaButton>

            <button
              type="button"
              onClick={openWithdrawModal}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl border border-white/30 bg-white/10 hover:bg-white/20 text-white text-sm font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <ArrowUpCircle className="w-4 h-4" />
              <span>{t('wallet.page.withdrawAction')}</span>
            </button>
          </div>
        </div>
      </section>

      {/* Pending Review Topup Notice Strip */}
      {pendingCount > 0 && (
        <button
          type="button"
          onClick={() => setActiveTab('topup_requests')}
          className="w-full text-right rounded-xl bg-[#FFFBEB] border border-[#FDE68A] hover:border-[#F59E0B] p-4 flex items-center justify-between gap-3 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B00]"
        >
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#FEF3C7] text-[#D97706] flex items-center justify-center shrink-0 mt-0.5">
              <Clock className="w-4 h-4" />
            </div>
            <div>
              <p className="text-xs sm:text-sm font-bold text-[#92400E]">
                {t('wallet.page.pendingNoticeTitle', { count: pendingCount })}
              </p>
              <p className="text-xs text-[#B45309] mt-0.5">
                {t('wallet.page.pendingNoticeDesc')}
              </p>
            </div>
          </div>

          <span className="inline-flex items-center gap-1 text-xs font-bold text-[#92400E] shrink-0">
            <span>{t('wallet.page.pendingNoticeCta')}</span>
            <ChevronLeft className="w-4 h-4" />
          </span>
        </button>
      )}

      {/* Main Tabbed Card */}
      <section className="bg-white rounded-2xl border border-[#E2E8F0] shadow-xs overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 sm:px-6 border-b border-[#E2E8F0]">
          <div role="tablist" className="flex items-center gap-2 overflow-x-auto">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'recent_tx'}
              onClick={() => setActiveTab('recent_tx')}
              className={`min-h-[48px] px-3 py-3 text-xs sm:text-sm font-bold border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'recent_tx'
                  ? 'border-[#FF6B00] text-[#FF6B00]'
                  : 'border-transparent text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              {t('wallet.page.tabs.recentTransactions')}
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'topup_requests'}
              onClick={() => setActiveTab('topup_requests')}
              className={`min-h-[48px] px-3 py-3 text-xs sm:text-sm font-bold border-b-2 transition-colors whitespace-nowrap inline-flex items-center gap-2 cursor-pointer ${
                activeTab === 'topup_requests'
                  ? 'border-[#FF6B00] text-[#FF6B00]'
                  : 'border-transparent text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              <span>{t('wallet.page.tabs.topupRequests')}</span>
              {pendingCount > 0 && (
                <span className="px-2 py-0.5 rounded-full text-[11px] font-mono tabular-nums bg-[#FEF3C7] text-[#92400E] border border-[#FDE68A]">
                  {pendingCount}
                </span>
              )}
            </button>
          </div>

          <div className="pb-3 sm:pb-0 flex items-center justify-end">
            {activeTab === 'recent_tx' ? (
              <Link
                to="/transactions"
                className="min-h-[44px] inline-flex items-center gap-1.5 px-3 text-xs font-bold text-[#FF6B00] hover:text-[#E85D04] transition-colors"
              >
                <span>{t('wallet.page.viewAllTransactions')}</span>
                <ChevronLeft className="w-4 h-4" />
              </Link>
            ) : (
              <button
                type="button"
                onClick={openTopupModal}
                className="min-h-[44px] inline-flex items-center gap-1.5 px-3 text-xs font-bold text-[#0F172A] hover:text-[#FF6B00] transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>{t('wallet.page.newTopupRequest')}</span>
              </button>
            )}
          </div>
        </div>

        {/* Tab 1: Recent Transactions */}
        {activeTab === 'recent_tx' && (
          <div className="divide-y divide-[#F1F5F9]">
            {recentTransactions.length === 0 ? (
              <div className="py-12 px-4 text-center">
                <div className="w-12 h-12 rounded-2xl bg-[#F8FAFC] text-[#94A3B8] flex items-center justify-center mx-auto mb-3">
                  <Receipt className="w-6 h-6" />
                </div>
                <h2 className="text-sm font-bold text-[#0F172A]">
                  {t('wallet.page.recentEmptyTitle')}
                </h2>
                <p className="text-xs text-[#64748B] mt-1 mb-4">
                  {t('wallet.page.recentEmptyDesc')}
                </p>
                <HamoolaButton
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={openTopupModal}
                  leftIcon={<Plus className="w-4 h-4" />}
                >
                  {t('wallet.page.fundAction')}
                </HamoolaButton>
              </div>
            ) : (
              recentTransactions.map((tx) => {
                const isInflow = tx.amount > 0
                return (
                  <Link
                    key={tx.id}
                    to="/transactions"
                    className="flex items-center justify-between gap-4 px-4 sm:px-6 py-4 hover:bg-[#F8FAFC] transition-colors"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                          isInflow
                            ? 'bg-[#ECFDF5] text-[#059669]'
                            : 'bg-[#F1F5F9] text-[#334155]'
                        }`}
                      >
                        {isInflow ? (
                          <ArrowDownCircle className="w-5 h-5" />
                        ) : (
                          <ArrowUpCircle className="w-5 h-5" />
                        )}
                      </div>

                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold text-[#0F172A] truncate">
                            {tx.title}
                          </span>
                          {tx.status === 'pending' && (
                            <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A]">
                              {t('wallet.page.txPendingBadge')}
                            </span>
                          )}
                          {tx.status === 'rejected' && (
                            <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#FEF2F2] text-[#991B1B] border border-[#FECACA]">
                              {t('wallet.page.txRejectedBadge')}
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-[#64748B] mt-0.5 flex flex-wrap items-center gap-2">
                          <span>{tx.channel}</span>
                          <span>•</span>
                          <span className="font-mono tabular-nums">{tx.date}</span>
                        </div>
                      </div>
                    </div>

                    <div className="text-left shrink-0">
                      <div
                        className={`text-sm font-black font-mono tabular-nums ${
                          isInflow ? 'text-[#059669]' : 'text-[#0F172A]'
                        }`}
                        dir="ltr"
                      >
                        {isInflow ? '+' : '-'}
                        {formatAmount(Math.abs(tx.amount))}
                      </div>
                      <div className="text-[11px] text-[#64748B]">{tx.currency}</div>
                    </div>
                  </Link>
                )
              })
            )}
          </div>
        )}

        {/* Tab 2: Topup Requests Log */}
        {activeTab === 'topup_requests' && (
          <div className="p-4 sm:p-6 space-y-3">
            {topupRequests.length === 0 ? (
              <div className="py-10 text-center">
                <div className="w-12 h-12 rounded-2xl bg-[#F8FAFC] text-[#94A3B8] flex items-center justify-center mx-auto mb-3">
                  <Clock className="w-6 h-6" />
                </div>
                <h2 className="text-sm font-bold text-[#0F172A]">
                  {t('wallet.page.topupEmptyTitle')}
                </h2>
                <p className="text-xs text-[#64748B] mt-1 mb-4">
                  {t('wallet.page.topupEmptyDesc')}
                </p>
                <HamoolaButton
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={openTopupModal}
                  leftIcon={<Plus className="w-4 h-4" />}
                >
                  {t('wallet.page.newTopupRequest')}
                </HamoolaButton>
              </div>
            ) : (
              topupRequests.map((req) => (
                <article
                  key={req.id}
                  className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]/60 p-4 space-y-3"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span
                          className="text-xs font-bold font-mono tabular-nums text-[#0F172A]"
                          dir="ltr"
                        >
                          {req.id}
                        </span>
                        {renderTopupStatusBadge(req.status)}
                      </div>

                      <div className="text-xs text-[#475569] flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-[#0F172A]">{req.providerName}</span>
                        <span className="font-mono tabular-nums text-[#64748B]" dir="ltr">
                          ({req.accountNumber})
                        </span>
                        <span>•</span>
                        <span>{t('wallet.page.referenceLabel')}</span>
                        <span className="font-mono tabular-nums font-semibold text-[#0F172A]" dir="ltr">
                          {req.referenceNumber}
                        </span>
                      </div>
                    </div>

                    <div className="sm:text-left">
                      <div className="text-base font-black text-[#0F172A] flex sm:justify-end items-baseline gap-1.5">
                        <span className="font-mono tabular-nums" dir="ltr">
                          +{formatAmount(req.amount)}
                        </span>
                        <span className="text-xs font-semibold text-[#64748B]">
                          {req.currency}
                        </span>
                      </div>
                      <div className="text-[11px] text-[#64748B] mt-0.5 tabular-nums">
                        {req.createdAt}
                        {req.reviewedAt ? ` · ${t('wallet.page.reviewedAtLabel')} ${req.reviewedAt}` : ''}
                      </div>
                    </div>
                  </div>

                  {req.status === 'rejected' && req.rejectionReason && (
                    <div className="rounded-lg bg-[#FEF2F2] border border-[#FECACA] p-3 flex items-start gap-2 text-xs text-[#991B1B]">
                      <AlertTriangle className="w-4 h-4 text-[#EF4444] shrink-0 mt-0.5" />
                      <div>
                        <span className="font-bold">{t('wallet.page.rejectionReasonLabel')} </span>
                        <span>{req.rejectionReason}</span>
                      </div>
                    </div>
                  )}
                </article>
              ))
            )}
          </div>
        )}
      </section>

      {/* Topup Modal */}
      {isTopupOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/60 backdrop-blur-xs p-4"
          onClick={() => setIsTopupOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="topup-modal-title"
            className="w-full max-w-2xl rounded-2xl bg-white shadow-2xl border border-[#E2E8F0] overflow-hidden max-h-[90vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-[#E2E8F0] bg-[#F8FAFC]">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#FFF0E6] text-[#FF6B00] flex items-center justify-center shrink-0">
                  <Wallet className="w-5 h-5" />
                </div>
                <div>
                  <h2 id="topup-modal-title" className="text-base font-black text-[#0F172A]">
                    {t('wallet.topupModal.title')}
                  </h2>
                  <p className="text-xs text-[#64748B] mt-0.5">
                    {t('wallet.topupModal.subtitle')}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="hidden sm:inline-flex items-center px-3 py-1 rounded-full bg-white border border-[#E2E8F0] text-xs font-semibold text-[#0F172A] tabular-nums">
                  {t('wallet.topupModal.availableBadge', {
                    balance: formatAmount(walletBalance),
                    currency: walletCurrency,
                  })}
                </span>
                <button
                  type="button"
                  onClick={() => setIsTopupOpen(false)}
                  aria-label={t('wallet.topupModal.closeAria')}
                  className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-[#64748B] hover:text-[#0F172A] hover:bg-[#E2E8F0]/60 transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleSubmitTopup} className="overflow-y-auto p-6 space-y-5">
              {/* Step 1: Approved Providers */}
              <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-4 space-y-3.5">
                <h3 className="text-xs font-bold text-[#0F172A]">
                  {t('wallet.topupModal.step1Title')}
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {walletProviders.map((provider) => {
                    const isSelected = activeProvider?.id === provider.id
                    return (
                      <button
                        key={provider.id}
                        type="button"
                        onClick={() => {
                          setSelectedProviderId(provider.id)
                          setCopiedAccount(false)
                        }}
                        className={`min-h-[56px] text-right rounded-xl border p-3 flex items-center justify-between gap-3 transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-[#FFF0E6] border-[#FF6B00] ring-1 ring-[#FF6B00]'
                            : 'bg-white border-[#E2E8F0] hover:border-[#CBD5E1]'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div
                            className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                              isSelected
                                ? 'bg-[#FF6B00] text-white'
                                : 'bg-[#F1F5F9] text-[#334155]'
                            }`}
                          >
                            {provider.type === 'electronic_wallet' ? (
                              <Smartphone className="w-4 h-4" />
                            ) : (
                              <Landmark className="w-4 h-4" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-[#0F172A] truncate">
                              {provider.name}
                            </div>
                            <div className="text-[11px] text-[#64748B]">
                              {provider.type === 'electronic_wallet'
                                ? t('wallet.topupModal.providerTypeWallet')
                                : t('wallet.topupModal.providerTypeBank')}
                            </div>
                          </div>
                        </div>

                        <span
                          className="text-xs font-mono tabular-nums font-bold text-[#334155] shrink-0"
                          dir="ltr"
                        >
                          {provider.accountNumber}
                        </span>
                      </button>
                    )
                  })}
                </div>

                {activeProvider && (
                  <div className="rounded-xl bg-[#0F172A] text-white p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <div className="text-[11px] text-white/70">
                        {t('wallet.topupModal.accountNumberLabel')}
                      </div>
                      <div
                        className="text-lg font-black font-mono tabular-nums tracking-wide mt-0.5"
                        dir="ltr"
                      >
                        {activeProvider.accountNumber}
                      </div>
                      <div className="text-xs text-white/75 mt-0.5">
                        {t('wallet.topupModal.beneficiaryName', {
                          provider: activeProvider.name,
                        })}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleCopyAccount(activeProvider.accountNumber)}
                      aria-label={t('wallet.topupModal.copyAccountAria', {
                        account: activeProvider.accountNumber,
                      })}
                      className={`min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-colors shrink-0 cursor-pointer ${
                        copiedAccount
                          ? 'bg-[#10B981] text-white'
                          : 'bg-[#FF6B00] hover:bg-[#E85D04] text-white'
                      }`}
                    >
                      {copiedAccount ? (
                        <Check className="w-4 h-4" />
                      ) : (
                        <Copy className="w-4 h-4" />
                      )}
                      <span>
                        {copiedAccount
                          ? t('wallet.topupModal.copiedFeedback')
                          : t('wallet.topupModal.copyAction')}
                      </span>
                    </button>
                  </div>
                )}
              </div>

              {/* Step 2: Amount & Reference */}
              <div className="space-y-4">
                <h3 className="text-xs font-bold text-[#0F172A]">
                  {t('wallet.topupModal.step2Title')}
                </h3>

                <div>
                  <HamoolaInput
                    id="topup-amount-input"
                    label={t('wallet.topupModal.amountLabel', { currency: walletCurrency })}
                    type="number"
                    min={1000}
                    step={1000}
                    required
                    dir="ltr"
                    className="font-mono tabular-nums font-bold text-base"
                    placeholder={t('wallet.topupModal.amountPlaceholder')}
                    value={topupAmount}
                    onChange={(e) => {
                      setTopupAmount(e.target.value)
                      if (topupError) setTopupError(null)
                    }}
                  />

                  {/* Preset Amount Chips */}
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {TOPUP_PRESETS.map((preset) => {
                      const active = Number(topupAmount) === preset
                      return (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => {
                            setTopupAmount(String(preset))
                            if (topupError) setTopupError(null)
                          }}
                          className={`min-h-[40px] px-3.5 py-1.5 rounded-xl border text-xs font-bold font-mono tabular-nums transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#FF6B00] text-white border-[#FF6B00]'
                              : 'bg-white text-[#334155] border-[#CBD5E1] hover:border-[#FF6B00] hover:text-[#FF6B00]'
                          }`}
                          dir="ltr"
                        >
                          {formatAmount(preset)}
                        </button>
                      )
                    })}
                  </div>
                </div>

                {/* Expected Balance Calculator */}
                <div className="rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] px-4 py-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#065F46]">
                    <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0" />
                    <span>{t('wallet.topupModal.expectedBalanceLabel')}</span>
                  </div>
                  <div className="flex items-baseline gap-1.5 text-[#065F46]">
                    <span className="text-sm font-black font-mono tabular-nums" dir="ltr">
                      {formatAmount(expectedBalanceAfterTopup)}
                    </span>
                    <span className="text-xs font-semibold">{walletCurrency}</span>
                  </div>
                </div>

                <HamoolaInput
                  id="topup-reference-input"
                  label={t('wallet.topupModal.referenceLabel')}
                  type="text"
                  required
                  dir="ltr"
                  className="font-mono tabular-nums"
                  placeholder={t('wallet.topupModal.referencePlaceholder')}
                  helperText={t('wallet.topupModal.referenceHint')}
                  value={topupReference}
                  onChange={(e) => {
                    setTopupReference(e.target.value)
                    if (topupError) setTopupError(null)
                  }}
                />

                {topupError && (
                  <div
                    role="alert"
                    className="rounded-xl bg-[#FEF2F2] border border-[#FECACA] p-3 flex items-center gap-2 text-xs font-semibold text-[#991B1B]"
                  >
                    <AlertTriangle className="w-4 h-4 text-[#EF4444] shrink-0" />
                    <span>{topupError}</span>
                  </div>
                )}

                <div className="rounded-xl bg-[#F0F9FF] border border-[#BAE6FD] p-3 flex items-start gap-2 text-xs text-[#075985]">
                  <ShieldCheck className="w-4 h-4 text-[#0284C7] shrink-0 mt-0.5" />
                  <span>{t('wallet.topupModal.reviewNotice')}</span>
                </div>
              </div>

              <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-end gap-3 pt-2 border-t border-[#E2E8F0]">
                <HamoolaButton
                  type="button"
                  variant="outline"
                  size="md"
                  onClick={() => setIsTopupOpen(false)}
                >
                  {t('wallet.topupModal.cancelAction')}
                </HamoolaButton>
                <HamoolaButton
                  type="submit"
                  variant="primary"
                  size="md"
                  leftIcon={<Send className="w-4 h-4" />}
                >
                  {t('wallet.topupModal.submitAction')}
                </HamoolaButton>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Withdraw Modal */}
      {isWithdrawOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/60 backdrop-blur-xs p-4"
          onClick={() => setIsWithdrawOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="withdraw-modal-title"
            className="w-full max-w-lg rounded-2xl bg-white shadow-2xl border border-[#E2E8F0] overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-[#E2E8F0] bg-[#F8FAFC]">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#F1F5F9] text-[#0F172A] flex items-center justify-center shrink-0">
                  <ArrowUpCircle className="w-5 h-5" />
                </div>
                <div>
                  <h2 id="withdraw-modal-title" className="text-base font-black text-[#0F172A]">
                    {t('wallet.withdrawModal.title')}
                  </h2>
                  <p className="text-xs text-[#64748B] mt-0.5">
                    {t('wallet.withdrawModal.subtitle')}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsWithdrawOpen(false)}
                aria-label={t('wallet.withdrawModal.closeAria')}
                className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-[#64748B] hover:text-[#0F172A] hover:bg-[#E2E8F0]/60 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitWithdraw} className="p-6 space-y-4">
              <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3.5 flex items-center justify-between">
                <span className="text-xs font-semibold text-[#64748B]">
                  {t('wallet.withdrawModal.availableLabel')}
                </span>
                <span className="text-sm font-black text-[#0F172A] flex items-baseline gap-1.5">
                  <span className="font-mono tabular-nums" dir="ltr">
                    {formatAmount(walletBalance)}
                  </span>
                  <span className="text-xs font-semibold text-[#64748B]">{walletCurrency}</span>
                </span>
              </div>

              <HamoolaInput
                id="withdraw-amount-input"
                label={t('wallet.withdrawModal.amountLabel', { currency: walletCurrency })}
                type="number"
                min={1}
                max={walletBalance}
                step={1000}
                required
                dir="ltr"
                className="font-mono tabular-nums font-bold text-base"
                placeholder={t('wallet.withdrawModal.amountPlaceholder')}
                value={withdrawAmount}
                onChange={(e) => {
                  setWithdrawAmount(e.target.value)
                  if (withdrawError) setWithdrawError(null)
                }}
              />

              <HamoolaInput
                id="withdraw-bank-input"
                label={t('wallet.withdrawModal.bankAccountLabel')}
                type="text"
                required
                placeholder={t('wallet.withdrawModal.bankAccountPlaceholder')}
                helperText={t('wallet.withdrawModal.bankAccountHint')}
                value={withdrawAccount}
                onChange={(e) => {
                  setWithdrawAccount(e.target.value)
                  if (withdrawError) setWithdrawError(null)
                }}
              />

              {withdrawError && (
                <div
                  role="alert"
                  className="rounded-xl bg-[#FEF2F2] border border-[#FECACA] p-3 flex items-center gap-2 text-xs font-semibold text-[#991B1B]"
                >
                  <AlertTriangle className="w-4 h-4 text-[#EF4444] shrink-0" />
                  <span>{withdrawError}</span>
                </div>
              )}

              <div className="rounded-xl bg-[#F0F9FF] border border-[#BAE6FD] p-3 text-xs text-[#075985]">
                {t('wallet.withdrawModal.processingHint')}
              </div>

              <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-end gap-3 pt-2 border-t border-[#E2E8F0]">
                <HamoolaButton
                  type="button"
                  variant="outline"
                  size="md"
                  onClick={() => setIsWithdrawOpen(false)}
                >
                  {t('wallet.withdrawModal.cancelAction')}
                </HamoolaButton>
                <HamoolaButton
                  type="submit"
                  variant="primary"
                  size="md"
                  leftIcon={<Check className="w-4 h-4" />}
                >
                  {t('wallet.withdrawModal.submitAction')}
                </HamoolaButton>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
