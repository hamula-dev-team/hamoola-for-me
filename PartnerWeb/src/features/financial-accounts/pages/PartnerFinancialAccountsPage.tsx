import { type FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { PartnerApiError } from '../../../shared/api/httpClient.ts';
import { usePartnerSession } from '../../../shared/auth/partnerSessionContext.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { PaymentBrandIcon } from '../../../shared/components/icons/PaymentBrandIcon.tsx';
import { PartnerShell } from '../../../shared/components/layout/PartnerShell.tsx';
import { CenteredModal } from '../../../shared/components/ui/CenteredModal.tsx';
import { EmptyState } from '../../../shared/components/ui/EmptyState.tsx';
import {
  SearchableSelect,
  type SearchableSelectItem,
} from '../../../shared/components/ui/SearchableSelect.tsx';
import { StatusBadge, type StatusBadgeTone } from '../../../shared/components/ui/StatusBadge.tsx';
import { ToastBanner } from '../../../shared/components/ui/ToastBanner.tsx';
import { useToastNotifications } from '../../../shared/hooks/useToastNotifications.ts';
import { useEscapeLayer } from '../../../shared/keyboard/useEscapeLayer.ts';
import { useActiveWorkScope } from '../../../shared/session/sessionManager.ts';
import { partnerWalletApi } from '../../wallet/api/walletApi.ts';
import type {
  FinancialProviderDto,
  UserFinancialAccountDto,
} from '../../wallet/types/wallet.types.ts';

const IDENTIFIER_TYPES = [
  'BankAccountNumber',
  'WalletMobileNumber',
  'AlternativeAlias',
  'CustomerHasibId',
  'RemittanceRecipient',
  'IBAN',
] as const;

const PROOF_DOCUMENT_TYPES = [
  'BankAppScreenshot',
  'BankStatement',
  'BankLetter',
  'DepositSlip',
  'WalletProfileScreenshot',
  'NationalIdMatch',
] as const;

const ALLOWED_PROOF_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'application/pdf',
]);
const MAX_PROOF_BYTES = 5 * 1024 * 1024;

function defaultIdentifierForCategory(category?: string): string {
  switch (category) {
    case 'MobileEWallet':
      return 'WalletMobileNumber';
    case 'RemittanceNetwork':
      return 'RemittanceRecipient';
    default:
      return 'BankAccountNumber';
  }
}

function resolveVerificationTone(status: string): StatusBadgeTone {
  switch (status) {
    case 'Verified':
      return 'success';
    case 'PendingVerification':
      return 'info';
    case 'Rejected':
      return 'danger';
    default:
      return 'neutral';
  }
}

function maskAccountNumber(value: string): string {
  const trimmed = value.trim();
  if (trimmed.length <= 4) return trimmed;
  return `•••• ${trimmed.slice(-4)}`;
}

