import { type FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { ShipperApiError } from '../../../shared/api/httpClient.ts';
import { useShipperSession } from '../../../shared/auth/shipperSessionContext.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { PaymentBrandIcon } from '../../../shared/components/icons/PaymentBrandIcon.tsx';
import { ShipperShell } from '../../../shared/components/layout/ShipperShell.tsx';
import { EmptyState } from '../../../shared/components/ui/EmptyState.tsx';
import { SearchableSelect } from '../../../shared/components/ui/SearchableSelect.tsx';
import { StatusBadge, type StatusBadgeTone } from '../../../shared/components/ui/StatusBadge.tsx';
import { ToastBanner } from '../../../shared/components/ui/ToastBanner.tsx';
import { useToastNotifications } from '../../../shared/hooks/useToastNotifications.ts';
import { shipperWalletApi } from '../api/walletApi.ts';
import { computeProviderFeePreview } from '../utils/providerFeePreview.ts';
import type {
  FundingOptionsDto,
  LedgerEntryDto,
  PayoutRequestDto,
  UserFinancialAccountDto,
  WalletRecordDto,
  WalletTopUpRequestDto,
} from '../types/wallet.types.ts';

type WalletTab = 'topups' | 'payouts' | 'ledger';

function resolveStatusTone(status: string): StatusBadgeTone {
  switch (status) {
    case 'Active':
    case 'ApprovedCredited':
    case 'Disbursed':
      return 'success';
    case 'PendingFinanceReview':
    case 'PendingPayment':
      return 'info';
    case 'ApprovedProcessing':
    case 'Frozen':
      return 'warning';
    case 'Rejected':
    case 'Failed':
    case 'Closed':
      return 'danger';
    default:
      return 'neutral';
  }
}

function formatMoney(amount: number, currency: string, lang: 'ar' | 'en'): string {
  const formatted = new Intl.NumberFormat(lang === 'ar' ? 'ar-YE' : 'en-US', {
    maximumFractionDigits: 2,
  }).format(amount);
  return `${formatted} ${currency}`;
}

export function ShipperWalletPage() {
  const { t, i18n } = useTranslation(['wallet', 'common']);
  const lang = i18n.language === 'en' ? 'en' : 'ar';
  const { actorUserId, ownerAccountId } = useShipperSession();

  const [wallets, setWallets] = useState<WalletRecordDto[]>([]);
  const [selectedCurrency, setSelectedCurrency] = useState<string>('');
  const [ledger, setLedger] = useState<LedgerEntryDto[]>([]);
  const [fundingOptions, setFundingOptions] = useState<FundingOptionsDto>({
    providers: [],
    platformAccounts: [],
  });
  const [myAccounts, setMyAccounts] = useState<UserFinancialAccountDto[]>([]);
  const [topups, setTopups] = useState<WalletTopUpRequestDto[]>([]);
  const [payouts, setPayouts] = useState<PayoutRequestDto[]>([]);
  const [activeTab, setActiveTab] = useState<WalletTab>('topups');
  const [loading, setLoading] = useState(true);
  const [ledgerLoading, setLedgerLoading] = useState(false);

  // Top-up form state
  const [showTopUpForm, setShowTopUpForm] = useState(false);
  const [selectedPlatformAccountId, setSelectedPlatformAccountId] = useState('');
  const [selectedSenderAccountId, setSelectedSenderAccountId] = useState('');
  const [amountInput, setAmountInput] = useState('');
  const [externalRef, setExternalRef] = useState('');
  const [senderHint, setSenderHint] = useState('');
  const [userNotes, setUserNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Withdrawal / Refund payout form state
  const [showPayoutForm, setShowPayoutForm] = useState(false);
  const [payoutAccountId, setPayoutAccountId] = useState('');
  const [payoutAmount, setPayoutAmount] = useState('');
  const [payoutError, setPayoutError] = useState<string | null>(null);
  const [submittingPayout, setSubmittingPayout] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const { toasts, pushToast, dismissToast, pauseToast, resumeToast } =
    useToastNotifications();

  const actor = useMemo(
    () => ({ actorUserId, ownerAccountId, language: lang }),
    [actorUserId, ownerAccountId, lang],
  );

  const providersById = useMemo(
    () => new Map(fundingOptions.providers.map((p) => [p.providerId, p])),
    [fundingOptions.providers],
  );

  const activeConfigsByProviderId = useMemo(
    () =>
      new Map(
        (fundingOptions.activeConfigs ?? []).map((c) => [c.financialProviderId, c]),
      ),
    [fundingOptions.activeConfigs],
  );

  const selectedTopUpPlatformAccount = useMemo(
    () =>
      fundingOptions.platformAccounts.find(
        (a) => a.platformAccountId === selectedPlatformAccountId,
      ),
    [fundingOptions.platformAccounts, selectedPlatformAccountId],
  );

  const topUpBoundsPreview = useMemo(() => {
    const cfg = selectedTopUpPlatformAccount
      ? activeConfigsByProviderId.get(selectedTopUpPlatformAccount.financialProviderId)
      : undefined;
    return computeProviderFeePreview(Number(amountInput), cfg);
  }, [activeConfigsByProviderId, amountInput, selectedTopUpPlatformAccount]);

  const selectedPayoutAccount = useMemo(
    () => myAccounts.find((a) => a.userFinancialAccountId === payoutAccountId),
    [myAccounts, payoutAccountId],
  );

  const payoutPreview = useMemo(() => {
    const cfg = selectedPayoutAccount
      ? activeConfigsByProviderId.get(selectedPayoutAccount.financialProviderId)
      : undefined;
    return computeProviderFeePreview(Number(payoutAmount), cfg);
  }, [activeConfigsByProviderId, payoutAmount, selectedPayoutAccount]);

  const formatBoundsHint = (
    minAmount: number | null,
    maxAmount: number | null,
    currency: string,
  ): string | null => {
    if (minAmount !== null && maxAmount !== null) {
      return t('wallet:feePreview.allowedRange', {
        min: new Intl.NumberFormat(lang === 'ar' ? 'ar-YE' : 'en-US').format(minAmount),
        max: new Intl.NumberFormat(lang === 'ar' ? 'ar-YE' : 'en-US').format(maxAmount),
        currency,
      });
    }
    if (minAmount !== null) {
      return t('wallet:feePreview.minOnly', {
        min: new Intl.NumberFormat(lang === 'ar' ? 'ar-YE' : 'en-US').format(minAmount),
        currency,
      });
    }
    if (maxAmount !== null) {
      return t('wallet:feePreview.maxOnly', {
        max: new Intl.NumberFormat(lang === 'ar' ? 'ar-YE' : 'en-US').format(maxAmount),
        currency,
      });
    }
    return null;
  };

  const topupEligibleAccounts = useMemo(
    () => myAccounts.filter((a) => a.isActive && a.supportsTopup),
    [myAccounts],
  );

  const verifiedPayoutAccounts = useMemo(
    () =>
      myAccounts.filter(
        (a) => a.isActive && a.supportsPayout && a.verificationStatus === 'Verified',
      ),
    [myAccounts],
  );

  const loadWorkspace = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);
    try {
      const [walletList, options, accountList, topupList, payoutList] = await Promise.all([
        shipperWalletApi.listMyWallets(actor, controller.signal),
        shipperWalletApi.getFundingOptions(actor, controller.signal),
        shipperWalletApi.listMyFinancialAccounts(actor, controller.signal),
        shipperWalletApi.listMyTopUps(actor, controller.signal),
        shipperWalletApi.listMyPayouts(actor, controller.signal),
      ]);
      if (controller.signal.aborted) return;
      setWallets(walletList);
      setFundingOptions(options);
      setMyAccounts(accountList);
      setTopups(topupList);
      setPayouts(payoutList);
      if (walletList.length > 0 && !selectedCurrency) {
        setSelectedCurrency(walletList[0].currencyCode);
      }
      if (options.platformAccounts.length > 0 && !selectedPlatformAccountId) {
        setSelectedPlatformAccountId(options.platformAccounts[0].platformAccountId);
      }
      const defaultPayout =
        accountList.find(
          (a) => a.isActive && a.supportsPayout && a.verificationStatus === 'Verified' && a.isDefaultForPayout,
        ) ??
        accountList.find(
          (a) => a.isActive && a.supportsPayout && a.verificationStatus === 'Verified',
        );
      if (defaultPayout && !payoutAccountId) {
        setPayoutAccountId(defaultPayout.userFinancialAccountId);
      }
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') return;
      pushToast(
        'error',
        err instanceof ShipperApiError ? err.message : t('wallet:errors.loadFailed'),
      );
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, [actor, payoutAccountId, pushToast, selectedCurrency, selectedPlatformAccountId, t]);

  useEffect(() => {
    const controller = new AbortController();
    abortRef.current = controller;
    void (async () => {
      try {
        const [walletList, options, accountList, topupList, payoutList] = await Promise.all([
          shipperWalletApi.listMyWallets(actor, controller.signal),
          shipperWalletApi.getFundingOptions(actor, controller.signal),
          shipperWalletApi.listMyFinancialAccounts(actor, controller.signal),
          shipperWalletApi.listMyTopUps(actor, controller.signal),
          shipperWalletApi.listMyPayouts(actor, controller.signal),
        ]);
        if (controller.signal.aborted) return;
        setWallets(walletList);
        setFundingOptions(options);
        setMyAccounts(accountList);
        setTopups(topupList);
        setPayouts(payoutList);
        if (walletList.length > 0) {
          setSelectedCurrency((prev) => prev || walletList[0].currencyCode);
        }
        if (options.platformAccounts.length > 0) {
          setSelectedPlatformAccountId(
            (prev) => prev || options.platformAccounts[0].platformAccountId,
          );
        }
        const defaultTopup = accountList.find(
          (a) => a.isActive && a.supportsTopup && a.isDefaultForTopup,
        );
        if (defaultTopup) {
          setSelectedSenderAccountId((prev) => prev || defaultTopup.userFinancialAccountId);
        }
        const defaultPayout =
          accountList.find(
            (a) => a.isActive && a.supportsPayout && a.verificationStatus === 'Verified' && a.isDefaultForPayout,
          ) ??
          accountList.find(
            (a) => a.isActive && a.supportsPayout && a.verificationStatus === 'Verified',
          );
        if (defaultPayout) {
          setPayoutAccountId((prev) => prev || defaultPayout.userFinancialAccountId);
        }
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') return;
        pushToast(
          'error',
          err instanceof ShipperApiError ? err.message : t('wallet:errors.loadFailed'),
        );
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    })();
    return () => controller.abort();
  }, [actor, pushToast, t]);

  useEffect(() => {
    if (!selectedCurrency || activeTab !== 'ledger') return;
    const controller = new AbortController();
    void (async () => {
      try {
        const entries = await shipperWalletApi.listMyWalletLedger(
          selectedCurrency,
          actor,
          controller.signal,
        );
        if (!controller.signal.aborted) setLedger(entries);
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') return;
        pushToast(
          'error',
          err instanceof ShipperApiError ? err.message : t('wallet:errors.ledgerFailed'),
        );
      } finally {
        if (!controller.signal.aborted) setLedgerLoading(false);
      }
    })();
    return () => controller.abort();
  }, [activeTab, actor, pushToast, selectedCurrency, t]);

  const handleSubmitTopUp = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const amount = Number(amountInput);
    if (!selectedPlatformAccountId) {
      setFormError(t('wallet:validation.selectAccount'));
      return;
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      setFormError(t('wallet:validation.amountPositive'));
      return;
    }
    if (!externalRef.trim()) {
      setFormError(t('wallet:validation.referenceRequired'));
      return;
    }

    const platformAcc = fundingOptions.platformAccounts.find(
      (a) => a.platformAccountId === selectedPlatformAccountId,
    );
    if (platformAcc && topUpBoundsPreview.belowMin && topUpBoundsPreview.minAmount !== null) {
      setFormError(
        t('wallet:validation.belowMinimum', {
          min: topUpBoundsPreview.minAmount,
          currency: platformAcc.currencyCode,
        }),
      );
      return;
    }
    if (platformAcc && topUpBoundsPreview.aboveMax && topUpBoundsPreview.maxAmount !== null) {
      setFormError(
        t('wallet:validation.aboveMaximum', {
          max: topUpBoundsPreview.maxAmount,
          currency: platformAcc.currencyCode,
        }),
      );
      return;
    }
    const provider = platformAcc
      ? providersById.get(platformAcc.financialProviderId)
      : undefined;
    const topupMethod =
      provider?.providerCategory === 'MobileEWallet'
        ? 'WalletTransfer'
        : provider?.providerCategory === 'RemittanceNetwork'
          ? 'RemittanceTransfer'
          : 'BankTransfer';

    setSubmitting(true);
    try {
      await shipperWalletApi.submitMyTopUp(
        {
          platformFinancialAccountId: selectedPlatformAccountId,
          userFinancialAccountId: selectedSenderAccountId || null,
          topupMethod,
          amount,
          externalReferenceNumber: externalRef.trim(),
          receiptAttachmentKey: `manual-ref/${externalRef.trim()}`,
          senderReferenceHint: senderHint.trim() || null,
          userNotes: userNotes.trim() || null,
          idempotencyKey: `shipper-topup-${crypto.randomUUID()}`,
        },
        actor,
      );
      pushToast('success', t('wallet:toasts.topupSubmitted'));
      setAmountInput('');
      setExternalRef('');
      setSenderHint('');
      setUserNotes('');
      setShowTopUpForm(false);
      setActiveTab('topups');
      await loadWorkspace();
    } catch (err) {
      setFormError(
        err instanceof ShipperApiError
          ? err.message
          : t('wallet:errors.submitFailed'),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitPayout = async (e: FormEvent) => {
    e.preventDefault();
    setPayoutError(null);
    const amount = Number(payoutAmount);
    if (!payoutAccountId) {
      setPayoutError(t('wallet:validation.selectBeneficiary'));
      return;
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      setPayoutError(t('wallet:validation.amountPositive'));
      return;
    }

    const account = myAccounts.find((a) => a.userFinancialAccountId === payoutAccountId);
    if (account && payoutPreview.belowMin && payoutPreview.minAmount !== null) {
      setPayoutError(
        t('wallet:validation.belowMinimum', {
          min: payoutPreview.minAmount,
          currency: account.currencyCode,
        }),
      );
      return;
    }
    if (account && payoutPreview.aboveMax && payoutPreview.maxAmount !== null) {
      setPayoutError(
        t('wallet:validation.aboveMaximum', {
          max: payoutPreview.maxAmount,
          currency: account.currencyCode,
        }),
      );
      return;
    }
    if (payoutPreview.feeExceedsAmount) {
      setPayoutError(t('wallet:validation.feeExceedsAmount'));
      return;
    }
    const payoutMethod =
      account?.providerCategory === 'MobileEWallet'
        ? 'WalletTransfer'
        : account?.providerCategory === 'RemittanceNetwork'
          ? 'RemittanceTransfer'
          : 'BankTransfer';

    setSubmittingPayout(true);
    try {
      await shipperWalletApi.submitMyPayout(
        {
          userFinancialAccountId: payoutAccountId,
          payoutMethod,
          requestedAmount: amount,
          idempotencyKey: `shipper-payout-${crypto.randomUUID()}`,
        },
        actor,
      );
      pushToast('success', t('wallet:toasts.payoutSubmitted'));
      setPayoutAmount('');
      setShowPayoutForm(false);
      setActiveTab('payouts');
      await loadWorkspace();
    } catch (err) {
      setPayoutError(
        err instanceof ShipperApiError
          ? err.message
          : t('wallet:errors.submitFailed'),
      );
    } finally {
      setSubmittingPayout(false);
    }
  };

  return (
    <ShipperShell breadcrumb={[t('wallet:title')]}>
      <ToastBanner
        toasts={toasts}
        dismissAriaLabel={t('wallet:actions.cancel')}
        onDismiss={dismissToast}
        onPause={pauseToast}
        onResume={resumeToast}
      />

      <div className="mx-auto max-w-6xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-[22px] font-bold text-ink">
              {t('wallet:title')}
            </h1>
            <p className="mt-1 text-[13.5px] text-ink-muted">
              {t('wallet:subtitle')}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/financial-accounts"
              className="inline-flex h-10 items-center gap-2 rounded-[10px] border border-line bg-surface px-3.5 text-[13px] font-semibold text-ink-secondary hover:bg-surface-subtle"
            >
              <AppIcon name="building" size="xs" />
              <span>{t('wallet:actions.manageAccounts')}</span>
            </Link>
            <button
              type="button"
              onClick={() => void loadWorkspace()}
              className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-[10px] border border-line bg-surface px-3.5 text-[13px] font-semibold text-ink-secondary hover:bg-surface-subtle"
            >
              <AppIcon name="refresh" size="xs" />
              <span>{t('wallet:actions.refresh')}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setPayoutError(null);
                setShowPayoutForm((prev) => !prev);
                setShowTopUpForm(false);
              }}
              className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-[10px] border border-primary/40 bg-surface px-3.5 text-[13px] font-bold text-primary-text hover:bg-primary-soft/30"
            >
              <AppIcon name="wallet" size="xs" />
              <span>{t('wallet:actions.requestWithdrawal')}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setFormError(null);
                setShowTopUpForm((prev) => !prev);
                setShowPayoutForm(false);
              }}
              className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-[10px] bg-primary px-4 text-[13px] font-bold text-on-accent hover:bg-primary-hover"
            >
              <AppIcon name="plus" size="xs" />
              <span>{t('wallet:actions.newTopUp')}</span>
            </button>
          </div>
        </header>

        {/* Wallets Summary Cards */}
        <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {loading ? (
            [1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-32 animate-pulse rounded-[16px] border border-line-subtle bg-surface"
              />
            ))
          ) : wallets.length === 0 ? (
            <div className="md:col-span-3">
              <EmptyState
                icon="wallet"
                title={t('wallet:empty.noWalletsTitle')}
                description={t('wallet:empty.noWalletsDesc')}
              />
            </div>
          ) : (
            wallets.map((wallet) => {
              const isSelected = wallet.currencyCode === selectedCurrency;
              return (
                <button
                  key={wallet.walletId}
                  type="button"
                  onClick={() => setSelectedCurrency(wallet.currencyCode)}
                  className={`cursor-pointer rounded-[16px] border p-5 text-start transition ${
                    isSelected
                      ? 'border-primary bg-primary-soft/30 ring-1 ring-primary'
                      : 'border-line-subtle bg-surface hover:border-primary/50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[13px] font-bold text-ink-secondary">
                      {wallet.currencyCode}
                    </span>
                    <StatusBadge
                      label={t(`wallet:statuses.${wallet.walletStatus}`, {
                        defaultValue: wallet.walletStatus,
                      })}
                      tone={resolveStatusTone(wallet.walletStatus)}
                    />
                  </div>
                  <div className="mt-3">
                    <p className="text-[11.5px] font-medium text-ink-muted">
                      {t('wallet:balances.available')}
                    </p>
                    <p
                      dir="ltr"
                      className="mt-0.5 text-[22px] font-extrabold text-ink tabular-nums"
                    >
                      {formatMoney(wallet.availableBalance, wallet.currencyCode, lang)}
                    </p>
                  </div>
                  <div className="mt-3 flex items-center justify-between border-t border-line-subtle pt-2.5 text-[12px]">
                    <span className="text-ink-muted">
                      {t('wallet:balances.heldEscrow')}
                    </span>
                    <span dir="ltr" className="font-bold text-warning-strong tabular-nums">
                      {formatMoney(wallet.heldBalance, wallet.currencyCode, lang)}
                    </span>
                  </div>
                </button>
              );
            })
          )}
        </section>

        {/* Top-Up Request Form */}
        {showTopUpForm && (
          <form
            onSubmit={handleSubmitTopUp}
            className="space-y-4 rounded-[16px] border border-primary/40 bg-surface p-5 shadow-xs"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-[16px] font-bold text-ink">
                {t('wallet:topupForm.title')}
              </h2>
              <button
                type="button"
                onClick={() => setShowTopUpForm(false)}
                className="cursor-pointer text-[13px] text-ink-muted hover:text-ink"
              >
                {t('wallet:actions.cancel')}
              </button>
            </div>

            {formError && (
              <div className="rounded-[10px] border border-danger-border bg-danger-soft px-3.5 py-2.5 text-[13px] font-semibold text-danger-strong">
                {formError}
              </div>
            )}

            <div>
              <label className="mb-2 block text-[12.5px] font-bold text-ink-secondary">
                {t('wallet:topupForm.chooseAccount')}
              </label>
              {fundingOptions.platformAccounts.length === 0 ? (
                <p className="rounded-[10px] border border-line-subtle bg-surface-subtle p-3 text-[13px] text-ink-muted">
                  {t('wallet:topupForm.noReceivingAccounts')}
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {fundingOptions.platformAccounts.map((acc) => {
                    const provider = providersById.get(acc.financialProviderId);
                    const selected = acc.platformAccountId === selectedPlatformAccountId;
                    return (
                      <button
                        key={acc.platformAccountId}
                        type="button"
                        onClick={() => setSelectedPlatformAccountId(acc.platformAccountId)}
                        className={`flex cursor-pointer items-center gap-3 rounded-[12px] border p-3 text-start transition ${
                          selected
                            ? 'border-primary bg-primary-soft/40 ring-1 ring-primary'
                            : 'border-line-subtle bg-surface-subtle hover:border-primary/40'
                        }`}
                      >
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-[10px] border border-line-subtle bg-logo-plate p-1">
                          <PaymentBrandIcon
                            providerCode={provider?.providerCode ?? ''}
                            logoUrl={provider?.logoUrl}
                            alt={lang === 'ar' ? acc.accountDisplayNameAr : acc.accountDisplayNameEn}
                            size={32}
                            fallback={<AppIcon name="wallet" size="sm" />}
                          />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[13px] font-bold text-ink">
                            {lang === 'ar' ? acc.accountDisplayNameAr : acc.accountDisplayNameEn}
                          </p>
                          <p className="truncate text-[11.5px] text-ink-muted">
                            {acc.accountHolderName} •{' '}
                            <span dir="ltr" className="font-mono font-semibold text-ink">
                              {acc.accountNumberOrIdentifier}
                            </span>{' '}
                            ({acc.currencyCode})
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {topupEligibleAccounts.length > 0 && (
              <div>
                <label className="mb-1.5 block text-[12.5px] font-bold text-ink-secondary">
                  {t('wallet:topupForm.chooseSenderAccount')}
                </label>
                <SearchableSelect
                  value={selectedSenderAccountId}
                  onValueChange={setSelectedSenderAccountId}
                  className="h-10 w-full rounded-[10px] border border-line bg-surface-subtle px-3 text-[13px] font-semibold text-ink"
                >
                  <option value="">{t('wallet:topupForm.noSenderSelected')}</option>
                  {topupEligibleAccounts.map((acc) => (
                    <option key={acc.userFinancialAccountId} value={acc.userFinancialAccountId}>
                      {(acc.accountAliasName || (lang === 'ar' ? acc.providerNameAr : acc.providerNameEn))} — •••• {acc.accountNumberOrIdentifier.slice(-4)} ({acc.currencyCode})
                    </option>
                  ))}
                </SearchableSelect>
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-[12.5px] font-bold text-ink-secondary">
                  {t('wallet:topupForm.amount')}
                </label>
                <input
                  type="number"
                  min="1"
                  step="any"
                  dir="ltr"
                  value={amountInput}
                  onChange={(e) => setAmountInput(e.target.value)}
                  required
                  className="h-10 w-full rounded-[10px] border border-line bg-surface-subtle px-3 text-[13.5px] text-ink tabular-nums"
                />
                {selectedTopUpPlatformAccount &&
                  formatBoundsHint(
                    topUpBoundsPreview.minAmount,
                    topUpBoundsPreview.maxAmount,
                    selectedTopUpPlatformAccount.currencyCode,
                  ) && (
                    <p className="mt-1 text-[11.5px] font-medium text-ink-muted tabular-nums">
                      {formatBoundsHint(
                        topUpBoundsPreview.minAmount,
                        topUpBoundsPreview.maxAmount,
                        selectedTopUpPlatformAccount.currencyCode,
                      )}
                    </p>
                  )}
              </div>
              <div>
                <label className="mb-1.5 block text-[12.5px] font-bold text-ink-secondary">
                  {t('wallet:topupForm.externalRef')}
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={externalRef}
                  onChange={(e) => setExternalRef(e.target.value)}
                  required
                  className="h-10 w-full rounded-[10px] border border-line bg-surface-subtle px-3 font-mono text-[13px] text-ink"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-[12.5px] font-bold text-ink-secondary">
                  {t('wallet:topupForm.senderHint')}
                </label>
                <input
                  type="text"
                  value={senderHint}
                  onChange={(e) => setSenderHint(e.target.value)}
                  className="h-10 w-full rounded-[10px] border border-line bg-surface-subtle px-3 text-[13px] text-ink"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-[12.5px] font-bold text-ink-secondary">
                  {t('wallet:topupForm.notes')}
                </label>
                <input
                  type="text"
                  value={userNotes}
                  onChange={(e) => setUserNotes(e.target.value)}
                  className="h-10 w-full rounded-[10px] border border-line bg-surface-subtle px-3 text-[13px] text-ink"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowTopUpForm(false)}
                className="h-10 cursor-pointer rounded-[10px] border border-line bg-surface px-4 text-[13px] font-semibold text-ink-secondary"
              >
                {t('wallet:actions.cancel')}
              </button>
              <button
                type="submit"
                disabled={submitting || fundingOptions.platformAccounts.length === 0}
                className="h-10 cursor-pointer rounded-[10px] bg-primary px-5 text-[13px] font-bold text-on-accent hover:bg-primary-hover disabled:opacity-50"
              >
                {submitting
                  ? t('wallet:actions.submitting')
                  : t('wallet:actions.submitTopUp')}
              </button>
            </div>
          </form>
        )}

        {/* Withdrawal / Refund Form */}
        {showPayoutForm && (
          <form
            onSubmit={handleSubmitPayout}
            className="space-y-4 rounded-[16px] border border-primary/40 bg-surface p-5 shadow-xs"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-[16px] font-bold text-ink">
                {t('wallet:payoutForm.title')}
              </h2>
              <button
                type="button"
                onClick={() => setShowPayoutForm(false)}
                className="cursor-pointer text-[13px] text-ink-muted hover:text-ink"
              >
                {t('wallet:actions.cancel')}
              </button>
            </div>

            <p className="rounded-[10px] border border-primary-border bg-primary-soft/40 px-3.5 py-2.5 text-[12.5px] font-semibold text-primary-text">
              {t('wallet:payoutForm.escrowNotice')}
            </p>

            {payoutError && (
              <div className="rounded-[10px] border border-danger-border bg-danger-soft px-3.5 py-2.5 text-[13px] font-semibold text-danger-strong">
                {payoutError}
              </div>
            )}

            {verifiedPayoutAccounts.length === 0 ? (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-line-subtle bg-surface-subtle p-3.5">
                <p className="text-[13px] text-ink-muted">
                  {t('wallet:payoutForm.noVerifiedAccounts')}
                </p>
                <Link
                  to="/financial-accounts"
                  className="inline-flex h-9 items-center gap-1.5 rounded-[9px] bg-primary px-3.5 text-[12.5px] font-bold text-on-accent"
                >
                  <span>{t('wallet:actions.manageAccounts')}</span>
                </Link>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                <div className="space-y-3 lg:col-span-7">
                  <div>
                    <label className="mb-1.5 block text-[12.5px] font-bold text-ink-secondary">
                      {t('wallet:payoutForm.chooseBeneficiary')}
                    </label>
                    <SearchableSelect
                      value={payoutAccountId}
                      onValueChange={setPayoutAccountId}
                      className="h-10 w-full rounded-[10px] border border-line bg-surface-subtle px-3 text-[13px] font-semibold text-ink"
                    >
                      {verifiedPayoutAccounts.map((acc) => (
                        <option key={acc.userFinancialAccountId} value={acc.userFinancialAccountId}>
                          {(acc.accountAliasName || (lang === 'ar' ? acc.providerNameAr : acc.providerNameEn))} — •••• {acc.accountNumberOrIdentifier.slice(-4)} ({acc.currencyCode})
                        </option>
                      ))}
                    </SearchableSelect>
                  </div>
                  <div>
                    <label className="mb-1.5 block text-[12.5px] font-bold text-ink-secondary">
                      {t('wallet:payoutForm.amount')}
                    </label>
                    <div className="relative">
                      <input
                        type="number"
                        min="1"
                        step="any"
                        dir="ltr"
                        value={payoutAmount}
                        onChange={(e) => setPayoutAmount(e.target.value)}
                        required
                        className="h-10 w-full rounded-[10px] border border-line bg-surface-subtle px-3 pe-14 text-[13.5px] text-ink tabular-nums"
                      />
                      {selectedPayoutAccount && (
                        <span className="pointer-events-none absolute inset-y-0 end-3 flex items-center text-[11.5px] font-bold text-ink-muted">
                          {selectedPayoutAccount.currencyCode}
                        </span>
                      )}
                    </div>
                    {selectedPayoutAccount &&
                      formatBoundsHint(
                        payoutPreview.minAmount,
                        payoutPreview.maxAmount,
                        selectedPayoutAccount.currencyCode,
                      ) && (
                        <p className="mt-1 text-[11.5px] font-medium text-ink-muted tabular-nums">
                          {formatBoundsHint(
                            payoutPreview.minAmount,
                            payoutPreview.maxAmount,
                            selectedPayoutAccount.currencyCode,
                          )}
                        </p>
                      )}
                  </div>
                </div>

                {selectedPayoutAccount && (
                  <aside className="flex flex-col justify-between rounded-[14px] border border-line-subtle bg-surface-subtle p-4 lg:col-span-5">
                    <div className="space-y-2.5">
                      <p className="flex items-center gap-2 text-[12.5px] font-bold text-ink">
                        <AppIcon name="fileText" size="xs" />
                        <span>{t('wallet:feePreview.title')}</span>
                      </p>
                      <div className="flex items-center justify-between text-[13px]">
                        <span className="text-ink-muted">
                          {t('wallet:feePreview.requestedAmount')}
                        </span>
                        <span dir="ltr" className="font-semibold text-ink tabular-nums">
                          {formatMoney(payoutPreview.amount, selectedPayoutAccount.currencyCode, lang)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[13px]">
                        <span className="text-ink-muted">
                          {t('wallet:feePreview.providerFee')}
                        </span>
                        <span
                          dir="ltr"
                          className={`font-semibold tabular-nums ${
                            payoutPreview.feeAmount > 0 ? 'text-warning-strong' : 'text-ink-muted'
                          }`}
                        >
                          {payoutPreview.feeAmount > 0
                            ? `- ${formatMoney(payoutPreview.feeAmount, selectedPayoutAccount.currencyCode, lang)}`
                            : t('wallet:feePreview.noFee')}
                        </span>
                      </div>
                      <div className="border-t border-dashed border-line pt-2.5">
                        <div className="flex items-center justify-between">
                          <span className="text-[13.5px] font-bold text-ink">
                            {t('wallet:feePreview.netAmount')}
                          </span>
                          <span
                            dir="ltr"
                            className={`text-[18px] font-extrabold tabular-nums ${
                              payoutPreview.feeExceedsAmount
                                ? 'text-danger-strong'
                                : 'text-primary-text'
                            }`}
                          >
                            {formatMoney(
                              Math.max(0, payoutPreview.netAmount),
                              selectedPayoutAccount.currencyCode,
                              lang,
                            )}
                          </span>
                        </div>
                      </div>
                    </div>
                    <p className="mt-3 text-[11px] leading-relaxed text-ink-muted">
                      {t('wallet:feePreview.note')}
                    </p>
                  </aside>
                )}
              </div>
            )}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowPayoutForm(false)}
                className="h-10 cursor-pointer rounded-[10px] border border-line bg-surface px-4 text-[13px] font-semibold text-ink-secondary"
              >
                {t('wallet:actions.cancel')}
              </button>
              <button
                type="submit"
                disabled={submittingPayout || verifiedPayoutAccounts.length === 0}
                className="h-10 cursor-pointer rounded-[10px] bg-primary px-5 text-[13px] font-bold text-on-accent hover:bg-primary-hover disabled:opacity-50"
              >
                {submittingPayout
                  ? t('wallet:actions.submitting')
                  : t('wallet:actions.submitWithdrawal')}
              </button>
            </div>
          </form>
        )}

        {/* Tabs: Top-Ups | Withdrawals | Ledger */}
        <section className="rounded-[16px] border border-line-subtle bg-surface p-5">
          <div className="flex flex-wrap items-center gap-2 border-b border-line-subtle pb-3">
            <button
              type="button"
              onClick={() => setActiveTab('topups')}
              className={`cursor-pointer rounded-[10px] px-3.5 py-2 text-[13px] font-bold transition ${
                activeTab === 'topups'
                  ? 'bg-primary text-on-accent'
                  : 'text-ink-secondary hover:bg-surface-subtle'
              }`}
            >
              {t('wallet:tabs.topups')} ({topups.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('payouts')}
              className={`cursor-pointer rounded-[10px] px-3.5 py-2 text-[13px] font-bold transition ${
                activeTab === 'payouts'
                  ? 'bg-primary text-on-accent'
                  : 'text-ink-secondary hover:bg-surface-subtle'
              }`}
            >
              {t('wallet:tabs.payouts')} ({payouts.length})
            </button>
            <button
              type="button"
              onClick={() => {
                if (selectedCurrency) setLedgerLoading(true);
                setActiveTab('ledger');
              }}
              className={`cursor-pointer rounded-[10px] px-3.5 py-2 text-[13px] font-bold transition ${
                activeTab === 'ledger'
                  ? 'bg-primary text-on-accent'
                  : 'text-ink-secondary hover:bg-surface-subtle'
              }`}
            >
              {t('wallet:tabs.ledger')}{' '}
              {selectedCurrency ? `(${selectedCurrency})` : ''}
            </button>
          </div>

          {activeTab === 'topups' &&
            (topups.length === 0 ? (
              <div className="py-6">
                <EmptyState
                  icon="wallet"
                  title={t('wallet:empty.noTopUpsTitle')}
                  description={t('wallet:empty.noTopUpsDesc')}
                />
              </div>
            ) : (
              <div className="mt-4 divide-y divide-line-subtle">
                {topups.map((req) => (
                  <div
                    key={req.topupRequestId}
                    className="flex flex-wrap items-center justify-between gap-3 py-3.5"
                  >
                    <div className="flex items-center gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-[10px] border border-line-subtle bg-logo-plate p-1">
                        <PaymentBrandIcon
                          providerCode={req.providerCode}
                          logoUrl={req.providerLogoUrl}
                          alt={lang === 'ar' ? req.providerNameAr : req.providerNameEn}
                          size={32}
                          fallback={<AppIcon name="wallet" size="sm" />}
                        />
                      </span>
                      <div>
                        <p className="text-[13.5px] font-bold text-ink">
                          {lang === 'ar' ? req.providerNameAr : req.providerNameEn}
                        </p>
                        <p className="text-[12px] text-ink-muted">
                          {req.requestCode} •{' '}
                          <span dir="ltr" className="font-mono">
                            {req.externalReferenceNumber ?? '—'}
                          </span>
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span dir="ltr" className="text-[14px] font-extrabold text-ink tabular-nums">
                        {formatMoney(req.amount, req.currencyCode, lang)}
                      </span>
                      <StatusBadge
                        label={t(`wallet:statuses.${req.topupStatus}`, {
                          defaultValue: req.topupStatus,
                        })}
                        tone={resolveStatusTone(req.topupStatus)}
                      />
                    </div>
                  </div>
                ))}
              </div>
            ))}

          {activeTab === 'payouts' &&
            (payouts.length === 0 ? (
              <div className="py-6">
                <EmptyState
                  icon="wallet"
                  title={t('wallet:empty.noPayoutsTitle')}
                  description={t('wallet:empty.noPayoutsDesc')}
                />
              </div>
            ) : (
              <div className="mt-4 divide-y divide-line-subtle">
                {payouts.map((req) => (
                  <div
                    key={req.payoutRequestId}
                    className="flex flex-wrap items-center justify-between gap-3 py-3.5"
                  >
                    <div className="flex items-center gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-[10px] border border-line-subtle bg-logo-plate p-1">
                        <PaymentBrandIcon
                          providerCode={req.providerCode}
                          logoUrl={req.providerLogoUrl}
                          alt={lang === 'ar' ? req.providerNameAr : req.providerNameEn}
                          size={32}
                          fallback={<AppIcon name="wallet" size="sm" />}
                        />
                      </span>
                      <div>
                        <p className="text-[13.5px] font-bold text-ink">
                          {lang === 'ar' ? req.providerNameAr : req.providerNameEn}
                        </p>
                        <p className="text-[12px] text-ink-muted">
                          {req.requestCode} • {req.userBeneficiaryFullName}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span dir="ltr" className="text-[14px] font-extrabold text-ink tabular-nums">
                        {formatMoney(req.requestedAmount, req.currencyCode, lang)}
                      </span>
                      <StatusBadge
                        label={t(`wallet:statuses.${req.payoutStatus}`, {
                          defaultValue: req.payoutStatus,
                        })}
                        tone={resolveStatusTone(req.payoutStatus)}
                      />
                    </div>
                  </div>
                ))}
              </div>
            ))}

          {activeTab === 'ledger' &&
            (ledgerLoading && Boolean(selectedCurrency) ? (
              <div className="py-8 text-center text-[13px] text-ink-muted">
                {t('wallet:loadingLedger')}
              </div>
            ) : ledger.length === 0 ? (
              <div className="py-6">
                <EmptyState
                  icon="wallet"
                  title={t('wallet:empty.noLedgerTitle')}
                  description={t('wallet:empty.noLedgerDesc')}
                />
              </div>
            ) : (
              <div className="mt-4 divide-y divide-line-subtle">
                {ledger.map((entry) => (
                  <div
                    key={entry.ledgerEntryId}
                    className="flex flex-wrap items-center justify-between gap-3 py-3"
                  >
                    <div>
                      <p className="text-[13px] font-bold text-ink">
                        {entry.entryMemo || entry.accountName}
                      </p>
                      <p className="text-[11.5px] text-ink-muted">
                        #{entry.ledgerSequence} • {entry.balanceBucket}
                      </p>
                    </div>
                    <span
                      dir="ltr"
                      className={`font-mono text-[13.5px] font-extrabold tabular-nums ${
                        entry.entrySide === 'Credit'
                          ? 'text-success-strong'
                          : 'text-danger-strong'
                      }`}
                    >
                      {entry.entrySide === 'Credit' ? '+' : '-'}
                      {formatMoney(entry.amount, entry.currencyCode, lang)}
                    </span>
                  </div>
                ))}
              </div>
            ))}
        </section>
      </div>
    </ShipperShell>
  );
}
