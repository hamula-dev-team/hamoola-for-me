import {
  type ChangeEvent,
  type FormEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router-dom';
import { ShipperApiError } from '../../../shared/api/httpClient.ts';
import { useShipperSession } from '../../../shared/auth/shipperSessionContext.ts';
import { getApiBaseUrl } from '../../../shared/config/portalConfig.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { PaymentBrandIcon } from '../../../shared/components/icons/PaymentBrandIcon.tsx';
import { ShipperShell } from '../../../shared/components/layout/ShipperShell.tsx';
import { CenteredModal } from '../../../shared/components/ui/CenteredModal.tsx';
import { EmptyState } from '../../../shared/components/ui/EmptyState.tsx';
import {
  SearchableSelect,
  type SearchableSelectItem,
} from '../../../shared/components/ui/SearchableSelect.tsx';
import { getActiveShipperToken } from '../../../shared/session/sessionManager.ts';
import { StatusBadge, type StatusBadgeTone } from '../../../shared/components/ui/StatusBadge.tsx';
import { ToastBanner } from '../../../shared/components/ui/ToastBanner.tsx';
import { useToastNotifications } from '../../../shared/hooks/useToastNotifications.ts';
import { downloadShipperCsv } from '../../../shared/utils/exportShipperCsv.ts';
import { shipperWalletApi } from '../api/walletApi.ts';
import { PlatformAccountPicker } from '../components/PlatformAccountPicker.tsx';
import { SecurityDepositCard } from '../components/SecurityDepositCard.tsx';
import {
  buildCustomerLedgerRows,
  extractReceivedCompensations,
} from '../utils/formatCustomerLedger.ts';
import type {
  FundingOptionsDto,
  LedgerEntryDto,
  PayoutRequestDto,
  UserFinancialAccountDto,
  WalletRecordDto,
  WalletTopUpRequestDto,
} from '../types/wallet.types.ts';
import {
  computeProviderFeePreview,
  resolveProviderConfig,
} from '../utils/providerFeePreview.ts';

const ALLOWED_RECEIPT_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'application/pdf',
]);
const MAX_RECEIPT_BYTES = 5 * 1024 * 1024;

type WalletTab = 'ledger' | 'deposit' | 'compensations' | 'topups' | 'payouts';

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

function formatMoney(amount: number, currency: string, _lang: 'ar' | 'en'): string {
  const formatted = new Intl.NumberFormat('en-US', {
    maximumFractionDigits: 2,
  }).format(amount);
  return `${formatted} ${currency}`;
}

