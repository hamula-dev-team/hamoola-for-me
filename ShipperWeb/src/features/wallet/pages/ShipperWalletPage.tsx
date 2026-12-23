import { type FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ShipperApiError } from '../../../shared/api/httpClient.ts';
import { useShipperSession } from '../../../shared/auth/shipperSessionContext.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { PaymentBrandIcon } from '../../../shared/components/icons/PaymentBrandIcon.tsx';
import { ShipperShell } from '../../../shared/components/layout/ShipperShell.tsx';
import { EmptyState } from '../../../shared/components/ui/EmptyState.tsx';
import { StatusBadge, type StatusBadgeTone } from '../../../shared/components/ui/StatusBadge.tsx';
import { ToastBanner } from '../../../shared/components/ui/ToastBanner.tsx';
import { useToastNotifications } from '../../../shared/hooks/useToastNotifications.ts';
import { shipperWalletApi } from '../api/walletApi.ts';
import type {
  FundingOptionsDto,
  LedgerEntryDto,
  WalletRecordDto,
  WalletTopUpRequestDto,
} from '../types/wallet.types.ts';

type WalletTab = 'topups' | 'ledger';

function resolveStatusTone(status: string): StatusBadgeTone {
  switch (status) {
    case 'Active':
    case 'ApprovedCredited':
      return 'success';
    case 'PendingFinanceReview':
    case 'PendingPayment':
      return 'info';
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
  const [topups, setTopups] = useState<WalletTopUpRequestDto[]>([]);
  const [activeTab, setActiveTab] = useState<WalletTab>('topups');
  const [loading, setLoading] = useState(true);
  const [ledgerLoading, setLedgerLoading] = useState(false);

  // Top-up modal/form state
  const [showTopUpForm, setShowTopUpForm] = useState(false);
  const [selectedPlatformAccountId, setSelectedPlatformAccountId] = useState('');
  const [amountInput, setAmountInput] = useState('');
  const [externalRef, setExternalRef] = useState('');
  const [senderHint, setSenderHint] = useState('');
  const [userNotes, setUserNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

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

  const loadWorkspace = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);
    try {
      const [walletList, options, topupList] = await Promise.all([
        shipperWalletApi.listMyWallets(actor, controller.signal),
        shipperWalletApi.getFundingOptions(actor, controller.signal),
        shipperWalletApi.listMyTopUps(actor, controller.signal),
      ]);
      if (controller.signal.aborted) return;
      setWallets(walletList);
      setFundingOptions(options);
      setTopups(topupList);
      if (walletList.length > 0 && !selectedCurrency) {
        setSelectedCurrency(walletList[0].currencyCode);
      }
      if (
        options.platformAccounts.length > 0 &&
        !selectedPlatformAccountId
      ) {
        setSelectedPlatformAccountId(
          options.platformAccounts[0].platformAccountId,
        );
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
  }, [actor, pushToast, selectedCurrency, selectedPlatformAccountId, t]);

  useEffect(() => {
    const controller = new AbortController();
    abortRef.current = controller;
    void (async () => {
      try {
        const [walletList, options, topupList] = await Promise.all([
          shipperWalletApi.listMyWallets(actor, controller.signal),
          shipperWalletApi.getFundingOptions(actor, controller.signal),
          shipperWalletApi.listMyTopUps(actor, controller.signal),
        ]);
        if (controller.signal.aborted) return;
        setWallets(walletList);
        setFundingOptions(options);
        setTopups(topupList);
        if (walletList.length > 0) {
          setSelectedCurrency((prev) => prev || walletList[0].currencyCode);
        }
        if (options.platformAccounts.length > 0) {
          setSelectedPlatformAccountId(
            (prev) => prev || options.platformAccounts[0].platformAccountId,
          );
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

  const handleSubmitTopUp = async (event: FormEvent) => {
    event.preventDefault();
    setFormError(null);
    if (!selectedPlatformAccountId) {
      setFormError(t('wallet:validation.selectAccount'));
      return;
    }
    const parsedAmount = Number(amountInput);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setFormError(t('wallet:validation.amountPositive'));
      return;
    }
    if (!externalRef.trim()) {
      setFormError(t('wallet:validation.referenceRequired'));
      return;
    }

    setSubmitting(true);
    try {
      const idempotencyKey =
        typeof crypto !== 'undefined' && 'randomUUID' in crypto
          ? `topup-${crypto.randomUUID()}`
          : `topup-${Date.now()}`;
      await shipperWalletApi.submitMyTopUp(
        {
          platformFinancialAccountId: selectedPlatformAccountId,
          topupMethod: 'ManualReceipt',
          amount: parsedAmount,
          externalReferenceNumber: externalRef.trim(),
          senderReferenceHint: senderHint.trim() || null,
          userNotes: userNotes.trim() || null,
          idempotencyKey,
        },
        actor,
      );
      pushToast('success', t('wallet:toasts.topupSubmitted'));
      setAmountInput('');
      setExternalRef('');
      setSenderHint('');
      setUserNotes('');
      setShowTopUpForm(false);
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
          <div className="flex items-center gap-2">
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
                setFormError(null);
                setShowTopUpForm((prev) => !prev);
              }}
              className="inline-flex h-10 items-center gap-2 rounded-[10px] bg-primary px-4 text-[13px] font-bold text-on-accent hover:bg-primary-hover cursor-pointer"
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
                      {t('wallet:balances.heldEscrow')}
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

        {/* Top-Up Request Drawer/Panel */}
        {showTopUpForm && (
          <form
            onSubmit={handleSubmitTopUp}
            noValidate
            className="space-y-4 rounded-[16px] border border-primary/30 bg-surface p-5 shadow-xs"
          >
            <div className="flex items-center justify-between gap-2 border-b border-line-subtle pb-3">
              <h2 className="text-[16px] font-bold text-ink">
                {t('wallet:topupForm.title')}
              </h2>
              <button
                type="button"
                onClick={() => setShowTopUpForm(false)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] text-ink-muted hover:bg-surface-subtle cursor-pointer"
                aria-label={t('common:actions.close', { defaultValue: 'Close' })}
              >
                <AppIcon name="close" size="sm" />
              </button>
            </div>

            {formError && (
              <div
                role="alert"
                className="rounded-[10px] border border-danger-border bg-danger-soft px-3.5 py-2.5 text-[13px] font-semibold text-danger-strong"
              >
                {formError}
              </div>
            )}

            <div className="space-y-2">
              <label className="block text-[13px] font-bold text-ink">
                {t('wallet:topupForm.chooseAccount')}
              </label>
              {fundingOptions.platformAccounts.length === 0 ? (
                <p className="text-[13px] text-ink-muted">
                  {t('wallet:topupForm.noReceivingAccounts')}
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                  {fundingOptions.platformAccounts.map((acc) => {
                    const provider = providersById.get(acc.financialProviderId);
                    const isSelected =
                      acc.platformAccountId === selectedPlatformAccountId;
                    const providerName = provider
                      ? lang === 'ar'
                        ? provider.nameAr
                        : provider.nameEn
                      : acc.accountDisplayNameAr;
                    return (
                      <button
                        key={acc.platformAccountId}
                        type="button"
                        onClick={() =>
                          setSelectedPlatformAccountId(acc.platformAccountId)
                        }
                        className={`flex items-center gap-3 rounded-[12px] border p-3 text-start transition cursor-pointer ${
                          isSelected
                            ? 'border-primary bg-primary-soft/30 ring-1 ring-primary'
                            : 'border-line-subtle bg-surface-subtle hover:border-primary/50'
                        }`}
                      >
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-[10px] border border-line-subtle bg-white p-1">
                          <PaymentBrandIcon
                            providerCode={provider?.providerCode}
                            logoUrl={provider?.logoUrl}
                            alt={providerName}
                            size={32}
                            fallback={
                              <AppIcon name="wallet" size="sm" className="text-primary" />
                            }
                          />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[13px] font-bold text-ink">
                            {lang === 'ar'
                              ? acc.accountDisplayNameAr
                              : acc.accountDisplayNameEn}
                          </p>
                          <p className="truncate text-[12px] text-ink-muted">
                            {acc.accountHolderName} •{' '}
                            <span dir="ltr" className="font-mono font-semibold text-ink">
                              {acc.accountNumberOrIdentifier}
                            </span>
                          </p>
                        </div>
                        <span className="rounded-[6px] bg-surface px-2 py-0.5 font-mono text-[11px] font-bold text-primary">
                          {acc.currencyCode}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <div>
                <label
                  htmlFor="shipper-topup-amount"
                  className="mb-1 block text-[12.5px] font-semibold text-ink"
                >
                  {t('wallet:topupForm.amount')}
                </label>
                <input
                  id="shipper-topup-amount"
                  type="number"
                  min="1"
                  step="any"
                  dir="ltr"
                  value={amountInput}
                  onChange={(e) => setAmountInput(e.target.value)}
                  className="w-full rounded-[10px] border border-line bg-surface px-3 py-2 text-[13.5px] text-ink"
                />
              </div>
              <div>
                <label
                  htmlFor="shipper-topup-ref"
                  className="mb-1 block text-[12.5px] font-semibold text-ink"
                >
                  {t('wallet:topupForm.externalRef')}
                </label>
                <input
                  id="shipper-topup-ref"
                  type="text"
                  dir="ltr"
                  value={externalRef}
                  onChange={(e) => setExternalRef(e.target.value)}
                  placeholder="TXN-2026-0001"
                  className="w-full rounded-[10px] border border-line bg-surface px-3 py-2 font-mono text-[13px] text-ink"
                />
              </div>
              <div>
                <label
                  htmlFor="shipper-topup-sender"
                  className="mb-1 block text-[12.5px] font-semibold text-ink"
                >
                  {t('wallet:topupForm.senderHint')}
                </label>
                <input
                  id="shipper-topup-sender"
                  type="text"
                  value={senderHint}
                  onChange={(e) => setSenderHint(e.target.value)}
                  className="w-full rounded-[10px] border border-line bg-surface px-3 py-2 text-[13px] text-ink"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="shipper-topup-notes"
                className="mb-1 block text-[12.5px] font-semibold text-ink"
              >
                {t('wallet:topupForm.notes')}
              </label>
              <input
                id="shipper-topup-notes"
                type="text"
                value={userNotes}
                onChange={(e) => setUserNotes(e.target.value)}
                className="w-full rounded-[10px] border border-line bg-surface px-3 py-2 text-[13px] text-ink"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowTopUpForm(false)}
                className="h-10 rounded-[10px] border border-line bg-surface px-4 text-[13px] font-semibold text-ink-secondary cursor-pointer"
              >
                {t('wallet:actions.cancel')}
              </button>
              <button
                type="submit"
                disabled={submitting || fundingOptions.platformAccounts.length === 0}
                className="h-10 rounded-[10px] bg-primary px-5 text-[13px] font-bold text-on-accent hover:bg-primary-hover disabled:opacity-50 cursor-pointer"
              >
                {submitting
                  ? t('wallet:actions.submitting')
                  : t('wallet:actions.submitTopUp')}
              </button>
            </div>
          </form>
        )}

        {/* Tabs: Top-Up History vs Append-Only Ledger */}
        <section className="rounded-[16px] border border-line-subtle bg-surface p-5">
          <div className="flex flex-wrap items-center gap-2 border-b border-line-subtle pb-3">
            <button
              type="button"
              onClick={() => setActiveTab('topups')}
              className={`rounded-[10px] px-3.5 py-2 text-[13px] font-bold transition cursor-pointer ${
                activeTab === 'topups'
                  ? 'bg-primary text-on-accent'
                  : 'text-ink-secondary hover:bg-surface-subtle'
              }`}
            >
              {t('wallet:tabs.topups')} ({topups.length})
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

          {activeTab === 'topups' ? (
            topups.length === 0 ? (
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
            )
          ) : ledgerLoading && Boolean(selectedCurrency) ? (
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
          )}
        </section>
      </div>
    </ShipperShell>
  );
}
