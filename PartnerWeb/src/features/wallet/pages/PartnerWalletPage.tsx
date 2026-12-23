import { type FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { PartnerApiError } from '../../../shared/api/httpClient.ts';
import { usePartnerSession } from '../../../shared/auth/partnerSessionContext.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { PaymentBrandIcon } from '../../../shared/components/icons/PaymentBrandIcon.tsx';
import { PartnerShell } from '../../../shared/components/layout/PartnerShell.tsx';
import { EmptyState } from '../../../shared/components/ui/EmptyState.tsx';
import { StatusBadge, type StatusBadgeTone } from '../../../shared/components/ui/StatusBadge.tsx';
import { ToastBanner } from '../../../shared/components/ui/ToastBanner.tsx';
import { useToastNotifications } from '../../../shared/hooks/useToastNotifications.ts';
import { partnerWalletApi } from '../api/walletApi.ts';
import type {
  FundingOptionsDto,
  LedgerEntryDto,
  PayoutRequestDto,
  UserFinancialAccountDto,
  WalletRecordDto,
} from '../types/wallet.types.ts';

type PartnerWalletTab = 'payouts' | 'accounts' | 'ledger';

function resolveStatusTone(status: string): StatusBadgeTone {
  switch (status) {
    case 'Active':
    case 'Disbursed':
    case 'Verified':
      return 'success';
    case 'PendingFinanceReview':
    case 'PendingVerification':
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

export function PartnerWalletPage() {
  const { t, i18n } = useTranslation(['wallet', 'common']);
  const lang = i18n.language === 'en' ? 'en' : 'ar';
  const { actorUserId, partnerAccountId, actorRole, accountType } = usePartnerSession();

  const [wallets, setWallets] = useState<WalletRecordDto[]>([]);
  const [selectedCurrency, setSelectedCurrency] = useState<string>('');
  const [ledger, setLedger] = useState<LedgerEntryDto[]>([]);
  const [fundingOptions, setFundingOptions] = useState<FundingOptionsDto>({
    providers: [],
    platformAccounts: [],
  });
  const [accounts, setAccounts] = useState<UserFinancialAccountDto[]>([]);
  const [payouts, setPayouts] = useState<PayoutRequestDto[]>([]);
  const [activeTab, setActiveTab] = useState<PartnerWalletTab>('payouts');
  const [loading, setLoading] = useState(true);
  const [ledgerLoading, setLedgerLoading] = useState(false);

  // Payout form state
  const [showPayoutForm, setShowPayoutForm] = useState(false);
  const [payoutAccountId, setPayoutAccountId] = useState('');
  const [payoutAmount, setPayoutAmount] = useState('');
  const [payoutError, setPayoutError] = useState<string | null>(null);
  const [submittingPayout, setSubmittingPayout] = useState(false);

  // Beneficiary account form state
  const [showAccountForm, setShowAccountForm] = useState(false);
  const [providerId, setProviderId] = useState('');
  const [accountCurrency, setAccountCurrency] = useState('YER');
  const [identifierType, setIdentifierType] = useState('BankAccountNumber');
  const [holderName, setHolderName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [aliasName, setAliasName] = useState('');
  const [accountError, setAccountError] = useState<string | null>(null);
  const [submittingAccount, setSubmittingAccount] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const { toasts, pushToast, dismissToast, pauseToast, resumeToast } =
    useToastNotifications();

  const actor = useMemo(
    () => ({
      actorUserId,
      partnerAccountId,
      actorRole,
      accountType,
      language: lang,
    }),
    [actorUserId, partnerAccountId, actorRole, accountType, lang],
  );

  const providersById = useMemo(
    () => new Map(fundingOptions.providers.map((p) => [p.providerId, p])),
    [fundingOptions.providers],
  );

  const loadWorkspace = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);
    try {
      const [walletList, options, accountList, payoutList] = await Promise.all([
        partnerWalletApi.listMyWallets(actor, controller.signal),
        partnerWalletApi.getFundingOptions(actor, controller.signal),
        partnerWalletApi.listMyFinancialAccounts(actor, controller.signal),
        partnerWalletApi.listMyPayouts(actor, controller.signal),
      ]);
      if (controller.signal.aborted) return;
      setWallets(walletList);
      setFundingOptions(options);
      setAccounts(accountList);
      setPayouts(payoutList);
      if (walletList.length > 0 && !selectedCurrency) {
        setSelectedCurrency(walletList[0].currencyCode);
      }
      if (options.providers.length > 0 && !providerId) {
        setProviderId(options.providers[0].providerId);
      }
      const payoutEligible = accountList.filter((a) => a.isActive && a.supportsPayout);
      if (payoutEligible.length > 0 && !payoutAccountId) {
        setPayoutAccountId(payoutEligible[0].userFinancialAccountId);
      }
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') return;
      pushToast(
        'error',
        err instanceof PartnerApiError ? err.message : t('wallet:errors.loadFailed'),
      );
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, [actor, payoutAccountId, providerId, pushToast, selectedCurrency, t]);

  useEffect(() => {
    const controller = new AbortController();
    abortRef.current = controller;
    void (async () => {
      try {
        const [walletList, options, accountList, payoutList] = await Promise.all([
          partnerWalletApi.listMyWallets(actor, controller.signal),
          partnerWalletApi.getFundingOptions(actor, controller.signal),
          partnerWalletApi.listMyFinancialAccounts(actor, controller.signal),
          partnerWalletApi.listMyPayouts(actor, controller.signal),
        ]);
        if (controller.signal.aborted) return;
        setWallets(walletList);
        setFundingOptions(options);
        setAccounts(accountList);
        setPayouts(payoutList);
        if (walletList.length > 0) {
          setSelectedCurrency((prev) => prev || walletList[0].currencyCode);
        }
        if (options.providers.length > 0) {
          setProviderId((prev) => prev || options.providers[0].providerId);
        }
        const payoutEligible = accountList.filter((a) => a.isActive && a.supportsPayout);
        if (payoutEligible.length > 0) {
          setPayoutAccountId(
            (prev) => prev || payoutEligible[0].userFinancialAccountId,
          );
        }
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') return;
        pushToast(
          'error',
          err instanceof PartnerApiError ? err.message : t('wallet:errors.loadFailed'),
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
        const entries = await partnerWalletApi.listMyWalletLedger(
          selectedCurrency,
          actor,
          controller.signal,
        );
        if (!controller.signal.aborted) setLedger(entries);
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') return;
        pushToast(
          'error',
          err instanceof PartnerApiError ? err.message : t('wallet:errors.ledgerFailed'),
        );
      } finally {
        if (!controller.signal.aborted) setLedgerLoading(false);
      }
    })();
    return () => controller.abort();
  }, [activeTab, actor, pushToast, selectedCurrency, t]);

  const handleSubmitPayout = async (event: FormEvent) => {
    event.preventDefault();
    setPayoutError(null);
    if (!payoutAccountId) {
      setPayoutError(t('wallet:validation.selectBeneficiary'));
      return;
    }
    const parsedAmount = Number(payoutAmount);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setPayoutError(t('wallet:validation.amountPositive'));
      return;
    }

    setSubmittingPayout(true);
    try {
      const idempotencyKey =
        typeof crypto !== 'undefined' && 'randomUUID' in crypto
          ? `payout-${crypto.randomUUID()}`
          : `payout-${Date.now()}`;
      await partnerWalletApi.submitMyPayout(
        {
          userFinancialAccountId: payoutAccountId,
          payoutMethod: 'ManualDisbursement',
          requestedAmount: parsedAmount,
          idempotencyKey,
        },
        actor,
      );
      pushToast('success', t('wallet:toasts.payoutSubmitted'));
      setPayoutAmount('');
      setShowPayoutForm(false);
      await loadWorkspace();
    } catch (err) {
      setPayoutError(
        err instanceof PartnerApiError
          ? err.message
          : t('wallet:errors.payoutFailed'),
      );
    } finally {
      setSubmittingPayout(false);
    }
  };

  const handleCreateAccount = async (event: FormEvent) => {
    event.preventDefault();
    setAccountError(null);
    if (!providerId) {
      setAccountError(t('wallet:validation.selectProvider'));
      return;
    }
    if (!holderName.trim()) {
      setAccountError(t('wallet:validation.holderRequired'));
      return;
    }
    if (!accountNumber.trim()) {
      setAccountError(t('wallet:validation.identifierRequired'));
      return;
    }

    setSubmittingAccount(true);
    try {
      await partnerWalletApi.createMyFinancialAccount(
        {
          financialProviderId: providerId,
          currencyCode: accountCurrency,
          identifierType,
          accountAliasName: aliasName.trim() || null,
          accountHolderName: holderName.trim(),
          accountNumberOrIdentifier: accountNumber.trim(),
          supportsTopup: false,
          supportsPayout: true,
          isDefaultForTopup: false,
        },
        actor,
      );
      pushToast('success', t('wallet:toasts.accountAdded'));
      setHolderName('');
      setAccountNumber('');
      setAliasName('');
      setShowAccountForm(false);
      await loadWorkspace();
    } catch (err) {
      setAccountError(
        err instanceof PartnerApiError
          ? err.message
          : t('wallet:errors.accountFailed'),
      );
    } finally {
      setSubmittingAccount(false);
    }
  };

  return (
    <PartnerShell breadcrumb={[t('wallet:title')]}>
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
            <button
              type="button"
              onClick={() => void loadWorkspace()}
              className="inline-flex h-10 items-center gap-2 rounded-[10px] border border-line bg-surface px-3.5 text-[13px] font-semibold text-ink-secondary hover:bg-surface-subtle cursor-pointer"
            >
              <AppIcon name="refresh" size="xs" />
              <span>{t('wallet:actions.refresh')}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setAccountError(null);
                setShowAccountForm((prev) => !prev);
                setShowPayoutForm(false);
              }}
              className="inline-flex h-10 items-center gap-2 rounded-[10px] border border-primary/40 bg-surface px-3.5 text-[13px] font-bold text-primary hover:bg-primary-soft/20 cursor-pointer"
            >
              <AppIcon name="plus" size="xs" />
              <span>{t('wallet:actions.addAccount')}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setPayoutError(null);
                setShowPayoutForm((prev) => !prev);
                setShowAccountForm(false);
              }}
              className="inline-flex h-10 items-center gap-2 rounded-[10px] bg-primary px-4 text-[13px] font-bold text-on-accent hover:bg-primary-hover cursor-pointer"
            >
              <AppIcon name="wallet" size="xs" />
              <span>{t('wallet:actions.requestPayout')}</span>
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
                  className={`rounded-[16px] border p-5 text-start transition cursor-pointer ${
                    isSelected
                      ? 'border-primary bg-primary-soft/30 ring-1 ring-primary'
                      : 'border-line-subtle bg-surface hover:border-primary/50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[13px] font-bold text-primary">
                      {wallet.currencyCode}
                    </span>
                    <StatusBadge
                      label={t(`wallet:statuses.${wallet.walletStatus}`, {
                        defaultValue: wallet.walletStatus,
                      })}
                      tone={resolveStatusTone(wallet.walletStatus)}
                    />
                  </div>
                  <p className="mt-3 text-[12px] font-semibold text-ink-muted">
                    {t('wallet:balances.available')}
                  </p>
                  <p
                    dir="ltr"
                    className="mt-0.5 text-[22px] font-extrabold text-ink tabular-nums"
                  >
                    {formatMoney(wallet.availableBalance, wallet.currencyCode, lang)}
                  </p>
                  <div className="mt-3 flex items-center justify-between border-t border-line-subtle pt-2.5 text-[12px]">
                    <span className="text-ink-muted">
                      {t('wallet:balances.heldPayout')}
                    </span>
                    <span dir="ltr" className="font-bold text-ink-secondary tabular-nums">
                      {formatMoney(wallet.heldBalance, wallet.currencyCode, lang)}
                    </span>
                  </div>
                </button>
              );
            })
          )}
        </section>

        {/* Add Beneficiary Account Panel */}
        {showAccountForm && (
          <form
            onSubmit={handleCreateAccount}
            noValidate
            className="space-y-4 rounded-[16px] border border-primary/30 bg-surface p-5 shadow-xs"
          >
            <div className="flex items-center justify-between border-b border-line-subtle pb-3">
              <h2 className="text-[16px] font-bold text-ink">
                {t('wallet:accountForm.title')}
              </h2>
              <button
                type="button"
                onClick={() => setShowAccountForm(false)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] text-ink-muted hover:bg-surface-subtle cursor-pointer"
                aria-label={t('common:actions.close', { defaultValue: 'Close' })}
              >
                <AppIcon name="close" size="sm" />
              </button>
            </div>

            {accountError && (
              <div
                role="alert"
                className="rounded-[10px] border border-danger-border bg-danger-soft px-3.5 py-2.5 text-[13px] font-semibold text-danger-strong"
              >
                {accountError}
              </div>
            )}

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
              {fundingOptions.providers.map((prov) => {
                const isSelected = prov.providerId === providerId;
                const label = lang === 'ar' ? prov.nameAr : prov.nameEn;
                return (
                  <button
                    key={prov.providerId}
                    type="button"
                    onClick={() => setProviderId(prov.providerId)}
                    className={`flex items-center gap-2 rounded-[10px] border p-2.5 text-start transition cursor-pointer ${
                      isSelected
                        ? 'border-primary bg-primary-soft/30 ring-1 ring-primary'
                        : 'border-line-subtle bg-surface-subtle hover:border-primary/50'
                    }`}
                  >
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-[8px] border border-line-subtle bg-white p-0.5">
                      <PaymentBrandIcon
                        providerCode={prov.providerCode}
                        logoUrl={prov.logoUrl}
                        alt={label}
                        size={28}
                        fallback={<AppIcon name="wallet" size="xs" />}
                      />
                    </span>
                    <span className="line-clamp-2 text-[11.5px] font-bold text-ink">
                      {label}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <div>
                <label className="mb-1 block text-[12.5px] font-semibold text-ink">
                  {t('wallet:accountForm.currency')}
                </label>
                <select
                  value={accountCurrency}
                  onChange={(e) => setAccountCurrency(e.target.value)}
                  className="w-full rounded-[10px] border border-line bg-surface px-3 py-2 text-[13px] text-ink"
                >
                  <option value="YER">YER</option>
                  <option value="SAR">SAR</option>
                  <option value="USD">USD</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[12.5px] font-semibold text-ink">
                  {t('wallet:accountForm.identifierType')}
                </label>
                <select
                  value={identifierType}
                  onChange={(e) => setIdentifierType(e.target.value)}
                  className="w-full rounded-[10px] border border-line bg-surface px-3 py-2 text-[13px] text-ink"
                >
                  <option value="BankAccountNumber">{t('wallet:identifierTypes.BankAccountNumber')}</option>
                  <option value="WalletMobileNumber">{t('wallet:identifierTypes.WalletMobileNumber')}</option>
                  <option value="AlternativeAlias">{t('wallet:identifierTypes.AlternativeAlias')}</option>
                  <option value="RemittanceRecipient">{t('wallet:identifierTypes.RemittanceRecipient')}</option>
                  <option value="IBAN">{t('wallet:identifierTypes.IBAN')}</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[12.5px] font-semibold text-ink">
                  {t('wallet:accountForm.alias')}
                </label>
                <input
                  type="text"
                  value={aliasName}
                  onChange={(e) => setAliasName(e.target.value)}
                  className="w-full rounded-[10px] border border-line bg-surface px-3 py-2 text-[13px] text-ink"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <div>
                <label className="mb-1 block text-[12.5px] font-semibold text-ink">
                  {t('wallet:accountForm.holderName')}
                </label>
                <input
                  type="text"
                  value={holderName}
                  onChange={(e) => setHolderName(e.target.value)}
                  className="w-full rounded-[10px] border border-line bg-surface px-3 py-2 text-[13px] text-ink"
                />
              </div>
              <div>
                <label className="mb-1 block text-[12.5px] font-semibold text-ink">
                  {t('wallet:accountForm.accountNumber')}
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={accountNumber}
                  onChange={(e) => setAccountNumber(e.target.value)}
                  className="w-full rounded-[10px] border border-line bg-surface px-3 py-2 font-mono text-[13px] text-ink"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAccountForm(false)}
                className="h-10 rounded-[10px] border border-line bg-surface px-4 text-[13px] font-semibold text-ink-secondary cursor-pointer"
              >
                {t('wallet:actions.cancel')}
              </button>
              <button
                type="submit"
                disabled={submittingAccount}
                className="h-10 rounded-[10px] bg-primary px-5 text-[13px] font-bold text-on-accent hover:bg-primary-hover disabled:opacity-50 cursor-pointer"
              >
                {submittingAccount
                  ? t('wallet:actions.submitting')
                  : t('wallet:actions.saveAccount')}
              </button>
            </div>
          </form>
        )}

        {/* Payout Request Form */}
        {showPayoutForm && (
          <form
            onSubmit={handleSubmitPayout}
            noValidate
            className="space-y-4 rounded-[16px] border border-primary/30 bg-surface p-5 shadow-xs"
          >
            <div className="flex items-center justify-between border-b border-line-subtle pb-3">
              <h2 className="text-[16px] font-bold text-ink">
                {t('wallet:payoutForm.title')}
              </h2>
              <button
                type="button"
                onClick={() => setShowPayoutForm(false)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] text-ink-muted hover:bg-surface-subtle cursor-pointer"
                aria-label={t('common:actions.close', { defaultValue: 'Close' })}
              >
                <AppIcon name="close" size="sm" />
              </button>
            </div>

            {payoutError && (
              <div
                role="alert"
                className="rounded-[10px] border border-danger-border bg-danger-soft px-3.5 py-2.5 text-[13px] font-semibold text-danger-strong"
              >
                {payoutError}
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <div>
                <label className="mb-1 block text-[12.5px] font-semibold text-ink">
                  {t('wallet:payoutForm.beneficiary')}
                </label>
                <select
                  value={payoutAccountId}
                  onChange={(e) => setPayoutAccountId(e.target.value)}
                  className="w-full rounded-[10px] border border-line bg-surface px-3 py-2 text-[13px] text-ink"
                >
                  <option value="">{t('wallet:payoutForm.selectPlaceholder')}</option>
                  {accounts.map((acc) => (
                    <option
                      key={acc.userFinancialAccountId}
                      value={acc.userFinancialAccountId}
                    >
                      {(lang === 'ar' ? acc.providerNameAr : acc.providerNameEn)} —{' '}
                      {acc.accountNumberOrIdentifier} ({acc.currencyCode})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[12.5px] font-semibold text-ink">
                  {t('wallet:payoutForm.amount')}
                </label>
                <input
                  type="number"
                  min="1"
                  step="any"
                  dir="ltr"
                  value={payoutAmount}
                  onChange={(e) => setPayoutAmount(e.target.value)}
                  className="w-full rounded-[10px] border border-line bg-surface px-3 py-2 text-[13.5px] text-ink"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowPayoutForm(false)}
                className="h-10 rounded-[10px] border border-line bg-surface px-4 text-[13px] font-semibold text-ink-secondary cursor-pointer"
              >
                {t('wallet:actions.cancel')}
              </button>
              <button
                type="submit"
                disabled={submittingPayout}
                className="h-10 rounded-[10px] bg-primary px-5 text-[13px] font-bold text-on-accent hover:bg-primary-hover disabled:opacity-50 cursor-pointer"
              >
                {submittingPayout
                  ? t('wallet:actions.submitting')
                  : t('wallet:actions.submitPayout')}
              </button>
            </div>
          </form>
        )}

        {/* Tabs */}
        <section className="rounded-[16px] border border-line-subtle bg-surface p-5">
          <div className="flex flex-wrap items-center gap-2 border-b border-line-subtle pb-3">
            <button
              type="button"
              onClick={() => setActiveTab('payouts')}
              className={`rounded-[10px] px-3.5 py-2 text-[13px] font-bold transition cursor-pointer ${
                activeTab === 'payouts'
                  ? 'bg-primary text-on-accent'
                  : 'text-ink-secondary hover:bg-surface-subtle'
              }`}
            >
              {t('wallet:tabs.payouts')} ({payouts.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('accounts')}
              className={`rounded-[10px] px-3.5 py-2 text-[13px] font-bold transition cursor-pointer ${
                activeTab === 'accounts'
                  ? 'bg-primary text-on-accent'
                  : 'text-ink-secondary hover:bg-surface-subtle'
              }`}
            >
              {t('wallet:tabs.accounts')} ({accounts.length})
            </button>
            <button
              type="button"
              onClick={() => {
                if (selectedCurrency) setLedgerLoading(true);
                setActiveTab('ledger');
              }}
              className={`rounded-[10px] px-3.5 py-2 text-[13px] font-bold transition cursor-pointer ${
                activeTab === 'ledger'
                  ? 'bg-primary text-on-accent'
                  : 'text-ink-secondary hover:bg-surface-subtle'
              }`}
            >
              {t('wallet:tabs.ledger')}{' '}
              {selectedCurrency ? `(${selectedCurrency})` : ''}
            </button>
          </div>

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
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-[10px] border border-line-subtle bg-white p-1">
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
                          {req.requestCode} • {req.userBeneficiaryFullName} (
                          <span dir="ltr" className="font-mono">
                            {req.userAccountIdentifier}
                          </span>
                          )
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="text-end">
                        <p dir="ltr" className="text-[14px] font-extrabold text-ink tabular-nums">
                          {formatMoney(req.netDisbursementAmount, req.currencyCode, lang)}
                        </p>
                        {req.providerFeeAmount > 0 && (
                          <p dir="ltr" className="text-[11px] text-ink-muted tabular-nums">
                            {t('wallet:feeLabel')}:{' '}
                            {formatMoney(req.providerFeeAmount, req.currencyCode, lang)}
                          </p>
                        )}
                      </div>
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

          {activeTab === 'accounts' &&
            (accounts.length === 0 ? (
              <div className="py-6">
                <EmptyState
                  icon="wallet"
                  title={t('wallet:empty.noAccountsTitle')}
                  description={t('wallet:empty.noAccountsDesc')}
                />
              </div>
            ) : (
              <div className="mt-4 divide-y divide-line-subtle">
                {accounts.map((acc) => {
                  const provider = providersById.get(acc.financialProviderId);
                  return (
                    <div
                      key={acc.userFinancialAccountId}
                      className="flex flex-wrap items-center justify-between gap-3 py-3.5"
                    >
                      <div className="flex items-center gap-3">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-[10px] border border-line-subtle bg-white p-1">
                          <PaymentBrandIcon
                            providerCode={acc.providerCode}
                            logoUrl={provider?.logoUrl}
                            alt={lang === 'ar' ? acc.providerNameAr : acc.providerNameEn}
                            size={32}
                            fallback={<AppIcon name="wallet" size="sm" />}
                          />
                        </span>
                        <div>
                          <p className="text-[13.5px] font-bold text-ink">
                            {acc.accountAliasName ||
                              (lang === 'ar' ? acc.providerNameAr : acc.providerNameEn)}
                          </p>
                          <p className="text-[12px] text-ink-muted">
                            {acc.accountHolderName} •{' '}
                            <span dir="ltr" className="font-mono font-semibold text-ink">
                              {acc.accountNumberOrIdentifier}
                            </span>{' '}
                            ({acc.currencyCode})
                          </p>
                        </div>
                      </div>
                      <StatusBadge
                        label={t(`wallet:statuses.${acc.verificationStatus}`, {
                          defaultValue: acc.verificationStatus,
                        })}
                        tone={resolveStatusTone(acc.verificationStatus)}
                      />
                    </div>
                  );
                })}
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
    </PartnerShell>
  );
}