export function ShipperWalletPage() {
  const { t, i18n } = useTranslation(['wallet', 'common']);
  const lang = i18n.language === 'en' ? 'en' : 'ar';
  const [searchParams] = useSearchParams();
  const { actorUserId, ownerAccountId } = useShipperSession();

  const [wallets, setWallets] = useState<WalletRecordDto[]>([]);
  const [selectedCurrency, setSelectedCurrency] = useState<string>(() => {
    const cur = searchParams.get('currency')?.trim().toUpperCase();
    return cur && /^[A-Z]{3}$/.test(cur) ? cur : '';
  });
  const [ledger, setLedger] = useState<LedgerEntryDto[]>([]);
  const [depositRefreshVersion, setDepositRefreshVersion] = useState(0);
  const [walletAccessForbidden, setWalletAccessForbidden] = useState(false);
  const [fundingOptions, setFundingOptions] = useState<FundingOptionsDto>({
    providers: [],
    platformAccounts: [],
    activeConfigs: [],
  });
  const [myAccounts, setMyAccounts] = useState<UserFinancialAccountDto[]>([]);
  const [topups, setTopups] = useState<WalletTopUpRequestDto[]>([]);
  const [payouts, setPayouts] = useState<PayoutRequestDto[]>([]);
  const [activeTab, setActiveTab] = useState<WalletTab>('ledger');
  const [loading, setLoading] = useState(true);
  const [ledgerLoading, setLedgerLoading] = useState(false);

  // Modal states (clean main screen — forms live in centered modals)
  const [showTopUpModal, setShowTopUpModal] = useState(false);
  const [selectedPlatformAccountId, setSelectedPlatformAccountId] = useState('');
  const [selectedSenderAccountId, setSelectedSenderAccountId] = useState('');
  const [amountInput, setAmountInput] = useState('');
  const [externalRef, setExternalRef] = useState('');
  const [senderHint, setSenderHint] = useState('');
  const [userNotes, setUserNotes] = useState('');
  const [topupReceiptFile, setTopupReceiptFile] = useState<File | null>(null);
  const [topupReceiptPreview, setTopupReceiptPreview] = useState<string | null>(
    null,
  );
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [showPayoutModal, setShowPayoutModal] = useState(false);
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

  const activeConfigs = fundingOptions.activeConfigs;

  const activeWallet = useMemo(
    () => wallets.find((w) => w.currencyCode === selectedCurrency) ?? wallets[0] ?? null,
    [selectedCurrency, wallets],
  );

  const displayCurrency = activeWallet?.currencyCode ?? 'YER';
  const filteredTopUps = useMemo(
    () =>
      wallets.length > 1
        ? topups.filter((r) => r.currencyCode === displayCurrency)
        : topups,
    [displayCurrency, topups, wallets.length],
  );
  const filteredPayouts = useMemo(
    () =>
      wallets.length > 1
        ? payouts.filter((r) => r.currencyCode === displayCurrency)
        : payouts,
    [displayCurrency, payouts, wallets.length],
  );
  const pendingPayoutCount = useMemo(
    () =>
      filteredPayouts.filter(
        (r) => r.payoutStatus === 'PendingFinanceReview' || r.payoutStatus === 'ApprovedProcessing',
      ).length,
    [filteredPayouts],
  );
  const pendingCount = useMemo(
    () =>
      filteredTopUps.filter((r) => r.topupStatus === 'PendingFinanceReview' || r.topupStatus === 'PendingPayment').length +
      pendingPayoutCount,
    [filteredTopUps, pendingPayoutCount],
  );

  const ledgerRows = useMemo(() => buildCustomerLedgerRows(ledger, lang), [lang, ledger]);
  const securityDepositRows = useMemo(
    () => ledgerRows.filter((r) => r.isSecurityDeposit),
    [ledgerRows],
  );
  const receivedCompensations = useMemo(
    () => extractReceivedCompensations(ledger),
    [ledger],
  );

  const activeAccounts = useMemo(() => myAccounts.filter((a) => a.isActive), [myAccounts]);
  const topupEligibleAccounts = useMemo(
    () => activeAccounts.filter((a) => a.supportsTopup),
    [activeAccounts],
  );
  const verifiedPayoutAccounts = useMemo(
    () => activeAccounts.filter((a) => a.supportsPayout && a.verificationStatus === 'Verified'),
    [activeAccounts],
  );

  const selectedTopUpPlatformAccount = useMemo(
    () => fundingOptions.platformAccounts.find((a) => a.platformAccountId === selectedPlatformAccountId),
    [fundingOptions.platformAccounts, selectedPlatformAccountId],
  );

  const topUpBoundsPreview = useMemo(() => {
    const cfg = selectedTopUpPlatformAccount
      ? resolveProviderConfig(
          activeConfigs,
          selectedTopUpPlatformAccount.financialProviderId,
          selectedTopUpPlatformAccount.currencyCode,
        )
      : undefined;
    return computeProviderFeePreview(Number(amountInput), cfg);
  }, [activeConfigs, amountInput, selectedTopUpPlatformAccount]);

  const selectedPayoutAccount = useMemo(
    () => activeAccounts.find((a) => a.userFinancialAccountId === payoutAccountId),
    [activeAccounts, payoutAccountId],
  );

  const payoutAvailableBalance = useMemo(() => {
    if (!selectedPayoutAccount) return activeWallet?.availableBalance ?? 0;
    const match = wallets.find(
      (w) => w.currencyCode === selectedPayoutAccount.currencyCode,
    );
    return match?.availableBalance ?? 0;
  }, [activeWallet?.availableBalance, selectedPayoutAccount, wallets]);

  const senderSelectItems = useMemo<SearchableSelectItem[]>(
    () => [
      {
        value: '',
        label: t('wallet:topupForm.noSenderSelected'),
      },
      ...topupEligibleAccounts.map((acc): SearchableSelectItem => {
        const label =
          acc.accountAliasName ||
          (lang === 'ar' ? acc.providerNameAr : acc.providerNameEn);
        return {
          value: acc.userFinancialAccountId,
          label,
          subtitle: acc.accountNumberOrIdentifier,
          keywords: `${acc.providerCode} ${acc.providerNameAr} ${acc.providerNameEn} ${acc.accountNumberOrIdentifier}`,
          leading: (
            <span className="flex h-6 w-6 shrink-0 items-center justify-center overflow-hidden rounded-[6px] border border-line-subtle bg-logo-plate p-0.5">
              <PaymentBrandIcon
                providerCode={acc.providerCode}
                logoUrl={acc.providerLogoUrl}
                alt={label}
                size={18}
                fallback={<AppIcon name="wallet" size="xs" />}
              />
            </span>
          ),
          badge: (
            <span
              dir="ltr"
              className="rounded bg-primary-soft px-1.5 py-0.5 font-mono text-[10.5px] font-bold text-primary-text"
            >
              {acc.currencyCode}
            </span>
          ),
        };
      }),
    ],
    [lang, t, topupEligibleAccounts],
  );

  const beneficiarySelectItems = useMemo<SearchableSelectItem[]>(
    () =>
      verifiedPayoutAccounts.map((acc): SearchableSelectItem => {
        const label =
          acc.accountAliasName ||
          (lang === 'ar' ? acc.providerNameAr : acc.providerNameEn);
        return {
          value: acc.userFinancialAccountId,
          label,
          subtitle: acc.accountNumberOrIdentifier,
          keywords: `${acc.providerCode} ${acc.providerNameAr} ${acc.providerNameEn} ${acc.accountNumberOrIdentifier}`,
          leading: (
            <span className="flex h-6 w-6 shrink-0 items-center justify-center overflow-hidden rounded-[6px] border border-line-subtle bg-logo-plate p-0.5">
              <PaymentBrandIcon
                providerCode={acc.providerCode}
                logoUrl={acc.providerLogoUrl}
                alt={label}
                size={18}
                fallback={<AppIcon name="wallet" size="xs" />}
              />
            </span>
          ),
          badge: (
            <span
              dir="ltr"
              className="rounded bg-primary-soft px-1.5 py-0.5 font-mono text-[10.5px] font-bold text-primary-text"
            >
              {acc.currencyCode}
            </span>
          ),
        };
      }),
    [lang, verifiedPayoutAccounts],
  );

  const handleReceiptFilePick = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    e.target.value = '';
    setFormError(null);
    if (!file) return;
    if (!ALLOWED_RECEIPT_TYPES.has(file.type)) {
      setFormError(t('wallet:validation.invalidReceiptType'));
      return;
    }
    if (file.size <= 0 || file.size > MAX_RECEIPT_BYTES) {
      setFormError(t('wallet:validation.invalidReceiptSize'));
      return;
    }
    if (topupReceiptPreview) URL.revokeObjectURL(topupReceiptPreview);
    setTopupReceiptFile(file);
    setTopupReceiptPreview(
      file.type.startsWith('image/') ? URL.createObjectURL(file) : null,
    );
  };

  const openAuthenticatedReceipt = async (path: string) => {
    if (path.startsWith('http://') || path.startsWith('https://')) {
      window.open(path, '_blank', 'noopener,noreferrer');
      return;
    }
    try {
      const token = getActiveShipperToken();
      const base = getApiBaseUrl();
      const res = await fetch(`${base}${path}`, {
        credentials: 'include',
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      });
      if (!res.ok) return;
      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      window.open(blobUrl, '_blank', 'noopener,noreferrer');
      window.setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
    } catch {
      // ignore offline
    }
  };

  const payoutPreview = useMemo(() => {
    const cfg = selectedPayoutAccount
      ? resolveProviderConfig(
          activeConfigs,
          selectedPayoutAccount.financialProviderId,
          selectedPayoutAccount.currencyCode,
        )
      : undefined;
    return computeProviderFeePreview(Number(payoutAmount), cfg);
  }, [activeConfigs, payoutAmount, selectedPayoutAccount]);

  const formatBoundsHint = (
    minAmount: number | null,
    maxAmount: number | null,
    currency: string,
  ): string | null => {
    const fmt = (n: number) => new Intl.NumberFormat('en-US').format(n);
    if (minAmount !== null && maxAmount !== null) {
      return t('wallet:feePreview.allowedRange', { min: fmt(minAmount), max: fmt(maxAmount), currency });
    }
    if (minAmount !== null) return t('wallet:feePreview.minOnly', { min: fmt(minAmount), currency });
    if (maxAmount !== null) return t('wallet:feePreview.maxOnly', { max: fmt(maxAmount), currency });
    return null;
  };

  const applyFetchedData = useCallback(
    (
      walletList: WalletRecordDto[],
      options: FundingOptionsDto,
      accountList: UserFinancialAccountDto[],
      topupList: WalletTopUpRequestDto[],
      payoutList: PayoutRequestDto[],
    ) => {
      setWallets(walletList);
      setFundingOptions(options);
      setMyAccounts(accountList);
      setTopups(topupList);
      setPayouts(payoutList);
      if (walletList.length > 0) setSelectedCurrency((prev) => prev || walletList[0].currencyCode);
      if (options.platformAccounts.length > 0) {
        setSelectedPlatformAccountId((prev) => prev || options.platformAccounts[0].platformAccountId);
      }
      const defaultTopup = accountList.find((a) => a.isActive && a.supportsTopup && a.isDefaultForTopup);
      if (defaultTopup) setSelectedSenderAccountId((prev) => prev || defaultTopup.userFinancialAccountId);
      const defaultPayout =
        accountList.find((a) => a.isActive && a.supportsPayout && a.verificationStatus === 'Verified' && a.isDefaultForPayout) ??
        accountList.find((a) => a.isActive && a.supportsPayout && a.verificationStatus === 'Verified');
      if (defaultPayout) setPayoutAccountId((prev) => prev || defaultPayout.userFinancialAccountId);
    },
    [],
  );

  const clearFinancialState = useCallback(() => {
    setWallets([]);
    setSelectedCurrency('');
    setLedger([]);
    setFundingOptions({ providers: [], platformAccounts: [], activeConfigs: [] });
    setMyAccounts([]);
    setTopups([]);
    setPayouts([]);
    setShowTopUpModal(false);
    setShowPayoutModal(false);
  }, []);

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
      setWalletAccessForbidden(false);
      applyFetchedData(walletList, options, accountList, topupList, payoutList);
      setDepositRefreshVersion((v) => v + 1);
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') return;
      if (err instanceof ShipperApiError && (err.httpStatus === 403 || err.kind === 'forbidden')) {
        clearFinancialState();
        setWalletAccessForbidden(true);
        return;
      }
      pushToast('error', err instanceof ShipperApiError ? err.message : t('wallet:errors.loadFailed'));
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, [actor, applyFetchedData, clearFinancialState, pushToast, t]);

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
        setWalletAccessForbidden(false);
        applyFetchedData(walletList, options, accountList, topupList, payoutList);
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') return;
        if (err instanceof ShipperApiError && (err.httpStatus === 403 || err.kind === 'forbidden')) {
          clearFinancialState();
          setWalletAccessForbidden(true);
          return;
        }
        pushToast('error', err instanceof ShipperApiError ? err.message : t('wallet:errors.loadFailed'));
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    })();
    return () => controller.abort();
  }, [actor, applyFetchedData, clearFinancialState, pushToast, t]);

  useEffect(() => {
    const targetCurrency = activeWallet?.currencyCode ?? selectedCurrency;
    if (!targetCurrency || walletAccessForbidden) return;
    if (activeTab !== 'ledger' && activeTab !== 'deposit' && activeTab !== 'compensations') return;
    const controller = new AbortController();
    void (async () => {
      setLedgerLoading(true);
      try {
        const entries = await shipperWalletApi.listMyWalletLedger(targetCurrency, actor, controller.signal);
        if (!controller.signal.aborted) setLedger(entries);
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') return;
        if (err instanceof ShipperApiError && (err.httpStatus === 403 || err.kind === 'forbidden')) {
          clearFinancialState();
          setWalletAccessForbidden(true);
          return;
        }
        pushToast('error', err instanceof ShipperApiError ? err.message : t('wallet:errors.ledgerFailed'));
      } finally {
        if (!controller.signal.aborted) setLedgerLoading(false);
      }
    })();
    return () => controller.abort();
  }, [activeTab, activeWallet?.currencyCode, actor, clearFinancialState, depositRefreshVersion, pushToast, selectedCurrency, t, walletAccessForbidden]);

  useEffect(() => {
    if (searchParams.get('focus') !== 'security-deposit') return;
    const el = document.getElementById('security-deposit-section');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [searchParams, loading]);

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
    if (selectedTopUpPlatformAccount && topUpBoundsPreview.belowMin && topUpBoundsPreview.minAmount !== null) {
      setFormError(t('wallet:validation.belowMinimum', { min: topUpBoundsPreview.minAmount, currency: selectedTopUpPlatformAccount.currencyCode }));
      return;
    }
    if (selectedTopUpPlatformAccount && topUpBoundsPreview.aboveMax && topUpBoundsPreview.maxAmount !== null) {
      setFormError(t('wallet:validation.aboveMaximum', { max: topUpBoundsPreview.maxAmount, currency: selectedTopUpPlatformAccount.currencyCode }));
      return;
    }
    if (!externalRef.trim()) {
      setFormError(t('wallet:validation.referenceRequired'));
      return;
    }
    if (!topupReceiptFile) {
      setFormError(t('wallet:validation.receiptRequired'));
      return;
    }

    const provider = selectedTopUpPlatformAccount
      ? providersById.get(selectedTopUpPlatformAccount.financialProviderId)
      : undefined;
    const topupMethod =
      provider?.providerCategory === 'MobileEWallet'
        ? 'WalletTransfer'
        : provider?.providerCategory === 'RemittanceNetwork'
          ? 'RemittanceTransfer'
          : 'BankTransfer';

    setSubmitting(true);
    try {
      const uploaded = await shipperWalletApi.uploadMyTopUpReceipt(
        topupReceiptFile,
        actor,
      );
      await shipperWalletApi.submitMyTopUp(
        {
          platformFinancialAccountId: selectedPlatformAccountId,
          userFinancialAccountId: selectedSenderAccountId || null,
          topupMethod,
          amount,
          externalReferenceNumber: externalRef.trim(),
          receiptAttachmentKey: uploaded.receiptAttachmentKey,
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
      if (topupReceiptPreview) URL.revokeObjectURL(topupReceiptPreview);
      setTopupReceiptPreview(null);
      setTopupReceiptFile(null);
      setShowTopUpModal(false);
      setActiveTab('topups');
      await loadWorkspace();
    } catch (err) {
      setFormError(err instanceof ShipperApiError ? err.message : t('wallet:errors.submitFailed'));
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
    if (selectedPayoutAccount && payoutPreview.belowMin && payoutPreview.minAmount !== null) {
      setPayoutError(t('wallet:validation.belowMinimum', { min: payoutPreview.minAmount, currency: selectedPayoutAccount.currencyCode }));
      return;
    }
    if (selectedPayoutAccount && payoutPreview.aboveMax && payoutPreview.maxAmount !== null) {
      setPayoutError(t('wallet:validation.aboveMaximum', { max: payoutPreview.maxAmount, currency: selectedPayoutAccount.currencyCode }));
      return;
    }
    if (payoutPreview.feeExceedsAmount) {
      setPayoutError(t('wallet:validation.feeExceedsAmount'));
      return;
    }
    if (selectedPayoutAccount && amount > payoutAvailableBalance) {
      setPayoutError(
        t('wallet:validation.insufficientBalance', {
          available: new Intl.NumberFormat('en-US').format(payoutAvailableBalance),
          currency: selectedPayoutAccount.currencyCode,
        }),
      );
      return;
    }
    const payoutMethod =
      selectedPayoutAccount?.providerCategory === 'MobileEWallet'
        ? 'WalletTransfer'
        : selectedPayoutAccount?.providerCategory === 'RemittanceNetwork'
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
      setShowPayoutModal(false);
      setActiveTab('payouts');
      await loadWorkspace();
    } catch (err) {
      setPayoutError(err instanceof ShipperApiError ? err.message : t('wallet:errors.submitFailed'));
    } finally {
      setSubmittingPayout(false);
    }
  };

  const handleDownloadStatementPdf = async () => {
    try {
      const token = getActiveShipperToken();
      const url = `${getApiBaseUrl()}/api/v1/finance/my-statement/pdf?currencyCode=${encodeURIComponent(displayCurrency)}&lang=${encodeURIComponent(lang)}`;
      const headers: Record<string, string> = {};
      if (token) headers.Authorization = `Bearer ${token}`;
      if (actor.actorUserId) headers['X-Hamoola-Actor-User-Id'] = actor.actorUserId;
      if (actor.ownerAccountId) headers['X-Hamoola-Account-Id'] = actor.ownerAccountId;
      const res = await fetch(url, { method: 'GET', credentials: 'include', headers });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const blob = await res.blob();
      const objUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = objUrl;
      a.download = `hamoola-statement-${displayCurrency}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(objUrl), 5000);
      pushToast('success', t('wallet:toasts.statementPdfDownloaded'));
    } catch {
      pushToast('error', t('wallet:errors.statementPdfFailed'));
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

      <div className="w-full space-y-6">
        {/* Quiet Executive Header — 1 primary CTA, 1 secondary, 1 icon refresh */}
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <h1 className="text-[24px] font-bold tracking-tight text-ink">
              {t('wallet:title')}
            </h1>
            {!walletAccessForbidden && wallets.length > 1 && (
              <div className="flex gap-1 rounded-[10px] border border-line-subtle bg-surface p-0.5">
                {wallets.map((w) => (
                  <button
                    key={w.walletId}
                    type="button"
                    onClick={() => setSelectedCurrency(w.currencyCode)}
                    className={`cursor-pointer rounded-[8px] px-2.5 py-1 text-[11.5px] font-bold transition ${
                      displayCurrency === w.currencyCode
                        ? 'bg-primary text-on-accent'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    {w.currencyCode}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!walletAccessForbidden && (
              <>
                <button
                  type="button"
                  disabled={ledger.length === 0}
                  onClick={() => {
                    const rows = buildCustomerLedgerRows(ledger, lang);
                    downloadShipperCsv(
                      ['Sequence', 'Title', 'Direction', 'Amount', 'Currency', 'CaseReference'],
                      rows.map((r) => [
                        r.ledgerSequence,
                        r.title,
                        r.isInternalTransfer ? 'InternalTransfer' : r.isCredit ? 'Credit' : 'Debit',
                        r.amount,
                        r.currencyCode,
                        r.caseReference ?? '',
                      ]),
                      `hamoola-wallet-ledger-${activeWallet?.currencyCode ?? 'ALL'}-${new Date().toISOString().slice(0, 10)}.csv`,
                    );
                  }}
                  title={lang === 'en' ? 'Export CSV' : 'تصدير CSV'}
                  className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-[10px] border border-line-subtle bg-surface px-3 text-[13px] font-bold text-ink-secondary transition hover:border-line hover:text-ink disabled:opacity-50"
                >
                  <AppIcon name="fileText" size="xs" />
                  <span>CSV</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleDownloadStatementPdf()}
                  title={t('wallet:actions.downloadPdf')}
                  className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-[10px] border border-line-subtle bg-surface px-3 text-[13px] font-bold text-ink-secondary transition hover:border-line hover:text-ink"
                >
                  <AppIcon name="fileText" size="xs" />
                  <span>PDF</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => void loadWorkspace()}
              aria-label={t('wallet:actions.refresh')}
              title={t('wallet:actions.refresh')}
              className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-[10px] border border-line-subtle bg-surface text-ink-secondary transition hover:border-line hover:text-ink"
            >
              <AppIcon name="refresh" size="sm" />
            </button>

            {!walletAccessForbidden && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setFormError(null);
                    setShowTopUpModal(true);
                  }}
                  className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-[10px] border border-line bg-surface px-4 text-[13.5px] font-bold text-ink transition hover:border-primary/50 hover:text-primary-text"
                >
                  <AppIcon name="plus" size="xs" />
                  <span>{t('wallet:actions.newTopUp')}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setPayoutError(null);
                    setShowPayoutModal(true);
                  }}
                  className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-[10px] bg-primary px-4 text-[13.5px] font-bold text-on-accent shadow-xs transition hover:bg-primary-hover"
                >
                  <AppIcon name="wallet" size="xs" />
                  <span>{t('wallet:actions.requestWithdrawal')}</span>
                </button>
              </>
            )}
          </div>
        </header>

        {/* 3 Sleek Fintech Balance Cards (or clean 403 restricted empty state) */}
        {walletAccessForbidden ? (
          <EmptyState
            icon="lock"
            title={t('wallet:securityDeposit.forbiddenTitle')}
            description={t('wallet:securityDeposit.forbiddenDesc')}
          />
        ) : (
        <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <article className="flex flex-col justify-between rounded-[18px] border border-primary-border bg-gradient-to-bl from-primary-soft/50 via-surface to-surface p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[13px] font-semibold text-ink-muted">
                {t('wallet:balances.available')}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-success-border bg-success-soft px-2.5 py-0.5 text-[11px] font-bold text-success-strong">
                <span className="h-1.5 w-1.5 rounded-full bg-success" />
                <span>{t('wallet:balances.walletActive')} · {displayCurrency}</span>
              </span>
            </div>
            {loading ? (
              <div className="mt-4 h-9 w-40 animate-pulse rounded-[10px] bg-surface-muted" />
            ) : (
              <p className="mt-4 text-start text-[28px] font-extrabold tracking-tight text-ink tabular-nums">
                <span dir="ltr">{formatMoney(activeWallet?.availableBalance ?? 0, displayCurrency, lang)}</span>
              </p>
            )}
          </article>

          <article className="flex flex-col justify-between rounded-[18px] border border-line-subtle bg-surface p-5">
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-copper-accent" />
              <span className="text-[13px] font-semibold text-ink-muted">
                {t('wallet:balances.heldEscrow')}
              </span>
            </div>
            {loading ? (
              <div className="mt-4 h-9 w-32 animate-pulse rounded-[10px] bg-surface-muted" />
            ) : (
              <p className="mt-4 text-start text-[26px] font-extrabold tracking-tight text-ink tabular-nums">
                <span dir="ltr">{formatMoney(activeWallet?.heldBalance ?? 0, displayCurrency, lang)}</span>
              </p>
            )}
            <p className="mt-1.5 text-[12px] text-ink-muted">
              {t('wallet:balances.heldSub')}
              {pendingPayoutCount > 0 ? ` • ${t('wallet:balances.heldPendingPayoutsNote', { count: pendingPayoutCount })}` : ''}
            </p>
          </article>

          <article className="flex flex-col justify-between rounded-[18px] border border-line-subtle bg-surface p-5">
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-primary" />
              <span className="text-[13px] font-semibold text-ink-muted">
                {t('wallet:balances.pendingReview')}
              </span>
            </div>
            {loading ? (
              <div className="mt-4 h-9 w-16 animate-pulse rounded-[10px] bg-surface-muted" />
            ) : (
              <p className="mt-4 text-start text-[26px] font-extrabold tracking-tight text-ink tabular-nums">
                <span dir="ltr">{pendingCount}</span>
              </p>
            )}
            <p className="mt-1.5 text-[12px] text-ink-muted">{t('wallet:balances.pendingReviewSub')}</p>
          </article>
        </section>
        )}

        {!walletAccessForbidden && (
          <SecurityDepositCard
            currencyCode={displayCurrency}
            actor={actor}
            refreshVersion={depositRefreshVersion}
            onChanged={() => void loadWorkspace()}
            onToast={(kind, text) => pushToast(kind, text)}
          />
        )}

        {/* Compact My Financial Accounts Mini-Cards Strip (hidden on full 403) */}
        {!walletAccessForbidden && (
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[14px] font-bold text-ink">
              {t('wallet:balances.myAccounts')}
            </h2>
            <Link
              to="/financial-accounts"
              className="inline-flex items-center gap-1 text-[12.5px] font-bold text-primary-text transition hover:underline"
            >
              <span>{t('wallet:actions.manageAccounts')}</span>
            </Link>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {activeAccounts.slice(0, 3).map((acc) => {
              const isVerified = acc.verificationStatus === 'Verified';
              const isPending = acc.verificationStatus === 'PendingVerification';
              return (
                <Link
                  key={acc.userFinancialAccountId}
                  to="/financial-accounts"
                  className="flex flex-col justify-between gap-3 rounded-[14px] border border-line-subtle bg-surface p-3.5 transition hover:border-primary/40"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-[10px] border border-line-subtle bg-logo-plate p-1">
                        <PaymentBrandIcon
                          providerCode={acc.providerCode}
                          logoUrl={acc.providerLogoUrl}
                          alt=""
                          size={28}
                          fallback={<AppIcon name="building" size="xs" />}
                        />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-[13px] font-bold text-ink">
                          {lang === 'ar' ? acc.providerNameAr : acc.providerNameEn}
                        </p>
                        <p dir="ltr" className="truncate text-start font-mono text-[11.5px] text-ink-muted tabular-nums">
                          {acc.accountNumberOrIdentifier}
                        </p>
                      </div>
                    </div>
                    {(acc.isDefaultForPayout || acc.isDefaultForTopup) && (
                      <span className="shrink-0 rounded-full border border-primary-border bg-primary-soft px-2 py-0.5 text-[10px] font-bold text-primary-text">
                        {t('wallet:balances.defaultBadge')}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2 text-[11.5px] font-semibold">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          isVerified ? 'bg-success' : isPending ? 'bg-warning' : 'bg-danger'
                        }`}
                      />
                      <span
                        className={
                          isVerified
                            ? 'text-success-strong'
                            : isPending
                              ? 'text-warning-strong'
                              : 'text-danger-strong'
                        }
                      >
                        {isVerified
                          ? t('wallet:balances.verifiedBadge')
                          : isPending
                            ? t('wallet:balances.pendingBadge')
                            : t('wallet:balances.rejectedBadge')}
                      </span>
                    </div>
                    <span
                      dir="ltr"
                      className="rounded bg-surface-subtle px-1.5 py-0.5 font-mono text-[10.5px] font-bold text-ink-secondary"
                    >
                      {acc.currencyCode}
                    </span>
                  </div>
                </Link>
              );
            })}

            <Link
              to="/financial-accounts"
              className="flex min-h-[88px] flex-col items-center justify-center gap-1 rounded-[14px] border border-dashed border-line bg-surface-subtle/50 p-3.5 text-[13px] font-bold text-ink-muted transition hover:border-primary/50 hover:text-primary-text"
            >
              <span className="inline-flex items-center gap-1.5">
                <AppIcon name="plus" size="xs" />
                <span>{t('wallet:actions.addAccount')}</span>
              </span>
              {activeAccounts.length > 3 && (
                <span className="text-[11px] font-semibold text-primary-text">
                  {t('wallet:actions.moreAccounts', { count: activeAccounts.length - 3 })}
                </span>
              )}
            </Link>
          </div>
        </section>
        )}

        {/* Single Clean Activity Card (Zero double nested dashed boxes) */}
        {!walletAccessForbidden && (
        <section className="overflow-hidden rounded-[18px] border border-line-subtle bg-surface">
          <div className="flex flex-wrap gap-1 border-b border-line-subtle px-5 pt-2">
            {(
              [
                { key: 'ledger', label: t('wallet:tabs.ledger') },
                { key: 'deposit', label: `${t('wallet:tabs.depositLedger')} (${securityDepositRows.length})` },
                { key: 'compensations', label: `${t('wallet:tabs.compensations')} (${receivedCompensations.length})` },
                { key: 'topups', label: `${t('wallet:tabs.topups')} (${filteredTopUps.length})` },
                { key: 'payouts', label: `${t('wallet:tabs.payouts')} (${filteredPayouts.length})` },
              ] as const
            ).map((tab) => {
              const selected = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveTab(tab.key)}
                  className={`inline-flex min-h-[44px] cursor-pointer items-center border-b-2 px-3.5 py-2 text-[13px] font-bold transition ${
                    selected
                      ? 'border-primary text-primary-text'
                      : 'border-transparent text-ink-muted hover:text-ink'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="px-5 py-2">
            {activeTab === 'ledger' &&
              (ledgerLoading ? (
                <div className="py-10 text-center text-[13px] text-ink-muted">
                  {t('wallet:loadingLedger')}
                </div>
              ) : ledgerRows.length === 0 ? (
                <div className="py-8">
                  <EmptyState
                    icon="wallet"
                    title={t('wallet:empty.noLedgerTitle')}
                    description={t('wallet:empty.noLedgerDesc')}
                  />
                </div>
              ) : (
                <div className="divide-y divide-line-subtle">
                  {ledgerRows.map((row) => (
                    <div
                      key={row.id}
                      className="flex flex-wrap items-center justify-between gap-3 py-3.5"
                    >
                      <div className="flex items-center gap-3">
                        <span
                          className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border ${
                            row.tone === 'success'
                              ? 'border-success-border bg-success-soft text-success-strong'
                              : row.tone === 'warning'
                                ? 'border-warning-border bg-warning-soft text-warning-strong'
                                : 'border-line-subtle bg-surface-subtle text-ink-secondary'
                          }`}
                        >
                          <AppIcon name={row.isSecurityDeposit ? 'shieldCheck' : 'wallet'} size="xs" />
                        </span>
                        <div>
                          <p className="text-[13.5px] font-bold text-ink">
                            {row.title}
                          </p>
                          <p className="text-[11.5px] text-ink-muted tabular-nums">
                            {row.subtitle}
                          </p>
                        </div>
                      </div>
                      <span
                        dir="ltr"
                        className={`font-mono text-[14px] font-extrabold tabular-nums ${
                          row.isInternalTransfer
                            ? 'text-ink-secondary'
                            : row.isCredit
                              ? 'text-success-strong'
                              : 'text-ink'
                        }`}
                      >
                        {row.isInternalTransfer ? '⇄ ' : row.isCredit ? '+' : '-'}
                        {formatMoney(row.amount, row.currencyCode, lang)}
                      </span>
                    </div>
                  ))}
                </div>
              ))}

            {activeTab === 'deposit' &&
              (ledgerLoading ? (
                <div className="py-10 text-center text-[13px] text-ink-muted">
                  {t('wallet:loadingLedger')}
                </div>
              ) : securityDepositRows.length === 0 ? (
                <div className="py-8">
                  <EmptyState
                    icon="shieldCheck"
                    title={t('wallet:empty.noDepositLedgerTitle')}
                    description={t('wallet:empty.noDepositLedgerDesc')}
                  />
                </div>
              ) : (
                <div className="divide-y divide-line-subtle">
                  {securityDepositRows.map((row) => (
                    <div
                      key={row.id}
                      className="flex flex-wrap items-center justify-between gap-3 py-3.5"
                    >
                      <div className="flex items-center gap-3">
                        <span
                          className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border ${
                            row.isInternalTransfer
                              ? 'border-line-subtle bg-surface-subtle text-ink-secondary'
                              : row.isCredit
                                ? 'border-success-border bg-success-soft text-success-strong'
                                : 'border-line-subtle bg-surface-subtle text-ink-secondary'
                          }`}
                        >
                          <AppIcon name="shieldCheck" size="xs" />
                        </span>
                        <div>
                          <p className="text-[13.5px] font-bold text-ink">
                            {row.title}
                          </p>
                          <p className="text-[11.5px] text-ink-muted tabular-nums">
                            {row.subtitle}
                          </p>
                        </div>
                      </div>
                      <span
                        dir="ltr"
                        className={`font-mono text-[14px] font-extrabold tabular-nums ${
                          row.isInternalTransfer
                            ? 'text-ink-secondary'
                            : row.isCredit
                              ? 'text-success-strong'
                              : 'text-ink'
                        }`}
                      >
                        {row.isInternalTransfer ? '⇄ ' : row.isCredit ? '+' : '-'}
                        {formatMoney(row.amount, row.currencyCode, lang)}
                      </span>
                    </div>
                  ))}
                </div>
              ))}

            {activeTab === 'compensations' &&
              (ledgerLoading ? (
                <div className="py-10 text-center text-[13px] text-ink-muted">
                  {t('wallet:loadingLedger')}
                </div>
              ) : (
                <div className="space-y-3 py-3">
                  <div className="flex items-start gap-2 rounded-[12px] border border-line-subtle bg-surface-subtle px-3.5 py-2.5 text-[12px] text-ink-secondary">
                    <AppIcon name="info" size="xs" className="mt-0.5 shrink-0 text-primary-text" />
                    <span>{t('wallet:compensations.contractScopeNote')}</span>
                  </div>
                  {receivedCompensations.length === 0 ? (
                    <div className="py-6">
                      <EmptyState
                        icon="scale"
                        title={t('wallet:empty.noCompensationsTitle')}
                        description={t('wallet:empty.noCompensationsDesc')}
                      />
                    </div>
                  ) : (
                    <div className="divide-y divide-line-subtle">
                      {receivedCompensations.map((item) => (
                        <div
                          key={item.id}
                          className="flex flex-wrap items-center justify-between gap-3 py-3.5"
                        >
                          <div className="flex items-center gap-3">
                            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-success-border bg-success-soft text-success-strong">
                              <AppIcon name="checkCircle" size="xs" />
                            </span>
                            <div>
                              <p className="text-[13.5px] font-bold text-ink">
                                {item.caseReference
                                  ? t('wallet:compensations.rowTitleWithRef', { ref: item.caseReference })
                                  : t('wallet:compensations.rowTitle')}
                              </p>
                              <p className="text-[11.5px] text-ink-muted tabular-nums">
                                #{item.ledgerSequence} • {t('wallet:compensations.paidOnlyBadge')}
                              </p>
                            </div>
                          </div>
                          <span dir="ltr" className="font-mono text-[14px] font-extrabold text-success-strong tabular-nums">
                            +{formatMoney(item.amountReceived, item.currencyCode, lang)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}

            {activeTab === 'topups' &&
              (filteredTopUps.length === 0 ? (
                <div className="py-8">
                  <EmptyState
                    icon="wallet"
                    title={t('wallet:empty.noTopUpsTitle')}
                    description={t('wallet:empty.noTopUpsDesc')}
                  />
                </div>
              ) : (
                <div className="divide-y divide-line-subtle">
                  {filteredTopUps.map((req) => (
                    <div key={req.topupRequestId} className="space-y-2 py-3.5">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-[10px] border border-line-subtle bg-logo-plate p-1">
                            <PaymentBrandIcon
                              providerCode={req.providerCode}
                              logoUrl={req.providerLogoUrl}
                              alt={lang === 'ar' ? req.providerNameAr : req.providerNameEn}
                              size={28}
                              fallback={<AppIcon name="wallet" size="xs" />}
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
                        <div className="flex items-center gap-2.5">
                          {req.receiptPreviewUrl && (
                            <button
                              type="button"
                              onClick={() =>
                                void openAuthenticatedReceipt(req.receiptPreviewUrl!)
                              }
                              className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-[8px] border border-line-subtle bg-surface-subtle px-2.5 text-[11.5px] font-bold text-primary-text hover:border-primary"
                            >
                              <AppIcon name="eye" size="xs" />
                              <span>{t('wallet:history.viewReceipt')}</span>
                            </button>
                          )}
                          <StatusBadge
                            label={t(`wallet:statuses.${req.topupStatus}`, { defaultValue: req.topupStatus })}
                            tone={resolveStatusTone(req.topupStatus)}
                          />
                          <span dir="ltr" className="font-mono text-[14px] font-extrabold text-success-strong tabular-nums">
                            +{formatMoney(req.amount, req.currencyCode, lang)}
                          </span>
                        </div>
                      </div>
                      {req.reviewNotes && (req.topupStatus === 'Rejected' || req.topupStatus === 'Failed') && (
                        <p className="rounded-[9px] border border-danger-border bg-danger-soft px-3 py-1.5 text-[12px] font-semibold text-danger-strong">
                          {req.reviewNotes}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              ))}

            {activeTab === 'payouts' &&
              (filteredPayouts.length === 0 ? (
                <div className="py-8">
                  <EmptyState
                    icon="wallet"
                    title={t('wallet:empty.noPayoutsTitle')}
                    description={t('wallet:empty.noPayoutsDesc')}
                  />
                </div>
              ) : (
                <div className="divide-y divide-line-subtle">
                  {filteredPayouts.map((req) => (
                    <div key={req.payoutRequestId} className="space-y-2 py-3.5">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-[10px] border border-line-subtle bg-logo-plate p-1">
                            <PaymentBrandIcon
                              providerCode={req.providerCode}
                              logoUrl={req.providerLogoUrl}
                              alt={lang === 'ar' ? req.providerNameAr : req.providerNameEn}
                              size={28}
                              fallback={<AppIcon name="wallet" size="xs" />}
                            />
                          </span>
                          <div>
                            <p className="text-[13.5px] font-bold text-ink">
                              {lang === 'ar' ? req.providerNameAr : req.providerNameEn}
                            </p>
                            <p className="text-[12px] text-ink-muted">
                              {req.requestCode} • {req.userBeneficiaryFullName}
                              {req.externalPayoutReference && (
                                <>
                                  {' '}• {t('wallet:history.payoutRef')}{' '}
                                  <span dir="ltr" className="font-mono font-semibold text-ink">
                                    {req.externalPayoutReference}
                                  </span>
                                </>
                              )}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2.5">
                          {req.payoutReceiptPreviewUrl && (
                            <button
                              type="button"
                              onClick={() =>
                                void openAuthenticatedReceipt(req.payoutReceiptPreviewUrl!)
                              }
                              className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-[8px] border border-line-subtle bg-surface-subtle px-2.5 text-[11.5px] font-bold text-primary-text hover:border-primary"
                            >
                              <AppIcon name="eye" size="xs" />
                              <span>{t('wallet:history.viewVoucher')}</span>
                            </button>
                          )}
                          <StatusBadge
                            label={t(`wallet:statuses.${req.payoutStatus}`, { defaultValue: req.payoutStatus })}
                            tone={resolveStatusTone(req.payoutStatus)}
                          />
                          <span dir="ltr" className="font-mono text-[14px] font-extrabold text-ink tabular-nums">
                            -{formatMoney(req.requestedAmount, req.currencyCode, lang)}
                          </span>
                        </div>
                      </div>
                      {req.reviewNotes && (req.payoutStatus === 'Rejected' || req.payoutStatus === 'Failed') && (
                        <p className="rounded-[9px] border border-danger-border bg-danger-soft px-3 py-1.5 text-[12px] font-semibold text-danger-strong">
                          {req.reviewNotes}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              ))}
          </div>
        </section>
        )}
      </div>

      {/* Wide Zero-Scroll Centered Modal: Top-Up with Real Receipt Upload & 22-Account Picker */}
      <CenteredModal
        open={showTopUpModal}
        size="2xl"
        title={t('wallet:topupForm.title')}
        subtitle={t('wallet:topupForm.manualBadge')}
        closeAriaLabel={t('wallet:actions.closeAria')}
        onClose={() => setShowTopUpModal(false)}
        footer={
          <div className="flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={() => setShowTopUpModal(false)}
              className="h-10 cursor-pointer rounded-[10px] border border-line bg-surface px-4 text-[13px] font-semibold text-ink-secondary hover:bg-surface-subtle"
            >
              {t('wallet:actions.cancel')}
            </button>
            <button
              type="submit"
              form="shipper-topup-modal-form"
              disabled={submitting || fundingOptions.platformAccounts.length === 0}
              className="h-10 cursor-pointer rounded-[10px] bg-primary px-6 text-[13px] font-bold text-on-accent hover:bg-primary-hover disabled:opacity-50"
            >
              {submitting ? t('wallet:actions.submitting') : t('wallet:actions.submitTopUp')}
            </button>
          </div>
        }
      >
        <form id="shipper-topup-modal-form" onSubmit={handleSubmitTopUp} className="space-y-3">
          {formError && (
            <div role="alert" className="rounded-[10px] border border-danger-border bg-danger-soft px-3.5 py-2 text-[12.5px] font-semibold text-danger-strong">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            {/* Column 1: Hamoula Receiving Account + Amount + Reference + Rich Sender Account */}
            <div className="space-y-3 lg:col-span-7">
              <PlatformAccountPicker
                key={showTopUpModal ? `open-${displayCurrency}` : 'closed'}
                accounts={fundingOptions.platformAccounts}
                providersById={providersById}
                value={selectedPlatformAccountId}
                onChange={setSelectedPlatformAccountId}
                lang={lang}
                preferredCurrency={displayCurrency}
              />

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[12.5px] font-bold text-ink-secondary">
                    {t('wallet:topupForm.amount')}
                  </label>
                  <div dir="ltr" className="relative">
                    <input
                      type="number"
                      min="1"
                      step="any"
                      value={amountInput}
                      onChange={(e) => setAmountInput(e.target.value)}
                      required
                      className="h-10 w-full rounded-[10px] border border-line bg-surface-subtle ps-3 pe-14 text-[13.5px] text-ink tabular-nums"
                    />
                    {selectedTopUpPlatformAccount && (
                      <span className="pointer-events-none absolute inset-y-0 end-3 flex items-center text-[11px] font-bold text-ink-muted">
                        {selectedTopUpPlatformAccount.currencyCode}
                      </span>
                    )}
                  </div>
                  {selectedTopUpPlatformAccount &&
                    formatBoundsHint(
                      topUpBoundsPreview.minAmount,
                      topUpBoundsPreview.maxAmount,
                      selectedTopUpPlatformAccount.currencyCode,
                    ) && (
                      <p className="mt-1 text-[11px] text-ink-muted tabular-nums">
                        {formatBoundsHint(
                          topUpBoundsPreview.minAmount,
                          topUpBoundsPreview.maxAmount,
                          selectedTopUpPlatformAccount.currencyCode,
                        )}
                      </p>
                    )}
                </div>

                <div>
                  <label className="mb-1 block text-[12.5px] font-bold text-ink-secondary">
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
              </div>

              {topupEligibleAccounts.length > 0 && (
                <div>
                  <label className="mb-1 block text-[12.5px] font-bold text-ink-secondary">
                    {t('wallet:topupForm.chooseSenderAccount')}
                  </label>
                  <SearchableSelect
                    value={selectedSenderAccountId}
                    onValueChange={setSelectedSenderAccountId}
                    items={senderSelectItems}
                    className="h-10 w-full rounded-[10px] border border-line bg-surface-subtle px-3 text-[13px] font-semibold text-ink"
                  />
                </div>
              )}
            </div>

            {/* Column 2: Real Receipt Upload & Live Preview + Optional Hints */}
            <div className="flex flex-col justify-between gap-3 lg:col-span-5">
              <div>
                <span className="mb-1.5 block text-[12.5px] font-bold text-ink-secondary">
                  {t('wallet:topupForm.receiptLabel')}
                </span>
                <label className="flex min-h-[172px] cursor-pointer flex-col items-center justify-center gap-2 rounded-[14px] border border-dashed border-line bg-surface-subtle p-3 text-center transition hover:border-primary">
                  {topupReceiptFile?.type.startsWith('image/') && topupReceiptPreview ? (
                    <img
                      src={topupReceiptPreview}
                      alt={t('wallet:topupForm.receiptLabel')}
                      className="max-h-32 w-auto rounded-[8px] border border-line-subtle object-contain"
                    />
                  ) : (
                    <span className="flex h-10 w-10 items-center justify-center rounded-[10px] border border-primary-border bg-primary-soft text-primary-text">
                      <AppIcon name="upload" size="sm" />
                    </span>
                  )}
                  <span className="max-w-full truncate text-[12px] font-bold text-ink">
                    {topupReceiptFile
                      ? `${topupReceiptFile.name} (${t('wallet:topupForm.changeReceipt')})`
                      : t('wallet:topupForm.receiptDropHint')}
                  </span>
                  <input
                    type="file"
                    accept=".png,.jpg,.jpeg,.webp,.pdf"
                    onChange={handleReceiptFilePick}
                    className="sr-only"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 gap-2.5">
                <div>
                  <label className="mb-1 block text-[12px] font-bold text-ink-secondary">
                    {t('wallet:topupForm.senderHint')}
                  </label>
                  <input
                    type="text"
                    value={senderHint}
                    onChange={(e) => setSenderHint(e.target.value)}
                    className="h-9.5 w-full rounded-[10px] border border-line bg-surface-subtle px-3 text-[12.5px] text-ink"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[12px] font-bold text-ink-secondary">
                    {t('wallet:topupForm.notes')}
                  </label>
                  <input
                    type="text"
                    value={userNotes}
                    onChange={(e) => setUserNotes(e.target.value)}
                    className="h-9.5 w-full rounded-[10px] border border-line bg-surface-subtle px-3 text-[12.5px] text-ink"
                  />
                </div>
              </div>
            </div>
          </div>
        </form>
      </CenteredModal>

      {/* Centered Modal: Withdrawal with Live Fee & Net Preview */}
      <CenteredModal
        open={showPayoutModal}
        size="lg"
        title={t('wallet:payoutForm.title')}
        closeAriaLabel={t('wallet:actions.closeAria')}
        onClose={() => setShowPayoutModal(false)}
        footer={
          <div className="flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={() => setShowPayoutModal(false)}
              className="h-10 cursor-pointer rounded-[10px] border border-line bg-surface px-4 text-[13px] font-semibold text-ink-secondary hover:bg-surface-subtle"
            >
              {t('wallet:actions.cancel')}
            </button>
            <button
              type="submit"
              form="shipper-payout-modal-form"
              disabled={
                submittingPayout ||
                verifiedPayoutAccounts.length === 0 ||
                payoutAvailableBalance <= 0
              }
              className="h-10 cursor-pointer rounded-[10px] bg-primary px-5 text-[13px] font-bold text-on-accent hover:bg-primary-hover disabled:opacity-50"
            >
              {submittingPayout ? t('wallet:actions.submitting') : t('wallet:actions.submitWithdrawal')}
            </button>
          </div>
        }
      >
        <form id="shipper-payout-modal-form" onSubmit={handleSubmitPayout} className="space-y-4">
          <p className="rounded-[10px] border border-primary-border bg-primary-soft/40 px-3.5 py-2.5 text-[12.5px] font-semibold text-primary-text">
            {t('wallet:payoutForm.escrowNotice')}
          </p>

          {payoutError && (
            <div role="alert" className="rounded-[10px] border border-danger-border bg-danger-soft px-3.5 py-2.5 text-[13px] font-semibold text-danger-strong">
              {payoutError}
            </div>
          )}

          {verifiedPayoutAccounts.length === 0 ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-line-subtle bg-surface-subtle p-4">
              <p className="text-[13px] text-ink-muted">{t('wallet:payoutForm.noVerifiedAccounts')}</p>
              <Link
                to="/financial-accounts"
                className="inline-flex h-9 items-center rounded-[9px] bg-primary px-3.5 text-[12.5px] font-bold text-on-accent"
              >
                {t('wallet:actions.manageAccounts')}
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
              <div className="space-y-3 md:col-span-7">
                <div>
                  <label className="mb-1.5 block text-[12.5px] font-bold text-ink-secondary">
                    {t('wallet:payoutForm.chooseBeneficiary')}
                  </label>
                  <SearchableSelect
                    value={payoutAccountId}
                    onValueChange={setPayoutAccountId}
                    items={beneficiarySelectItems}
                    className="h-11 w-full rounded-[12px] border border-line bg-surface-subtle px-3 text-[13.5px] font-semibold text-ink"
                  />
                </div>

                {selectedPayoutAccount && (
                  <div className="flex items-center justify-between gap-2 rounded-[10px] border border-line-subtle bg-surface-subtle px-3 py-2 text-[12px]">
                    <span className="font-semibold text-ink-muted">
                      {t('wallet:payoutForm.availableForCurrency')}{' '}
                      <strong dir="ltr" className="font-mono text-ink tabular-nums">
                        {formatMoney(
                          payoutAvailableBalance,
                          selectedPayoutAccount.currencyCode,
                          lang,
                        )}
                      </strong>
                    </span>
                    {payoutAvailableBalance > 0 ? (
                      <button
                        type="button"
                        onClick={() => {
                          setPayoutError(null);
                          setPayoutAmount(String(payoutAvailableBalance));
                        }}
                        className="cursor-pointer font-bold text-primary-text hover:underline"
                      >
                        {t('wallet:payoutForm.withdrawAll')}
                      </button>
                    ) : (
                      <span className="font-semibold text-warning-strong">
                        {t('wallet:validation.noBalanceForCurrency')}
                      </span>
                    )}
                  </div>
                )}

                <div>
                  <label className="mb-1.5 block text-[12.5px] font-bold text-ink-secondary">
                    {t('wallet:payoutForm.amount')}
                  </label>
                  <div dir="ltr" className="relative">
                    <input
                      type="number"
                      min="1"
                      step="any"
                      value={payoutAmount}
                      onChange={(e) => setPayoutAmount(e.target.value)}
                      required
                      className="h-11 w-full rounded-[12px] border border-line bg-surface-subtle ps-3 pe-14 text-[14px] font-semibold text-ink tabular-nums"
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
                      <p className="mt-1 text-[11.5px] text-ink-muted tabular-nums">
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
                <aside className="flex flex-col justify-between rounded-[14px] border border-line-subtle bg-surface-subtle p-4 md:col-span-5">
                  <div className="space-y-2.5">
                    <p className="flex items-center gap-2 text-[12.5px] font-bold text-ink">
                      <AppIcon name="fileText" size="xs" />
                      <span>{t('wallet:feePreview.title')}</span>
                    </p>
                    <div className="rounded-[10px] border border-line-subtle bg-surface px-3 py-2 text-[11.5px]">
                      <p className="truncate font-bold text-ink">
                        {selectedPayoutAccount.accountHolderName}
                      </p>
                      <p dir="ltr" className="text-start font-mono font-semibold text-ink-muted tabular-nums">
                        {selectedPayoutAccount.accountNumberOrIdentifier}
                      </p>
                    </div>
                    <div className="flex items-center justify-between text-[13px]">
                      <span className="text-ink-muted">{t('wallet:feePreview.requestedAmount')}</span>
                      <span dir="ltr" className="font-semibold text-ink tabular-nums">
                        {formatMoney(payoutPreview.amount, selectedPayoutAccount.currencyCode, lang)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[13px]">
                      <span className="text-ink-muted">{t('wallet:feePreview.providerFee')}</span>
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
                            payoutPreview.feeExceedsAmount ? 'text-danger-strong' : 'text-primary-text'
                          }`}
                        >
                          {formatMoney(Math.max(0, payoutPreview.netAmount), selectedPayoutAccount.currencyCode, lang)}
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
        </form>
      </CenteredModal>
    </ShipperShell>
  );
}