export function PartnerFinancialAccountsPage() {
  const { t, i18n } = useTranslation(['financialAccounts', 'common']);
  const lang = i18n.language === 'en' ? 'en' : 'ar';
  const { actorUserId, partnerAccountId, actorRole, accountType } = usePartnerSession();

  const [accounts, setAccounts] = useState<UserFinancialAccountDto[]>([]);
  const [providers, setProviders] = useState<FinancialProviderDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [currencyFilter, setCurrencyFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [busyAccountId, setBusyAccountId] = useState<string | null>(null);

  // Add / Edit dialog state
  const [drawerMode, setDrawerMode] = useState<'closed' | 'create' | 'edit'>('closed');
  const [editingAccount, setEditingAccount] = useState<UserFinancialAccountDto | null>(null);
  const [providerId, setProviderId] = useState('');
  const [currencyCode, setCurrencyCode] = useState('YER');
  const [identifierType, setIdentifierType] = useState<string>('BankAccountNumber');
  const [holderName, setHolderName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [aliasName, setAliasName] = useState('');
  const [supportsTopup, setSupportsTopup] = useState(true);
  const [supportsPayout, setSupportsPayout] = useState(true);
  const [isDefaultForTopup, setIsDefaultForTopup] = useState(false);
  const [ownershipRelation, setOwnershipRelation] = useState<'Company' | 'RegisteredOwner'>('RegisteredOwner');
  const [proofDocumentType, setProofDocumentType] = useState<string>('BankAppScreenshot');
  const [proofAttachmentKey, setProofAttachmentKey] = useState<string | null>(null);
  const [uploadingProof, setUploadingProof] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [isFormDirty, setIsFormDirty] = useState(false);
  const [discardConfirmOpen, setDiscardConfirmOpen] = useState(false);

  // Deactivate modal state
  const [deactivateTarget, setDeactivateTarget] = useState<UserFinancialAccountDto | null>(null);
  const [deactivating, setDeactivating] = useState(false);

  useActiveWorkScope(
    drawerMode !== 'closed' || Boolean(deactivateTarget),
    'partner-financial-accounts',
  );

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

  const loadData = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);
    try {
      const [accountList, fundingOptions] = await Promise.all([
        partnerWalletApi.listMyFinancialAccounts(actor, controller.signal),
        partnerWalletApi.getFundingOptions(actor, controller.signal),
      ]);
      if (controller.signal.aborted) return;
      setAccounts(accountList);
      setProviders(fundingOptions.providers);
      if (fundingOptions.providers.length > 0) {
        setProviderId((prev) => prev || fundingOptions.providers[0].providerId);
      }
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') return;
      pushToast(
        'error',
        err instanceof PartnerApiError
          ? err.message
          : t('financialAccounts:errors.loadFailed'),
      );
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, [actor, pushToast, t]);

  useEffect(() => {
    const controller = new AbortController();
    abortRef.current = controller;
    void (async () => {
      try {
        const [accountList, fundingOptions] = await Promise.all([
          partnerWalletApi.listMyFinancialAccounts(actor, controller.signal),
          partnerWalletApi.getFundingOptions(actor, controller.signal),
        ]);
        if (controller.signal.aborted) return;
        setAccounts(accountList);
        setProviders(fundingOptions.providers);
        if (fundingOptions.providers.length > 0) {
          setProviderId((prev) => prev || fundingOptions.providers[0].providerId);
        }
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') return;
        pushToast(
          'error',
          err instanceof PartnerApiError
            ? err.message
            : t('financialAccounts:errors.loadFailed'),
        );
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    })();
    return () => controller.abort();
  }, [actor, pushToast, t]);

  const stats = useMemo(
    () => ({
      total: accounts.length,
      verified: accounts.filter((a) => a.verificationStatus === 'Verified').length,
      pending: accounts.filter((a) => a.verificationStatus === 'PendingVerification').length,
      rejected: accounts.filter((a) => a.verificationStatus === 'Rejected').length,
    }),
    [accounts],
  );

  const currencies = useMemo(
    () => Array.from(new Set(accounts.map((a) => a.currencyCode))),
    [accounts],
  );

  const filteredAccounts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return accounts.filter((acc) => {
      if (currencyFilter !== 'ALL' && acc.currencyCode !== currencyFilter) return false;
      if (statusFilter !== 'ALL' && acc.verificationStatus !== statusFilter) return false;
      if (!q) return true;
      return (
        acc.providerNameAr.toLowerCase().includes(q) ||
        acc.providerNameEn.toLowerCase().includes(q) ||
        (acc.accountAliasName ?? '').toLowerCase().includes(q) ||
        acc.accountHolderName.toLowerCase().includes(q) ||
        acc.accountNumberOrIdentifier.toLowerCase().includes(q)
      );
    });
  }, [accounts, currencyFilter, searchQuery, statusFilter]);

  const selectedProvider = useMemo(
    () => providers.find((p) => p.providerId === providerId) ?? null,
    [providerId, providers],
  );

  const providerItems = useMemo<SearchableSelectItem[]>(
    () =>
      providers.map((prov) => {
        const label = lang === 'ar' ? prov.nameAr : prov.nameEn;
        return {
          value: prov.providerId,
          label,
          subtitle: t(`financialAccounts:categories.${prov.providerCategory}`, {
            defaultValue: prov.providerCategory,
          }),
          keywords: `${prov.providerCode} ${prov.nameAr} ${prov.nameEn}`,
          leading: (
            <span className="flex h-6 w-6 shrink-0 items-center justify-center overflow-hidden rounded-[6px] border border-line-subtle bg-logo-plate p-0.5">
              <PaymentBrandIcon
                providerCode={prov.providerCode}
                logoUrl={prov.logoUrl}
                alt={label}
                size={18}
                fallback={<AppIcon name="wallet" size="xs" />}
              />
            </span>
          ),
        };
      }),
    [lang, providers, t],
  );

  const currencyItems = useMemo<SearchableSelectItem[]>(
    () =>
      (selectedProvider?.supportedCurrencies ?? ['YER', 'SAR', 'USD']).map((cur) => ({
        value: cur,
        label: cur,
      })),
    [selectedProvider],
  );

  const identifierTypeItems = useMemo<SearchableSelectItem[]>(
    () =>
      IDENTIFIER_TYPES.map((type) => ({
        value: type,
        label: t(`financialAccounts:identifierTypes.${type}`),
      })),
    [t],
  );

  const proofDocTypeItems = useMemo<SearchableSelectItem[]>(
    () =>
      PROOF_DOCUMENT_TYPES.map((dt) => ({
        value: dt,
        label: t(`financialAccounts:proofTypes.${dt}`),
      })),
    [t],
  );

  const openCreateDrawer = () => {
    setEditingAccount(null);
    setFormError(null);
    if (providers.length > 0) {
      const first = providers[0];
      setProviderId(first.providerId);
      setCurrencyCode(first.supportedCurrencies[0] ?? 'YER');
      setIdentifierType(defaultIdentifierForCategory(first.providerCategory));
    } else {
      setIdentifierType('BankAccountNumber');
    }
    setHolderName('');
    setAccountNumber('');
    setAliasName('');
    setSupportsTopup(true);
    setSupportsPayout(true);
    setIsDefaultForTopup(accounts.length === 0);
    setOwnershipRelation('RegisteredOwner');
    setProofDocumentType('BankAppScreenshot');
    setProofAttachmentKey(null);
    setIsFormDirty(false);
    setDiscardConfirmOpen(false);
    setDrawerMode('create');
  };

  const openCreateForProvider = (source: UserFinancialAccountDto, nextCurrency: string) => {
    setEditingAccount(null);
    setFormError(null);
    setProviderId(source.financialProviderId);
    setCurrencyCode(nextCurrency);
    setIdentifierType(source.identifierType);
    setHolderName(source.accountHolderName);
    setAccountNumber(
      source.providerCategory === 'MobileEWallet' || source.providerCategory === 'RemittanceNetwork'
        ? source.accountNumberOrIdentifier
        : '',
    );
    setAliasName('');
    setSupportsTopup(source.supportsTopup);
    setSupportsPayout(source.supportsPayout);
    setIsDefaultForTopup(false);
    setOwnershipRelation(source.ownershipRelation ?? 'RegisteredOwner');
    setProofDocumentType(
      source.providerCategory === 'MobileEWallet' ? 'WalletProfileScreenshot' : 'BankAppScreenshot',
    );
    setProofAttachmentKey(null);
    setIsFormDirty(false);
    setDiscardConfirmOpen(false);
    setDrawerMode('create');
  };

  const openEditDrawer = (acc: UserFinancialAccountDto) => {
    setEditingAccount(acc);
    setFormError(null);
    setAliasName(acc.accountAliasName ?? '');
    setSupportsTopup(acc.supportsTopup);
    setSupportsPayout(acc.supportsPayout);
    setOwnershipRelation(acc.ownershipRelation ?? 'RegisteredOwner');
    setProofDocumentType(acc.proofDocumentType ?? 'BankAppScreenshot');
    setProofAttachmentKey(null);
    setIsFormDirty(false);
    setDiscardConfirmOpen(false);
    setDrawerMode('edit');
  };

  const requestCloseDialog = () => {
    if (saving) return;
    if (isFormDirty) {
      setDiscardConfirmOpen(true);
      return;
    }
    setDrawerMode('closed');
  };

  useEscapeLayer({
    active: discardConfirmOpen,
    onDismiss: () => setDiscardConfirmOpen(false),
  });
  useEscapeLayer({
    active: deactivateTarget !== null,
    canDismiss: !deactivating,
    onDismiss: () => setDeactivateTarget(null),
  });

  const handleSaveDrawer = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!supportsTopup && !supportsPayout) {
      setFormError(t('financialAccounts:validation.capabilityRequired'));
      return;
    }

    setSaving(true);
    try {
      if (drawerMode === 'create') {
        if (!providerId) {
          setFormError(t('financialAccounts:validation.providerRequired'));
          return;
        }
        if (!holderName.trim()) {
          setFormError(t('financialAccounts:validation.holderRequired'));
          return;
        }
        if (!accountNumber.trim()) {
          setFormError(t('financialAccounts:validation.numberRequired'));
          return;
        }
        if (identifierType !== 'RemittanceRecipient' && !proofAttachmentKey) {
          setFormError(t('financialAccounts:validation.proofRequired'));
          return;
        }
        await partnerWalletApi.createMyFinancialAccount(
          {
            financialProviderId: providerId,
            currencyCode,
            identifierType,
            accountAliasName: aliasName.trim() || null,
            accountHolderName: holderName.trim(),
            accountNumberOrIdentifier: accountNumber.trim(),
            supportsTopup,
            supportsPayout,
            isDefaultForTopup: supportsTopup && isDefaultForTopup,
            ownershipRelation,
            proofAttachmentKey,
            proofDocumentType: proofAttachmentKey ? proofDocumentType : null,
          },
          actor,
        );
        pushToast('success', t('financialAccounts:toasts.created'));
      } else if (drawerMode === 'edit' && editingAccount) {
        if (
          proofAttachmentKey &&
          (editingAccount.verificationStatus === 'Rejected' ||
            editingAccount.verificationStatus === 'Disabled')
        ) {
          await partnerWalletApi.resubmitMyFinancialAccount(
            editingAccount.userFinancialAccountId,
            {
              ownershipRelation,
              proofAttachmentKey,
              proofDocumentType,
            },
            actor,
          );
        }
        await partnerWalletApi.updateMyFinancialAccount(
          editingAccount.userFinancialAccountId,
          {
            accountAliasName: aliasName.trim() || null,
            supportsTopup,
            supportsPayout,
          },
          actor,
        );
        pushToast('success', t('financialAccounts:toasts.updated'));
      }
      setDrawerMode('closed');
      await loadData();
    } catch (err) {
      setFormError(
        err instanceof PartnerApiError
          ? err.message
          : t('financialAccounts:errors.actionFailed'),
      );
    } finally {
      setSaving(false);
    }
  };

  const handleSetDefault = async (
    acc: UserFinancialAccountDto,
    direction: 'topup' | 'payout',
  ) => {
    setBusyAccountId(acc.userFinancialAccountId);
    try {
      await partnerWalletApi.setMyDefaultFinancialAccount(
        acc.userFinancialAccountId,
        direction === 'topup'
          ? { isDefaultForTopup: true }
          : { isDefaultForPayout: true },
        actor,
      );
      pushToast('success', t('financialAccounts:toasts.defaultUpdated'));
      await loadData();
    } catch (err) {
      pushToast(
        'error',
        err instanceof PartnerApiError
          ? err.message
          : t('financialAccounts:errors.actionFailed'),
      );
    } finally {
      setBusyAccountId(null);
    }
  };

  const handleConfirmDeactivate = async () => {
    if (!deactivateTarget) return;
    setDeactivating(true);
    try {
      await partnerWalletApi.deactivateMyFinancialAccount(
        deactivateTarget.userFinancialAccountId,
        actor,
      );
      pushToast('success', t('financialAccounts:toasts.deactivated'));
      setDeactivateTarget(null);
      await loadData();
    } catch (err) {
      pushToast(
        'error',
        err instanceof PartnerApiError
          ? err.message
          : t('financialAccounts:errors.actionFailed'),
      );
      setDeactivateTarget(null);
    } finally {
      setDeactivating(false);
    }
  };

  const handleCopyNumber = async (num: string) => {
    try {
      await navigator.clipboard.writeText(num);
      pushToast('success', t('financialAccounts:actions.copied'));
    } catch {
      // Ignore clipboard failure silently.
    }
  };

  return (
    <PartnerShell breadcrumb={[t('financialAccounts:title')]}>
      <ToastBanner
        toasts={toasts}
        dismissAriaLabel={t('financialAccounts:actions.cancel')}
        onDismiss={dismissToast}
        onPause={pauseToast}
        onResume={resumeToast}
      />

      <div className="w-full space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-[22px] font-bold text-ink">
              {t('financialAccounts:title')}
            </h1>
            <p className="mt-1 text-[13.5px] text-ink-muted">
              {t('financialAccounts:subtitle')}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/wallet"
              className="inline-flex h-10 items-center gap-2 rounded-[10px] border border-line bg-surface px-3.5 text-[13px] font-semibold text-ink-secondary hover:bg-surface-subtle"
            >
              <AppIcon name="wallet" size="xs" />
              <span>{t('financialAccounts:actions.goToWallet')}</span>
            </Link>
            <button
              type="button"
              onClick={() => void loadData()}
              className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-[10px] border border-line bg-surface px-3.5 text-[13px] font-semibold text-ink-secondary hover:bg-surface-subtle"
            >
              <AppIcon name="refresh" size="xs" />
              <span>{t('financialAccounts:actions.refresh')}</span>
            </button>
            <button
              type="button"
              data-testid="add-financial-account-btn"
              onClick={openCreateDrawer}
              className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-[10px] bg-primary px-4 text-[13px] font-bold text-on-accent hover:bg-primary-hover"
            >
              <AppIcon name="plus" size="xs" />
              <span>{t('financialAccounts:actions.addAccount')}</span>
            </button>
          </div>
        </header>

        {/* KPI Strip */}
        {!loading && accounts.length === 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[16px] border border-warning-border bg-warning-soft px-4 py-3.5">
            <div className="flex items-start gap-2.5">
              <AppIcon name="shieldWarning" size="sm" className="mt-0.5 text-warning-strong" />
              <div>
                <p className="text-[13.5px] font-bold text-warning-strong">
                  {t('financialAccounts:readiness.noAccountTitle')}
                </p>
                <p className="text-[12.5px] text-ink-secondary">
                  {t('financialAccounts:readiness.noAccountDesc')}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={openCreateDrawer}
              className="partner-btn-press h-9 cursor-pointer rounded-[10px] bg-primary px-4 text-[12.5px] font-bold text-on-accent"
            >
              {t('financialAccounts:actions.addAccount')}
            </button>
          </div>
        )}
        {!loading && accounts.length > 0 && stats.verified === 0 && (
          <div className="flex items-start gap-2.5 rounded-[16px] border border-primary-border bg-primary-soft/50 px-4 py-3">
            <AppIcon name="clock" size="sm" className="mt-0.5 text-primary-text" />
            <div>
              <p className="text-[13px] font-bold text-primary-text">
                {t('financialAccounts:readiness.pendingOnlyTitle')}
              </p>
              <p className="text-[12px] text-ink-secondary">
                {t('financialAccounts:readiness.pendingOnlyDesc')}
              </p>
            </div>
          </div>
        )}

        <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { label: t('financialAccounts:stats.total'), value: stats.total, tone: 'text-ink' },
            { label: t('financialAccounts:stats.verified'), value: stats.verified, tone: 'text-success-strong' },
            { label: t('financialAccounts:stats.pending'), value: stats.pending, tone: 'text-primary-text' },
            { label: t('financialAccounts:stats.rejected'), value: stats.rejected, tone: 'text-danger-strong' },
          ].map((item) => (
            <div
              key={item.label}
              className="rounded-[14px] border border-line-subtle bg-surface px-4 py-3.5"
            >
              <p className="text-[12px] font-semibold text-ink-muted">{item.label}</p>
              <p className={`mt-1 text-[22px] font-extrabold tabular-nums ${item.tone}`}>
                {item.value}
              </p>
            </div>
          ))}
        </section>

        {/* Filter Bar */}
        <section className="flex flex-wrap items-center gap-3 rounded-[14px] border border-line-subtle bg-surface p-3.5">
          <div className="flex min-w-[220px] flex-1 items-center gap-2 rounded-[10px] border border-line bg-surface-subtle px-3 py-2">
            <AppIcon name="search" size="xs" className="text-ink-muted" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('financialAccounts:filters.searchPlaceholder')}
              className="w-full bg-transparent text-[13px] text-ink placeholder:text-ink-muted focus:outline-none"
            />
          </div>

          <SearchableSelect
            value={currencyFilter}
            onValueChange={setCurrencyFilter}
            aria-label={t('financialAccounts:filters.allCurrencies')}
            items={[
              { value: 'ALL', label: t('financialAccounts:filters.allCurrencies') },
              ...currencies.map((cur) => ({ value: cur, label: cur })),
            ]}
            className="h-9 rounded-[10px] border border-line bg-surface-subtle px-3 text-[12.5px] font-semibold text-ink"
          />

          <SearchableSelect
            value={statusFilter}
            onValueChange={setStatusFilter}
            aria-label={t('financialAccounts:filters.allStatuses')}
            items={[
              { value: 'ALL', label: t('financialAccounts:filters.allStatuses') },
              { value: 'Verified', label: t('financialAccounts:statuses.Verified') },
              { value: 'PendingVerification', label: t('financialAccounts:statuses.PendingVerification') },
              { value: 'Rejected', label: t('financialAccounts:statuses.Rejected') },
              { value: 'Disabled', label: t('financialAccounts:statuses.Disabled') },
            ]}
            className="h-9 rounded-[10px] border border-line bg-surface-subtle px-3 text-[12.5px] font-semibold text-ink"
          />
        </section>

        {/* Accounts Cards Grid */}
        {loading ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {[1, 2].map((i) => (
              <div
                key={i}
                className="h-52 animate-pulse rounded-[16px] border border-line-subtle bg-surface"
              />
            ))}
          </div>
        ) : filteredAccounts.length === 0 ? (
          <div className="rounded-[16px] border border-line-subtle bg-surface p-8">
            <EmptyState
              icon="wallet"
              title={t('financialAccounts:empty.title')}
              description={t('financialAccounts:empty.desc')}
            />
          </div>
        ) : (
          <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {filteredAccounts.map((acc) => {
              const isRevealed = Boolean(revealedIds[acc.userFinancialAccountId]);
              const isBusy = busyAccountId === acc.userFinancialAccountId;
              const providerName = lang === 'ar' ? acc.providerNameAr : acc.providerNameEn;

              return (
                <article
                  key={acc.userFinancialAccountId}
                  className="flex flex-col justify-between gap-4 rounded-[16px] border border-line-subtle bg-surface p-5 shadow-2xs transition hover:border-primary/40"
                >
                  <div className="space-y-3.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-[12px] border border-line-subtle bg-logo-plate p-1.5">
                          <PaymentBrandIcon
                            providerCode={acc.providerCode}
                            logoUrl={acc.providerLogoUrl}
                            alt={providerName}
                            size={36}
                            fallback={<AppIcon name="wallet" size="md" />}
                          />
                        </span>
                        <div className="min-w-0">
                          <h2 className="truncate text-[15px] font-bold text-ink">
                            {acc.accountAliasName || providerName}
                          </h2>
                          <p className="truncate text-[12px] font-semibold text-ink-muted">
                            {providerName} •{' '}
                            {t(`financialAccounts:categories.${acc.providerCategory}`, {
                              defaultValue: acc.providerCategory,
                            })}
                          </p>
                        </div>
                      </div>

                      <div className="flex shrink-0 flex-col items-end gap-1.5">
                        <StatusBadge
                          label={t(`financialAccounts:statuses.${acc.verificationStatus}`, {
                            defaultValue: acc.verificationStatus,
                          })}
                          tone={resolveVerificationTone(acc.verificationStatus)}
                        />
                        <span
                          dir="ltr"
                          className="rounded-full border border-line bg-surface-subtle px-2.5 py-0.5 text-[11px] font-extrabold text-ink"
                        >
                          {acc.currencyCode}
                        </span>
                      </div>
                    </div>

                    {/* Holder & Masked Identifier Box */}
                    <div className="rounded-[12px] border border-line-subtle bg-surface-subtle p-3">
                      <p className="text-[12.5px] font-bold text-ink">
                        {acc.accountHolderName}
                      </p>
                      <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2">
                        <span
                          dir="ltr"
                          className="font-mono text-[14px] font-extrabold tracking-wide text-primary-text tabular-nums"
                        >
                          {isRevealed
                            ? acc.accountNumberOrIdentifier
                            : maskAccountNumber(acc.accountNumberOrIdentifier)}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              setRevealedIds((prev) => ({
                                ...prev,
                                [acc.userFinancialAccountId]: !isRevealed,
                              }))
                            }
                            aria-label={
                              isRevealed
                                ? t('financialAccounts:actions.hideNumber')
                                : t('financialAccounts:actions.revealNumber')
                            }
                            className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-[8px] border border-line bg-surface px-2 text-[11px] font-semibold text-ink-secondary hover:text-ink"
                          >
                            <AppIcon name={isRevealed ? 'eye-off' : 'eye'} size="xs" />
                            <span>
                              {isRevealed
                                ? t('financialAccounts:actions.hideNumber')
                                : t('financialAccounts:actions.revealNumber')}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleCopyNumber(acc.accountNumberOrIdentifier)}
                            aria-label={t('financialAccounts:actions.copyNumber')}
                            className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-[8px] border border-line bg-surface text-ink-secondary hover:text-ink"
                          >
                            <AppIcon name="file-text" size="xs" />
                          </button>
                        </div>
                      </div>
                      <p className="mt-1 text-[11px] text-ink-muted">
                        {t(`financialAccounts:identifierTypes.${acc.identifierType}`, {
                          defaultValue: acc.identifierType,
                        })}
                      </p>
                    </div>

                    {/* Capabilities & Defaults Badges */}
                    <div className="flex flex-wrap items-center gap-1.5">
                      {acc.supportsTopup && (
                        <span className="rounded-full border border-line-subtle bg-surface-subtle px-2.5 py-0.5 text-[11px] font-semibold text-ink-secondary">
                          {t('financialAccounts:badges.supportsTopup')}
                        </span>
                      )}
                      {acc.supportsPayout && (
                        <span className="rounded-full border border-line-subtle bg-surface-subtle px-2.5 py-0.5 text-[11px] font-semibold text-ink-secondary">
                          {t('financialAccounts:badges.supportsPayout')}
                        </span>
                      )}
                      {acc.isDefaultForTopup && (
                        <span className="rounded-full border border-primary-border bg-primary-soft px-2.5 py-0.5 text-[11px] font-bold text-primary-text">
                          {t('financialAccounts:badges.defaultTopup')}
                        </span>
                      )}
                      {acc.isDefaultForPayout && (
                        <span className="rounded-full border border-success-border bg-success-soft px-2.5 py-0.5 text-[11px] font-bold text-success-strong">
                          {t('financialAccounts:badges.defaultPayout')}
                        </span>
                      )}
                    </div>

                    {acc.verificationStatus === 'Rejected' && acc.rejectionReason && (
                      <div className="rounded-[10px] border border-danger-border bg-danger-soft px-3 py-2 text-[12px] text-danger-strong">
                        <strong>{t('financialAccounts:rejectionLabel')}:</strong>{' '}
                        {acc.rejectionReason}
                      </div>
                    )}
                    {acc.verificationStatus === 'Disabled' && acc.disableReason && (
                      <div className="rounded-[10px] border border-warning-border bg-warning-soft px-3 py-2 text-[12px] text-warning-strong">
                        <strong>{t('financialAccounts:disableLabel')}:</strong>{' '}
                        {acc.disableReason}
                      </div>
                    )}
                  </div>

                  {/* Card Actions */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line-subtle pt-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {(() => {
                        const prov = providers.find((p) => p.providerId === acc.financialProviderId);
                        const existingCurs = new Set(
                          accounts
                            .filter((a) => a.financialProviderId === acc.financialProviderId)
                            .map((a) => a.currencyCode),
                        );
                        const missingCur = prov?.supportedCurrencies.find((c) => !existingCurs.has(c));
                        if (!missingCur) return null;
                        return (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => openCreateForProvider(acc, missingCur)}
                            className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-[8px] border border-dashed border-primary-border bg-surface-subtle px-2.5 text-[11.5px] font-bold text-primary-text hover:bg-primary-soft/50"
                          >
                            <AppIcon name="plus" size="xs" />
                            <span>
                              {t('financialAccounts:actions.addCurrencyForProvider')} ({missingCur})
                            </span>
                          </button>
                        );
                      })()}
                      {acc.supportsTopup && !acc.isDefaultForTopup && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleSetDefault(acc, 'topup')}
                          className="h-8 cursor-pointer rounded-[8px] border border-primary-border bg-primary-soft/50 px-2.5 text-[11.5px] font-bold text-primary-text hover:bg-primary-soft disabled:opacity-50"
                        >
                          {t('financialAccounts:actions.setDefaultTopUp')}
                        </button>
                      )}
                      {acc.supportsPayout &&
                        acc.verificationStatus === 'Verified' &&
                        !acc.isDefaultForPayout && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleSetDefault(acc, 'payout')}
                            className="h-8 cursor-pointer rounded-[8px] border border-success-border bg-success-soft/60 px-2.5 text-[11.5px] font-bold text-success-strong hover:bg-success-soft disabled:opacity-50"
                          >
                            {t('financialAccounts:actions.setDefaultPayout')}
                          </button>
                        )}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => openEditDrawer(acc)}
                        className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-[8px] border border-line bg-surface px-2.5 text-[11.5px] font-semibold text-ink-secondary hover:bg-surface-subtle hover:text-ink"
                      >
                        <AppIcon name="edit" size="xs" />
                        <span>{t('financialAccounts:actions.edit')}</span>
                      </button>
                      <button
                        type="button"
                        disabled={isBusy || accounts.length <= 1}
                        title={accounts.length <= 1 ? t('financialAccounts:minimumOneHint') : undefined}
                        onClick={() => setDeactivateTarget(acc)}
                        className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-[8px] border border-danger-border bg-danger-soft/40 px-2.5 text-[11.5px] font-semibold text-danger-strong hover:bg-danger-soft disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <span>{t('financialAccounts:actions.deactivate')}</span>
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </section>
        )}
      </div>

      {/* Add / Edit Zero-Scroll Centered Dialog */}
      <CenteredModal
        open={drawerMode !== 'closed'}
        size={drawerMode === 'create' ? 'xl' : 'md'}
        title={
          drawerMode === 'create'
            ? t('financialAccounts:drawer.addTitle')
            : t('financialAccounts:drawer.editTitle')
        }
        closeAriaLabel={t('financialAccounts:actions.cancel')}
        onClose={requestCloseDialog}
        footer={
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={requestCloseDialog}
              className="partner-btn-press h-10 cursor-pointer rounded-[10px] border border-line bg-surface px-4 text-[13px] font-semibold text-ink-secondary"
            >
              {t('financialAccounts:actions.cancel')}
            </button>
            <button
              type="submit"
              form="partner-financial-account-form"
              disabled={saving}
              className="partner-btn-press h-10 cursor-pointer rounded-[10px] bg-primary px-6 text-[13px] font-bold text-on-accent hover:bg-primary-hover disabled:opacity-50"
            >
              {saving
                ? t('financialAccounts:actions.saving')
                : drawerMode === 'create'
                  ? t('financialAccounts:actions.save')
                  : t('financialAccounts:actions.saveChanges')}
            </button>
          </div>
        }
      >
        <form
          id="partner-financial-account-form"
          onSubmit={handleSaveDrawer}
          onChange={() => setIsFormDirty(true)}
          className="space-y-4"
        >
          {formError && (
            <div className="rounded-[10px] border border-danger-border bg-danger-soft px-3.5 py-2.5 text-[13px] font-semibold text-danger-strong">
              {formError}
            </div>
          )}

          {drawerMode === 'edit' && editingAccount ? (
            <div className="space-y-2 rounded-[12px] border border-primary-border bg-primary-soft/40 p-3.5 text-[12.5px] text-ink-secondary">
              <p className="font-bold text-ink">
                {lang === 'ar'
                  ? editingAccount.providerNameAr
                  : editingAccount.providerNameEn}{' '}
                ({editingAccount.currencyCode}) —{' '}
                <span dir="ltr" className="font-mono">
                  {maskAccountNumber(editingAccount.accountNumberOrIdentifier)}
                </span>
              </p>
              <p>{t('financialAccounts:drawer.immutableNote')}</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-[12.5px] font-bold text-ink-secondary">
                  {t('financialAccounts:drawer.provider')}
                </label>
                <SearchableSelect
                  value={providerId}
                  onValueChange={(nextId) => {
                    setProviderId(nextId);
                    setIsFormDirty(true);
                    const nextProv = providers.find((p) => p.providerId === nextId);
                    if (nextProv) {
                      setIdentifierType(defaultIdentifierForCategory(nextProv.providerCategory));
                      if (
                        nextProv.supportedCurrencies.length > 0 &&
                        !nextProv.supportedCurrencies.includes(currencyCode)
                      ) {
                        setCurrencyCode(nextProv.supportedCurrencies[0]);
                      }
                    }
                  }}
                  items={providerItems}
                  aria-label={t('financialAccounts:drawer.provider')}
                  className="h-10 w-full rounded-[10px] border border-line bg-surface-subtle px-3 text-[13px] font-semibold text-ink"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-[12.5px] font-bold text-ink-secondary">
                  {t('financialAccounts:drawer.currency')}
                </label>
                <SearchableSelect
                  value={currencyCode}
                  onValueChange={(value) => {
                    setCurrencyCode(value);
                    setIsFormDirty(true);
                  }}
                  items={currencyItems}
                  aria-label={t('financialAccounts:drawer.currency')}
                  className="h-10 w-full rounded-[10px] border border-line bg-surface-subtle px-3 text-[13px] font-semibold text-ink"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-[12.5px] font-bold text-ink-secondary">
                  {t('financialAccounts:drawer.identifierType')}
                </label>
                <SearchableSelect
                  value={identifierType}
                  onValueChange={(value) => {
                    setIdentifierType(value);
                    setIsFormDirty(true);
                  }}
                  items={identifierTypeItems}
                  aria-label={t('financialAccounts:drawer.identifierType')}
                  className="h-10 w-full rounded-[10px] border border-line bg-surface-subtle px-3 text-[13px] font-semibold text-ink"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-[12.5px] font-bold text-ink-secondary">
                  {t('financialAccounts:drawer.accountNumber')}
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={accountNumber}
                  onChange={(e) => setAccountNumber(e.target.value)}
                  required
                  className="h-10 w-full rounded-[10px] border border-line bg-surface-subtle px-3 font-mono text-[13px] text-ink"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-[12.5px] font-bold text-ink-secondary">
                  {t('financialAccounts:drawer.holderName')}
                </label>
                <input
                  type="text"
                  value={holderName}
                  onChange={(e) => setHolderName(e.target.value)}
                  required
                  className="h-10 w-full rounded-[10px] border border-line bg-surface-subtle px-3 text-[13px] text-ink"
                />
                {identifierType === 'RemittanceRecipient' && (
                  <p className="mt-1 text-[11.5px] text-primary-text">
                    {t('financialAccounts:drawer.holderNameRemittanceHint')}
                  </p>
                )}
              </div>

              <div>
                <label className="mb-1.5 block text-[12.5px] font-bold text-ink-secondary">
                  {t('financialAccounts:drawer.aliasName')}
                </label>
                <input
                  type="text"
                  value={aliasName}
                  onChange={(e) => setAliasName(e.target.value)}
                  placeholder={t('financialAccounts:drawer.aliasPlaceholder')}
                  className="h-10 w-full rounded-[10px] border border-line bg-surface-subtle px-3 text-[13px] text-ink"
                />
              </div>

              <div className="md:col-span-2">
                <p className="mb-1.5 text-[12.5px] font-bold text-ink-secondary">
                  {t('financialAccounts:drawer.ownershipLabel')}
                </p>
                <div className="grid grid-cols-2 gap-2.5">
                  {(['Company', 'RegisteredOwner'] as const).map((rel) => (
                    <button
                      key={rel}
                      type="button"
                      onClick={() => {
                        setOwnershipRelation(rel);
                        setIsFormDirty(true);
                      }}
                      className={`h-9 cursor-pointer rounded-[10px] border text-[12.5px] font-bold transition ${
                        ownershipRelation === rel
                          ? 'border-primary bg-primary-soft text-primary-text'
                          : 'border-line-subtle bg-surface-subtle text-ink-secondary'
                      }`}
                    >
                      {t(
                        rel === 'Company'
                          ? 'financialAccounts:drawer.ownershipCompany'
                          : 'financialAccounts:drawer.ownershipOwner',
                      )}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {drawerMode === 'edit' && (
            <div>
              <label className="mb-1.5 block text-[12.5px] font-bold text-ink-secondary">
                {t('financialAccounts:drawer.aliasName')}
              </label>
              <input
                type="text"
                value={aliasName}
                onChange={(e) => setAliasName(e.target.value)}
                placeholder={t('financialAccounts:drawer.aliasPlaceholder')}
                className="h-10 w-full rounded-[10px] border border-line bg-surface-subtle px-3 text-[13px] text-ink"
              />
            </div>
          )}

          {(drawerMode === 'create' ||
            editingAccount?.verificationStatus === 'Rejected' ||
            editingAccount?.verificationStatus === 'Disabled') && (
            <div className="grid grid-cols-1 items-center gap-3 rounded-[12px] border border-primary-border/60 bg-primary-soft/20 p-3.5 md:grid-cols-12">
              <div className="md:col-span-5">
                <p className="text-[12.5px] font-bold text-ink">
                  {t('financialAccounts:drawer.proofSectionTitle')}
                </p>
                <p className="mt-0.5 text-[11.5px] text-ink-secondary">
                  {identifierType === 'RemittanceRecipient'
                    ? t('financialAccounts:drawer.proofRemittanceHint')
                    : t('financialAccounts:drawer.proofUploadHint')}
                </p>
              </div>
              <div className="md:col-span-4">
                <SearchableSelect
                  value={proofDocumentType}
                  onValueChange={(value) => {
                    setProofDocumentType(value);
                    setIsFormDirty(true);
                  }}
                  items={proofDocTypeItems}
                  aria-label={t('financialAccounts:drawer.proofDocType')}
                  className="h-9 w-full rounded-[10px] border border-line bg-surface px-3 text-[12.5px] font-semibold text-ink"
                />
              </div>
              <div className="flex flex-wrap items-center justify-end gap-2 md:col-span-3">
                <label className="inline-flex h-9 w-full cursor-pointer items-center justify-center gap-1.5 rounded-[10px] border border-line bg-surface px-3 text-[12px] font-semibold text-ink hover:border-primary/50">
                  <AppIcon name="fileText" size="xs" />
                  <span>
                    {uploadingProof
                      ? t('financialAccounts:drawer.proofUploading')
                      : proofAttachmentKey
                        ? t('financialAccounts:drawer.proofUploaded')
                        : t('financialAccounts:drawer.proofFileLabel')}
                  </span>
                  <input
                    type="file"
                    accept=".png,.jpg,.jpeg,.webp,.pdf"
                    className="hidden"
                    disabled={uploadingProof}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (!file) return;
                      if (!ALLOWED_PROOF_TYPES.has(file.type)) {
                        setFormError(t('financialAccounts:validation.invalidProofType'));
                        return;
                      }
                      if (file.size <= 0 || file.size > MAX_PROOF_BYTES) {
                        setFormError(t('financialAccounts:validation.invalidProofSize'));
                        return;
                      }
                      setUploadingProof(true);
                      setFormError(null);
                      void partnerWalletApi
                        .uploadMyAccountProof(file, actor)
                        .then((res) => {
                          setProofAttachmentKey(res.proofAttachmentKey);
                          setIsFormDirty(true);
                        })
                        .catch((err) => {
                          setFormError(
                            err instanceof PartnerApiError
                              ? err.message
                              : t('financialAccounts:errors.actionFailed'),
                          );
                        })
                        .finally(() => setUploadingProof(false));
                    }}
                  />
                </label>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-line-subtle bg-surface-subtle px-4 py-3">
            <span className="text-[12.5px] font-bold text-ink">
              {t('financialAccounts:drawer.capabilities')}
            </span>
            <div className="flex flex-wrap items-center gap-5">
              <label className="flex cursor-pointer items-center gap-2 text-[13px] font-semibold text-ink-body">
                <input
                  type="checkbox"
                  checked={supportsTopup}
                  onChange={(e) => setSupportsTopup(e.target.checked)}
                  className="h-4 w-4 accent-primary"
                />
                <span>{t('financialAccounts:drawer.supportsTopup')}</span>
              </label>
              <label className="flex cursor-pointer items-center gap-2 text-[13px] font-semibold text-ink-body">
                <input
                  type="checkbox"
                  checked={supportsPayout}
                  onChange={(e) => setSupportsPayout(e.target.checked)}
                  className="h-4 w-4 accent-primary"
                />
                <span>{t('financialAccounts:drawer.supportsPayout')}</span>
              </label>
              {drawerMode === 'create' && supportsTopup && (
                <label className="flex cursor-pointer items-center gap-2 text-[12.5px] font-semibold text-primary-text">
                  <input
                    type="checkbox"
                    checked={isDefaultForTopup}
                    onChange={(e) => setIsDefaultForTopup(e.target.checked)}
                    className="h-4 w-4 accent-primary"
                  />
                  <span>{t('financialAccounts:drawer.setDefaultTopup')}</span>
                </label>
              )}
            </div>
          </div>
        </form>
      </CenteredModal>

      {/* Unsaved Changes Confirmation Modal */}
      {discardConfirmOpen && (
        <div
          className="partner-backdrop-in fixed inset-0 z-[60] flex items-center justify-center bg-scrim p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          onClick={() => setDiscardConfirmOpen(false)}
        >
          <div
            className="partner-modal-panel w-full max-w-md rounded-[16px] border border-warning-border bg-surface p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-[16px] font-bold text-ink">
              {t('common:unsavedChanges.title')}
            </h3>
            <p className="mt-2 text-[13.5px] text-ink-secondary">
              {t('common:unsavedChanges.description')}
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => setDiscardConfirmOpen(false)}
                className="partner-btn-press h-10 cursor-pointer rounded-[10px] border border-line bg-surface px-4 text-[13px] font-semibold text-ink-secondary"
              >
                {t('common:unsavedChanges.keepEditing')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setDiscardConfirmOpen(false);
                  setIsFormDirty(false);
                  setDrawerMode('closed');
                }}
                className="partner-btn-press h-10 cursor-pointer rounded-[10px] bg-warning px-4 text-[13px] font-bold text-on-accent hover:opacity-90"
              >
                {t('common:unsavedChanges.discard')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Deactivate Confirmation Modal */}
      {deactivateTarget && (
        <div
          className="partner-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-scrim p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          onClick={() => !deactivating && setDeactivateTarget(null)}
        >
          <div
            className="partner-modal-panel w-full max-w-md rounded-[16px] border border-line-subtle bg-surface p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-[16px] font-bold text-ink">
              {t('financialAccounts:confirmDeactivate.title')}
            </h3>
            <p className="mt-2 text-[13.5px] text-ink-secondary">
              {t('financialAccounts:confirmDeactivate.message')}
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                disabled={deactivating}
                onClick={() => setDeactivateTarget(null)}
                className="partner-btn-press h-10 cursor-pointer rounded-[10px] border border-line bg-surface px-4 text-[13px] font-semibold text-ink-secondary"
              >
                {t('financialAccounts:actions.cancel')}
              </button>
              <button
                type="button"
                disabled={deactivating}
                onClick={() => void handleConfirmDeactivate()}
                className="partner-btn-press h-10 cursor-pointer rounded-[10px] bg-danger px-4 text-[13px] font-bold text-on-accent hover:bg-danger-hover disabled:opacity-50"
              >
                {t('financialAccounts:confirmDeactivate.confirmLabel')}
              </button>
            </div>
          </div>
        </div>
      )}
    </PartnerShell>
  );
}
