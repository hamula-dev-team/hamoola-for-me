import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { CatalogApiError } from '../../../shared/api/httpClient.ts';
import { useAdminSession } from '../../../shared/auth/adminSessionContext.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { AdminShell } from '../../../shared/components/layout/AdminShell.tsx';
import { CenteredModal } from '../../../shared/components/ui/CenteredModal.tsx';
import { EmptyState } from '../../../shared/components/ui/EmptyState.tsx';
import { FilterChips } from '../../../shared/components/ui/FilterChips.tsx';
import { KpiCard } from '../../../shared/components/ui/KpiCard.tsx';
import {
  StatusBadge,
  type StatusBadgeTone,
} from '../../../shared/components/ui/StatusBadge.tsx';
import { ToastBanner } from '../../../shared/components/ui/ToastBanner.tsx';
import { useToastNotifications } from '../../../shared/hooks/useToastNotifications.ts';
import { formatOwnerRoleLabel } from '../../finance-user-accounts/utils/formatOwnerRole.ts';
import { securityDepositApi } from '../api/securityDepositApi.ts';
import type {
  SecurityDepositCaseDto,
  SecurityDepositCaseStatus,
  SecurityDepositDecisionType,
  SecurityDepositEnforcementMode,
  SecurityDepositPolicyDto,
  SecurityDepositRoleCode,
  SecurityDepositUserOverrideDto,
} from '../types/securityDeposit.types.ts';

type TabKey = 'cases' | 'policies' | 'overrides';

const ROLES: SecurityDepositRoleCode[] = [
  'IndividualShipper',
  'CommercialShipper',
  'IndependentDriver',
  'TransportPartner',
];

const MODES: SecurityDepositEnforcementMode[] = [
  'Exempt',
  'OptionalBadge',
  'FixedRequired',
  'ProgressiveReserve',
];

const CURRENCIES = ['YER', 'SAR', 'USD'] as const;

function resolveCaseTone(status: SecurityDepositCaseStatus): StatusBadgeTone {
  switch (status) {
    case 'Released':
      return 'success';
    case 'Settled':
      return 'info';
    case 'PendingSuperAdminApproval':
      return 'warning';
    case 'LockedForReview':
      return 'danger';
    case 'Cancelled':
      return 'neutral';
  }
}

function fmtAmount(amount: number | null | undefined, currency: string): string {
  if (amount == null) return '—';
  const digits = currency === 'YER' ? 0 : 2;
  return `${amount.toLocaleString('en-US', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })} ${currency}`;
}

/** AdminWeb page for managing operational security deposits (dispute collateral), policies, and per-user overrides. */
export function SecurityDepositsPage() {
  const { t } = useTranslation(['securityDeposits', 'userAccounts', 'common']);
  const { role } = useAdminSession();
  const isSuperAdmin = role === 'SuperAdmin';
  const [searchParams] = useSearchParams();

  const [tab, setTab] = useState<TabKey>('cases');
  const [currencyFilter, setCurrencyFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [reloadNonce, setReloadNonce] = useState(0);

  const [cases, setCases] = useState<SecurityDepositCaseDto[]>([]);
  const [policies, setPolicies] = useState<SecurityDepositPolicyDto[]>([]);
  const [overrides, setOverrides] = useState<SecurityDepositUserOverrideDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  // Lock modal
  const [lockOpen, setLockOpen] = useState(false);
  const [lockViolatorId, setLockViolatorId] = useState(
    searchParams.get('ownerAccountId') ?? '',
  );
  const [lockViolatorRole, setLockViolatorRole] = useState<string>('');
  const [lockHarmedId, setLockHarmedId] = useState('');
  const [lockLoadCode, setLockLoadCode] = useState('');
  const [lockCurrency, setLockCurrency] = useState<string>('YER');
  const [lockAmount, setLockAmount] = useState('');
  const [lockReason, setLockReason] = useState('');
  const [lockEvidence, setLockEvidence] = useState('');
  const [lockError, setLockError] = useState<string | null>(null);

  // Adjudicate modal
  const [activeCase, setActiveCase] = useState<SecurityDepositCaseDto | null>(null);
  const [decisionType, setDecisionType] =
    useState<SecurityDepositDecisionType>('Release');
  const [compAmount, setCompAmount] = useState('0');
  const [penaltyAmount, setPenaltyAmount] = useState('0');
  const [harmedOverrideId, setHarmedOverrideId] = useState('');
  const [decisionReason, setDecisionReason] = useState('');
  const [decisionEvidence, setDecisionEvidence] = useState('');
  const [adjError, setAdjError] = useState<string | null>(null);

  // Policy modal
  const [policyOpen, setPolicyOpen] = useState(false);
  const [polRole, setPolRole] = useState<SecurityDepositRoleCode>('CommercialShipper');
  const [polCurrency, setPolCurrency] = useState<string>('YER');
  const [polMode, setPolMode] = useState<SecurityDepositEnforcementMode>('FixedRequired');
  const [polRequired, setPolRequired] = useState('');
  const [polRate, setPolRate] = useState('');
  const [polGrace, setPolGrace] = useState('72');
  const [polCooldown, setPolCooldown] = useState('48');
  const [polThreshold, setPolThreshold] = useState('0');
  const [polReason, setPolReason] = useState('');
  const [polError, setPolError] = useState<string | null>(null);

  // Override modal
  const [overrideOpen, setOverrideOpen] = useState(false);
  const [ovOwnerId, setOvOwnerId] = useState('');
  const [ovCurrency, setOvCurrency] = useState<string>('YER');
  const [ovMode, setOvMode] = useState<string>('');
  const [ovRequired, setOvRequired] = useState('');
  const [ovRate, setOvRate] = useState('');
  const [ovGrace, setOvGrace] = useState('');
  const [ovCooldown, setOvCooldown] = useState('');
  const [ovThreshold, setOvThreshold] = useState('');
  const [ovReason, setOvReason] = useState('');
  const [ovError, setOvError] = useState<string | null>(null);

  const { toasts, pushToast, dismissToast, pauseToast, resumeToast } =
    useToastNotifications();

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;

    async function load() {
      setLoading(true);
      const [cRes, pRes, oRes] = await Promise.allSettled([
        securityDepositApi.listCases(
          { status: statusFilter || undefined, currencyCode: currencyFilter },
          controller.signal,
        ),
        securityDepositApi.listPolicies(false, currencyFilter, controller.signal),
        securityDepositApi.listOverrides(false, undefined, controller.signal),
      ]);
      if (cancelled) return;
      if (cRes.status === 'fulfilled') setCases(cRes.value.data);
      if (pRes.status === 'fulfilled') setPolicies(pRes.value);
      if (oRes.status === 'fulfilled') setOverrides(oRes.value);
      setLoading(false);
    }

    void load();
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [currencyFilter, statusFilter, reloadNonce]);

  const reload = () => setReloadNonce((n) => n + 1);

  const extractError = (err: unknown): string => {
    if (err instanceof CatalogApiError && err.message) return err.message;
    return t('common:errors.unknown');
  };

  const openCasesCount = cases.filter(
    (c) =>
      c.caseStatus === 'LockedForReview' ||
      c.caseStatus === 'PendingSuperAdminApproval',
  ).length;
  const pendingApprovalsCount = cases.filter(
    (c) => c.caseStatus === 'PendingSuperAdminApproval',
  ).length;

  const openAdjudicateModal = (c: SecurityDepositCaseDto) => {
    setActiveCase(c);
    setDecisionType(c.decisionType ?? 'Release');
    setCompAmount(String(c.compensationAmount || 0));
    setPenaltyAmount(String(c.penaltyAmount || 0));
    setHarmedOverrideId(c.harmedOwnerAccountId ?? '');
    setDecisionReason(c.decisionReason ?? '');
    setDecisionEvidence(c.evidenceRef ?? '');
    setAdjError(null);
  };

  const handleLockSubmit = async () => {
    setBusy(true);
    setLockError(null);
    try {
      await securityDepositApi.lockCase({
        violatorOwnerAccountId: lockViolatorId.trim(),
        violatorRoleCode: lockViolatorRole || null,
        harmedOwnerAccountId: lockHarmedId.trim() || null,
        loadCode: lockLoadCode.trim() || null,
        currencyCode: lockCurrency,
        amount: Number(lockAmount),
        reason: lockReason.trim(),
        evidenceRef: lockEvidence.trim() || null,
      });
      setLockOpen(false);
      setLockAmount('');
      setLockReason('');
      setLockEvidence('');
      pushToast('success', t('securityDeposits:toasts.caseLocked'));
      reload();
    } catch (err) {
      setLockError(extractError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleAdjudicateSubmit = async () => {
    if (!activeCase) return;
    setBusy(true);
    setAdjError(null);
    try {
      const updated = await securityDepositApi.adjudicateCase(activeCase.caseId, {
        concurrencyVersion: activeCase.concurrencyVersion,
        decisionType,
        compensationAmount:
          decisionType === 'CompensateCounterparty' || decisionType === 'Split'
            ? Number(compAmount)
            : 0,
        penaltyAmount:
          decisionType === 'PlatformPenalty' || decisionType === 'Split'
            ? Number(penaltyAmount)
            : 0,
        harmedOwnerAccountId: harmedOverrideId.trim() || null,
        decisionReason: decisionReason.trim(),
        evidenceRef: decisionEvidence.trim() || null,
      });
      setActiveCase(null);
      pushToast(
        'success',
        updated.caseStatus === 'PendingSuperAdminApproval'
          ? t('securityDeposits:toasts.proposalSubmitted')
          : t('securityDeposits:toasts.caseSettled'),
      );
      reload();
    } catch (err) {
      setAdjError(extractError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleReturnProposal = async () => {
    if (!activeCase) return;
    setBusy(true);
    setAdjError(null);
    try {
      await securityDepositApi.rejectProposal(activeCase.caseId, {
        concurrencyVersion: activeCase.concurrencyVersion,
        reason: decisionReason.trim() || 'Returned for further evidence review',
      });
      setActiveCase(null);
      pushToast('info', t('securityDeposits:toasts.proposalReturned'));
      reload();
    } catch (err) {
      setAdjError(extractError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleCancelCase = async () => {
    if (!activeCase) return;
    setBusy(true);
    setAdjError(null);
    try {
      await securityDepositApi.cancelCase(activeCase.caseId, {
        concurrencyVersion: activeCase.concurrencyVersion,
        reason: decisionReason.trim() || 'Case cancelled by administrator',
      });
      setActiveCase(null);
      pushToast('info', t('securityDeposits:toasts.caseCancelled'));
      reload();
    } catch (err) {
      setAdjError(extractError(err));
    } finally {
      setBusy(false);
    }
  };

  const handlePublishPolicy = async () => {
    setBusy(true);
    setPolError(null);
    try {
      await securityDepositApi.publishPolicy({
        actorRoleCode: polRole,
        currencyCode: polCurrency,
        enforcementMode: polMode,
        requiredAmount: polRequired.trim() ? Number(polRequired) : null,
        reserveRatePerSettlement: polRate.trim() ? Number(polRate) : null,
        replenishGraceHours: polGrace.trim() ? Number(polGrace) : null,
        cooldownReleaseHours: polCooldown.trim() ? Number(polCooldown) : null,
        slashMakerCheckerThreshold: Number(polThreshold || 0),
        auditReason: polReason.trim(),
      });
      setPolicyOpen(false);
      setPolReason('');
      pushToast('success', t('securityDeposits:toasts.policyPublished'));
      reload();
    } catch (err) {
      setPolError(extractError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleUpsertOverride = async () => {
    setBusy(true);
    setOvError(null);
    try {
      await securityDepositApi.upsertOverride({
        ownerAccountId: ovOwnerId.trim(),
        currencyCode: ovCurrency,
        enforcementMode: (ovMode || null) as SecurityDepositEnforcementMode | null,
        requiredAmount: ovRequired.trim() ? Number(ovRequired) : null,
        reserveRatePerSettlement: ovRate.trim() ? Number(ovRate) : null,
        replenishGraceHours: ovGrace.trim() ? Number(ovGrace) : null,
        cooldownReleaseHours: ovCooldown.trim() ? Number(ovCooldown) : null,
        slashMakerCheckerThreshold: ovThreshold.trim()
          ? Number(ovThreshold)
          : null,
        reason: ovReason.trim(),
      });
      setOverrideOpen(false);
      setOvReason('');
      pushToast('success', t('securityDeposits:toasts.overrideSaved'));
      reload();
    } catch (err) {
      setOvError(extractError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleDeactivateOverride = async (ov: SecurityDepositUserOverrideDto) => {
    setBusy(true);
    try {
      await securityDepositApi.deactivateOverride(ov.overrideId, {
        concurrencyVersion: ov.concurrencyVersion,
        reason: 'Deactivated by SuperAdmin from Security Deposits screen',
      });
      pushToast('info', t('securityDeposits:toasts.overrideDeactivated'));
      reload();
    } catch (err) {
      pushToast('error', extractError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AdminShell
      breadcrumb={[
        t('common:nav.groups.finance'),
        t('securityDeposits:title'),
      ]}
      allowedRoles={['SuperAdmin', 'FinanceAdmin']}
    >
      <div className="space-y-5">
        {/* Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-[22px] font-bold tracking-tight text-ink sm:text-[24px]">
              {t('securityDeposits:title')}
            </h1>
            <p className="mt-1 text-[13px] text-ink-muted">
              {t('securityDeposits:subtitle')}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={reload}
              className="admin-btn-press inline-flex h-10 cursor-pointer items-center gap-2 rounded-[10px] border border-line bg-surface px-3.5 text-[13px] font-semibold text-ink-body hover:bg-surface-subtle"
            >
              <AppIcon name="refresh" size="xs" />
              <span>{t('common:actions.refresh')}</span>
            </button>

            {tab === 'cases' && (
              <button
                type="button"
                onClick={() => {
                  setLockError(null);
                  setLockOpen(true);
                }}
                className="admin-btn-press inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-[10px] bg-primary px-4 text-[13px] font-bold text-on-accent hover:bg-primary-hover"
              >
                <AppIcon name="lock" size="xs" />
                <span>{t('securityDeposits:actions.lockNew')}</span>
              </button>
            )}
            {tab === 'policies' && isSuperAdmin && (
              <button
                type="button"
                onClick={() => {
                  setPolError(null);
                  setPolicyOpen(true);
                }}
                className="admin-btn-press inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-[10px] bg-primary px-4 text-[13px] font-bold text-on-accent hover:bg-primary-hover"
              >
                <AppIcon name="plus" size="xs" />
                <span>{t('securityDeposits:actions.publishPolicy')}</span>
              </button>
            )}
            {tab === 'overrides' && isSuperAdmin && (
              <button
                type="button"
                onClick={() => {
                  setOvError(null);
                  setOverrideOpen(true);
                }}
                className="admin-btn-press inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-[10px] bg-primary px-4 text-[13px] font-bold text-on-accent hover:bg-primary-hover"
              >
                <AppIcon name="plus" size="xs" />
                <span>{t('securityDeposits:actions.addOverride')}</span>
              </button>
            )}
          </div>
        </div>

        {/* KPIs */}
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <KpiCard
            icon="lock"
            label={t('securityDeposits:kpi.openCases')}
            value={String(openCasesCount)}
            subtitle={t('securityDeposits:tabs.cases')}
            tone={openCasesCount > 0 ? 'copper' : 'default'}
          />
          <KpiCard
            icon="shieldWarning"
            label={t('securityDeposits:kpi.pendingApprovals')}
            value={String(pendingApprovalsCount)}
            subtitle={t('securityDeposits:hints.noThreshold')}
            tone={pendingApprovalsCount > 0 ? 'amber' : 'default'}
          />
          <KpiCard
            icon="shieldCheck"
            label={t('securityDeposits:kpi.activePolicies')}
            value={String(policies.length)}
            subtitle={t('securityDeposits:tabs.policies')}
            tone="indigo"
          />
          <KpiCard
            icon="users"
            label={t('securityDeposits:kpi.activeOverrides')}
            value={String(overrides.length)}
            subtitle={t('securityDeposits:tabs.overrides')}
            tone={overrides.length > 0 ? 'emerald' : 'default'}
          />
        </section>

        {/* Tabs & Currency Filter */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line-subtle pb-3">
          <div role="tablist" className="flex flex-wrap items-center gap-2">
            {(['cases', 'policies', 'overrides'] as const).map((key) => {
              const active = tab === key;
              return (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setTab(key)}
                  className={`cursor-pointer rounded-[10px] px-4 py-2 text-[13px] font-bold transition ${
                    active
                      ? 'bg-primary text-on-accent'
                      : 'border border-line-subtle bg-surface text-ink-secondary hover:text-ink'
                  }`}
                >
                  {t(`securityDeposits:tabs.${key}`)}
                </button>
              );
            })}
          </div>

          <FilterChips
            ariaLabel={t('securityDeposits:columns.currency')}
            value={currencyFilter}
            onChange={setCurrencyFilter}
            options={[
              { value: 'ALL', label: t('common:actions.all', { defaultValue: 'الكل' }) },
              ...CURRENCIES.map((c) => ({ value: c, label: c })),
            ]}
          />
        </div>

        {/* Cases Tab */}
        {tab === 'cases' && (
          <div className="space-y-3">
            <FilterChips
              ariaLabel={t('securityDeposits:columns.status')}
              value={statusFilter}
              onChange={setStatusFilter}
              options={[
                { value: '', label: t('common:actions.all', { defaultValue: 'الكل' }) },
                { value: 'LockedForReview', label: t('securityDeposits:caseStatuses.LockedForReview') },
                { value: 'PendingSuperAdminApproval', label: t('securityDeposits:caseStatuses.PendingSuperAdminApproval') },
                { value: 'Settled', label: t('securityDeposits:caseStatuses.Settled') },
                { value: 'Released', label: t('securityDeposits:caseStatuses.Released') },
              ]}
            />

            {loading ? (
              <div className="admin-surface-card h-44 animate-pulse rounded-[16px] border border-line-subtle bg-surface" />
            ) : cases.length === 0 ? (
              <EmptyState
                icon="shieldCheck"
                title={t('securityDeposits:empty.noCasesTitle')}
                description={t('securityDeposits:empty.noCasesDesc')}
              />
            ) : (
              <div className="admin-table-shell">
                <div className="overflow-x-auto">
                  <table className="admin-data-table w-full min-w-[980px]">
                    <thead>
                      <tr>
                        <th>{t('securityDeposits:columns.caseRef')}</th>
                        <th>{t('securityDeposits:columns.violator')}</th>
                        <th>{t('securityDeposits:columns.locked')}</th>
                        <th>{t('securityDeposits:columns.compensation')}</th>
                        <th>{t('securityDeposits:columns.penalty')}</th>
                        <th>{t('securityDeposits:columns.shortfall')}</th>
                        <th>{t('securityDeposits:columns.status')}</th>
                        <th>{t('securityDeposits:columns.actions')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {cases.map((c) => {
                        const actionable =
                          c.caseStatus === 'LockedForReview' ||
                          c.caseStatus === 'PendingSuperAdminApproval';
                        return (
                          <tr key={c.caseId}>
                            <td dir="ltr" className="font-mono text-[12px] font-bold text-ink">
                              {c.caseReference}
                            </td>
                            <td>
                              <div className="font-bold text-ink">{c.violatorDisplayName}</div>
                              {c.violatorRoleLabel && (
                                <div className="text-[11px] text-ink-muted">
                                  {formatOwnerRoleLabel(c.violatorRoleLabel, t)}
                                </div>
                              )}
                            </td>
                            <td dir="ltr" className="font-mono font-bold tabular-nums">
                              {fmtAmount(c.lockedAmount, c.currencyCode)}
                            </td>
                            <td dir="ltr" className="font-mono tabular-nums">
                              {fmtAmount(c.compensationAmount, c.currencyCode)}
                            </td>
                            <td dir="ltr" className="font-mono tabular-nums">
                              {fmtAmount(c.penaltyAmount, c.currencyCode)}
                            </td>
                            <td
                              dir="ltr"
                              className={`font-mono font-bold tabular-nums ${
                                c.shortfallAmount > 0 ? 'text-danger-strong' : 'text-ink-muted'
                              }`}
                            >
                              {fmtAmount(c.shortfallAmount, c.currencyCode)}
                            </td>
                            <td>
                              <StatusBadge
                                label={t(`securityDeposits:caseStatuses.${c.caseStatus}`)}
                                tone={resolveCaseTone(c.caseStatus)}
                              />
                            </td>
                            <td>
                              {actionable && !c.isSelfOwnedCase ? (
                                <button
                                  type="button"
                                  onClick={() => openAdjudicateModal(c)}
                                  className="admin-btn-press inline-flex h-8 cursor-pointer items-center gap-1 rounded-[8px] bg-primary px-3 text-[11.5px] font-bold text-on-accent"
                                >
                                  {t('securityDeposits:actions.adjudicate')}
                                </button>
                              ) : (
                                <span className="text-[12px] text-ink-muted">—</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Policies Tab */}
        {tab === 'policies' && (
          policies.length === 0 && !loading ? (
            <EmptyState
              icon="shieldWarning"
              title={t('securityDeposits:empty.noPoliciesTitle')}
              description={t('securityDeposits:empty.noPoliciesDesc')}
            />
          ) : (
            <div className="admin-table-shell">
              <div className="overflow-x-auto">
                <table className="admin-data-table w-full min-w-[920px]">
                  <thead>
                    <tr>
                      <th>{t('securityDeposits:columns.role')}</th>
                      <th>{t('securityDeposits:columns.currency')}</th>
                      <th>{t('securityDeposits:columns.mode')}</th>
                      <th>{t('securityDeposits:columns.requiredAmount')}</th>
                      <th>{t('securityDeposits:columns.reserveRate')}</th>
                      <th>{t('securityDeposits:columns.graceHours')}</th>
                      <th>{t('securityDeposits:columns.cooldownHours')}</th>
                      <th>{t('securityDeposits:columns.threshold')}</th>
                      <th>{t('securityDeposits:columns.version')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {policies.map((p) => (
                      <tr key={p.policyId}>
                        <td className="font-bold text-ink">
                          {t(`securityDeposits:roles.${p.actorRoleCode}`)}
                        </td>
                        <td dir="ltr" className="font-mono font-bold">
                          {p.currencyCode}
                        </td>
                        <td>
                          <StatusBadge
                            label={t(`securityDeposits:modes.${p.enforcementMode}`)}
                            tone={p.enforcementMode === 'Exempt' ? 'neutral' : 'info'}
                          />
                        </td>
                        <td dir="ltr" className="font-mono tabular-nums">
                          {fmtAmount(p.requiredAmount, p.currencyCode)}
                        </td>
                        <td dir="ltr" className="font-mono tabular-nums">
                          {p.reserveRatePerSettlement != null
                            ? `${(p.reserveRatePerSettlement * 100).toFixed(1)}%`
                            : '—'}
                        </td>
                        <td>
                          {p.replenishGraceHours != null
                            ? t('securityDeposits:hints.hoursSuffix', { hours: p.replenishGraceHours })
                            : '—'}
                        </td>
                        <td>
                          {p.cooldownReleaseHours != null
                            ? t('securityDeposits:hints.hoursSuffix', { hours: p.cooldownReleaseHours })
                            : '—'}
                        </td>
                        <td dir="ltr" className="font-mono tabular-nums">
                          {p.slashMakerCheckerThreshold > 0
                            ? fmtAmount(p.slashMakerCheckerThreshold, p.currencyCode)
                            : t('securityDeposits:hints.noThreshold')}
                        </td>
                        <td dir="ltr" className="font-mono font-bold">
                          v{p.policyVersion}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )
        )}

        {/* Overrides Tab */}
        {tab === 'overrides' && (
          overrides.length === 0 && !loading ? (
            <EmptyState
              icon="users"
              title={t('securityDeposits:empty.noOverridesTitle')}
              description={t('securityDeposits:empty.noOverridesDesc')}
            />
          ) : (
            <div className="admin-table-shell">
              <div className="overflow-x-auto">
                <table className="admin-data-table w-full min-w-[920px]">
                  <thead>
                    <tr>
                      <th>{t('securityDeposits:columns.violator')}</th>
                      <th>{t('securityDeposits:columns.currency')}</th>
                      <th>{t('securityDeposits:columns.mode')}</th>
                      <th>{t('securityDeposits:columns.requiredAmount')}</th>
                      <th>{t('securityDeposits:columns.graceHours')}</th>
                      <th>{t('securityDeposits:columns.threshold')}</th>
                      <th>{t('securityDeposits:columns.reason')}</th>
                      <th>{t('securityDeposits:columns.actions')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {overrides.map((o) => (
                      <tr key={o.overrideId}>
                        <td className="font-bold text-ink">{o.ownerDisplayName}</td>
                        <td dir="ltr" className="font-mono font-bold">
                          {o.currencyCode}
                        </td>
                        <td>
                          {o.enforcementMode
                            ? t(`securityDeposits:modes.${o.enforcementMode}`)
                            : t('securityDeposits:hints.inherited')}
                        </td>
                        <td dir="ltr" className="font-mono tabular-nums">
                          {o.requiredAmount != null
                            ? fmtAmount(o.requiredAmount, o.currencyCode)
                            : t('securityDeposits:hints.inherited')}
                        </td>
                        <td>
                          {o.replenishGraceHours != null
                            ? t('securityDeposits:hints.hoursSuffix', { hours: o.replenishGraceHours })
                            : t('securityDeposits:hints.inherited')}
                        </td>
                        <td dir="ltr" className="font-mono tabular-nums">
                          {o.slashMakerCheckerThreshold != null
                            ? fmtAmount(o.slashMakerCheckerThreshold, o.currencyCode)
                            : t('securityDeposits:hints.inherited')}
                        </td>
                        <td className="max-w-[220px] truncate">{o.reason}</td>
                        <td>
                          {isSuperAdmin ? (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleDeactivateOverride(o)}
                              className="admin-btn-press inline-flex h-8 cursor-pointer items-center rounded-[8px] border border-danger-border bg-danger-subtle px-2.5 text-[11.5px] font-bold text-danger-strong disabled:opacity-50"
                            >
                              {t('securityDeposits:actions.deactivate')}
                            </button>
                          ) : (
                            '—'
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )
        )}
      </div>

      {/* Lock Collateral Modal (Zero Scroll 2-Col) */}
      <CenteredModal
        open={lockOpen}
        size="lg"
        title={t('securityDeposits:actions.lockNew')}
        closeAriaLabel={t('common:actions.close')}
        onClose={() => setLockOpen(false)}
        footer={
          <div className="flex items-center justify-center gap-2.5">
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleLockSubmit()}
              className="admin-btn-press inline-flex h-10 cursor-pointer items-center rounded-[10px] bg-primary px-5 text-[13px] font-bold text-on-accent disabled:opacity-50"
            >
              {t('securityDeposits:actions.save')}
            </button>
            <button
              type="button"
              onClick={() => setLockOpen(false)}
              className="inline-flex h-10 cursor-pointer items-center rounded-[10px] border border-line bg-surface px-4 text-[13px] font-semibold text-ink-body"
            >
              {t('securityDeposits:actions.cancel')}
            </button>
          </div>
        }
      >
        <div className="space-y-3">
          {lockError && (
            <div role="alert" className="rounded-[10px] border border-danger-border bg-danger-subtle px-3 py-2 text-[12.5px] font-semibold text-danger-strong">
              {lockError}
            </div>
          )}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[12px] font-bold text-ink">
                {t('securityDeposits:form.violatorAccountId')}
              </label>
              <input
                dir="ltr"
                value={lockViolatorId}
                onChange={(e) => setLockViolatorId(e.target.value)}
                className="admin-input h-10 px-3 font-mono text-[12.5px]"
              />
            </div>
            <div>
              <label className="mb-1 block text-[12px] font-bold text-ink">
                {t('securityDeposits:form.role')}
              </label>
              <select
                value={lockViolatorRole}
                onChange={(e) => setLockViolatorRole(e.target.value)}
                className="admin-input h-10 px-3 text-[12.5px]"
              >
                <option value="">{t('securityDeposits:hints.inherited')}</option>
                {ROLES.map((r) => (
                  <option key={r} value={r}>
                    {t(`securityDeposits:roles.${r}`)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[12px] font-bold text-ink">
                {t('securityDeposits:form.currency')}
              </label>
              <select
                value={lockCurrency}
                onChange={(e) => setLockCurrency(e.target.value)}
                className="admin-input h-10 px-3 text-[12.5px]"
              >
                {CURRENCIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[12px] font-bold text-ink">
                {t('securityDeposits:form.amount')}
              </label>
              <input
                type="number"
                min="1"
                dir="ltr"
                value={lockAmount}
                onChange={(e) => setLockAmount(e.target.value)}
                className="admin-input h-10 px-3 font-mono text-[12.5px]"
              />
            </div>
            <div>
              <label className="mb-1 block text-[12px] font-bold text-ink">
                {t('securityDeposits:form.harmedAccountId')}
              </label>
              <input
                dir="ltr"
                value={lockHarmedId}
                onChange={(e) => setLockHarmedId(e.target.value)}
                className="admin-input h-10 px-3 font-mono text-[12.5px]"
              />
            </div>
            <div>
              <label className="mb-1 block text-[12px] font-bold text-ink">
                {t('securityDeposits:form.loadCode')}
              </label>
              <input
                dir="ltr"
                value={lockLoadCode}
                onChange={(e) => setLockLoadCode(e.target.value)}
                className="admin-input h-10 px-3 font-mono text-[12.5px]"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-[12px] font-bold text-ink">
                {t('securityDeposits:form.evidenceRef')}
              </label>
              <input
                dir="ltr"
                value={lockEvidence}
                onChange={(e) => setLockEvidence(e.target.value)}
                className="admin-input h-10 px-3 font-mono text-[12.5px]"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-[12px] font-bold text-ink">
                {t('securityDeposits:form.reason')}
              </label>
              <textarea
                rows={2}
                value={lockReason}
                onChange={(e) => setLockReason(e.target.value)}
                className="admin-input resize-none px-3 py-2 text-[12.5px]"
              />
            </div>
          </div>
        </div>
      </CenteredModal>

      {/* Adjudicate Case Modal */}
      <CenteredModal
        open={Boolean(activeCase)}
        size="lg"
        title={
          activeCase
            ? `${t('securityDeposits:actions.adjudicate')} — ${activeCase.caseReference}`
            : ''
        }
        subtitle={
          activeCase
            ? `${activeCase.violatorDisplayName} • ${fmtAmount(activeCase.lockedAmount, activeCase.currencyCode)}`
            : undefined
        }
        closeAriaLabel={t('common:actions.close')}
        onClose={() => setActiveCase(null)}
        footer={
          activeCase ? (
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleAdjudicateSubmit()}
                className="admin-btn-press inline-flex h-10 cursor-pointer items-center rounded-[10px] bg-primary px-5 text-[13px] font-bold text-on-accent disabled:opacity-50"
              >
                {t('securityDeposits:actions.save')}
              </button>
              {isSuperAdmin && activeCase.caseStatus === 'PendingSuperAdminApproval' && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleReturnProposal()}
                  className="inline-flex h-10 cursor-pointer items-center rounded-[10px] border border-warning-border bg-warning-soft px-4 text-[13px] font-bold text-warning-strong"
                >
                  {t('securityDeposits:actions.returnToReview')}
                </button>
              )}
              {isSuperAdmin && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleCancelCase()}
                  className="inline-flex h-10 cursor-pointer items-center rounded-[10px] border border-danger-border bg-danger-subtle px-4 text-[13px] font-bold text-danger-strong"
                >
                  {t('securityDeposits:actions.cancelCase')}
                </button>
              )}
              <button
                type="button"
                onClick={() => setActiveCase(null)}
                className="inline-flex h-10 cursor-pointer items-center rounded-[10px] border border-line bg-surface px-4 text-[13px] font-semibold text-ink-body"
              >
                {t('securityDeposits:actions.cancel')}
              </button>
            </div>
          ) : undefined
        }
      >
        {activeCase && (
          <div className="space-y-3">
            {adjError && (
              <div role="alert" className="rounded-[10px] border border-danger-border bg-danger-subtle px-3 py-2 text-[12.5px] font-semibold text-danger-strong">
                {adjError}
              </div>
            )}
            <p className="rounded-[10px] border border-line-subtle bg-surface-subtle px-3 py-2 text-[12px] text-ink-secondary">
              {t('securityDeposits:hints.makerCheckerNote')}
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-[12px] font-bold text-ink">
                  {t('securityDeposits:form.decisionType')}
                </label>
                <select
                  value={decisionType}
                  onChange={(e) =>
                    setDecisionType(e.target.value as SecurityDepositDecisionType)
                  }
                  className="admin-input h-10 px-3 text-[12.5px]"
                >
                  {(['Release', 'CompensateCounterparty', 'PlatformPenalty', 'Split'] as const).map(
                    (dt) => (
                      <option key={dt} value={dt}>
                        {t(`securityDeposits:decisions.${dt}`)}
                      </option>
                    ),
                  )}
                </select>
              </div>
              {(decisionType === 'CompensateCounterparty' || decisionType === 'Split') && (
                <>
                  <div>
                    <label className="mb-1 block text-[12px] font-bold text-ink">
                      {t('securityDeposits:form.compensationAmount')}
                    </label>
                    <input
                      type="number"
                      min="0"
                      dir="ltr"
                      value={compAmount}
                      onChange={(e) => setCompAmount(e.target.value)}
                      className="admin-input h-10 px-3 font-mono text-[12.5px]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[12px] font-bold text-ink">
                      {t('securityDeposits:form.harmedAccountId')}
                    </label>
                    <input
                      dir="ltr"
                      value={harmedOverrideId}
                      onChange={(e) => setHarmedOverrideId(e.target.value)}
                      className="admin-input h-10 px-3 font-mono text-[12.5px]"
                    />
                  </div>
                </>
              )}
              {(decisionType === 'PlatformPenalty' || decisionType === 'Split') && (
                <div>
                  <label className="mb-1 block text-[12px] font-bold text-ink">
                    {t('securityDeposits:form.penaltyAmount')}
                  </label>
                  <input
                    type="number"
                    min="0"
                    dir="ltr"
                    value={penaltyAmount}
                    onChange={(e) => setPenaltyAmount(e.target.value)}
                    className="admin-input h-10 px-3 font-mono text-[12.5px]"
                  />
                </div>
              )}
              <div className="sm:col-span-2">
                <label className="mb-1 block text-[12px] font-bold text-ink">
                  {t('securityDeposits:form.evidenceRef')}
                </label>
                <input
                  dir="ltr"
                  value={decisionEvidence}
                  onChange={(e) => setDecisionEvidence(e.target.value)}
                  className="admin-input h-10 px-3 font-mono text-[12.5px]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-[12px] font-bold text-ink">
                  {t('securityDeposits:form.reason')}
                </label>
                <textarea
                  rows={2}
                  value={decisionReason}
                  onChange={(e) => setDecisionReason(e.target.value)}
                  className="admin-input resize-none px-3 py-2 text-[12.5px]"
                />
              </div>
            </div>
          </div>
        )}
      </CenteredModal>

      {/* Publish Policy Modal */}
      <CenteredModal
        open={policyOpen}
        size="lg"
        title={t('securityDeposits:actions.publishPolicy')}
        closeAriaLabel={t('common:actions.close')}
        onClose={() => setPolicyOpen(false)}
        footer={
          <div className="flex items-center justify-center gap-2.5">
            <button
              type="button"
              disabled={busy}
              onClick={() => void handlePublishPolicy()}
              className="admin-btn-press inline-flex h-10 cursor-pointer items-center rounded-[10px] bg-primary px-5 text-[13px] font-bold text-on-accent disabled:opacity-50"
            >
              {t('securityDeposits:actions.save')}
            </button>
            <button
              type="button"
              onClick={() => setPolicyOpen(false)}
              className="inline-flex h-10 cursor-pointer items-center rounded-[10px] border border-line bg-surface px-4 text-[13px] font-semibold text-ink-body"
            >
              {t('securityDeposits:actions.cancel')}
            </button>
          </div>
        }
      >
        <div className="space-y-3">
          {polError && (
            <div role="alert" className="rounded-[10px] border border-danger-border bg-danger-subtle px-3 py-2 text-[12.5px] font-semibold text-danger-strong">
              {polError}
            </div>
          )}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[12px] font-bold text-ink">{t('securityDeposits:form.role')}</label>
              <select value={polRole} onChange={(e) => setPolRole(e.target.value as SecurityDepositRoleCode)} className="admin-input h-10 px-3 text-[12.5px]">
                {ROLES.map((r) => <option key={r} value={r}>{t(`securityDeposits:roles.${r}`)}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[12px] font-bold text-ink">{t('securityDeposits:form.currency')}</label>
              <select value={polCurrency} onChange={(e) => setPolCurrency(e.target.value)} className="admin-input h-10 px-3 text-[12.5px]">
                {CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[12px] font-bold text-ink">{t('securityDeposits:form.mode')}</label>
              <select value={polMode} onChange={(e) => setPolMode(e.target.value as SecurityDepositEnforcementMode)} className="admin-input h-10 px-3 text-[12.5px]">
                {MODES.map((m) => <option key={m} value={m}>{t(`securityDeposits:modes.${m}`)}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[12px] font-bold text-ink">{t('securityDeposits:form.requiredAmount')}</label>
              <input type="number" min="0" dir="ltr" value={polRequired} onChange={(e) => setPolRequired(e.target.value)} className="admin-input h-10 px-3 font-mono text-[12.5px]" />
            </div>
            {polMode === 'ProgressiveReserve' && (
              <div>
                <label className="mb-1 block text-[12px] font-bold text-ink">{t('securityDeposits:form.reserveRate')}</label>
                <input type="number" min="0.01" max="1" step="0.01" dir="ltr" value={polRate} onChange={(e) => setPolRate(e.target.value)} className="admin-input h-10 px-3 font-mono text-[12.5px]" />
              </div>
            )}
            <div>
              <label className="mb-1 block text-[12px] font-bold text-ink">{t('securityDeposits:form.graceHours')}</label>
              <input type="number" min="0" dir="ltr" value={polGrace} onChange={(e) => setPolGrace(e.target.value)} className="admin-input h-10 px-3 font-mono text-[12.5px]" />
            </div>
            <div>
              <label className="mb-1 block text-[12px] font-bold text-ink">{t('securityDeposits:form.cooldownHours')}</label>
              <input type="number" min="0" dir="ltr" value={polCooldown} onChange={(e) => setPolCooldown(e.target.value)} className="admin-input h-10 px-3 font-mono text-[12.5px]" />
            </div>
            <div>
              <label className="mb-1 block text-[12px] font-bold text-ink">{t('securityDeposits:form.threshold')}</label>
              <input type="number" min="0" dir="ltr" value={polThreshold} onChange={(e) => setPolThreshold(e.target.value)} className="admin-input h-10 px-3 font-mono text-[12.5px]" />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-[12px] font-bold text-ink">{t('securityDeposits:form.reason')}</label>
              <textarea rows={2} value={polReason} onChange={(e) => setPolReason(e.target.value)} className="admin-input resize-none px-3 py-2 text-[12.5px]" />
            </div>
          </div>
        </div>
      </CenteredModal>

      {/* Upsert Override Modal */}
      <CenteredModal
        open={overrideOpen}
        size="lg"
        title={t('securityDeposits:actions.addOverride')}
        closeAriaLabel={t('common:actions.close')}
        onClose={() => setOverrideOpen(false)}
        footer={
          <div className="flex items-center justify-center gap-2.5">
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleUpsertOverride()}
              className="admin-btn-press inline-flex h-10 cursor-pointer items-center rounded-[10px] bg-primary px-5 text-[13px] font-bold text-on-accent disabled:opacity-50"
            >
              {t('securityDeposits:actions.save')}
            </button>
            <button
              type="button"
              onClick={() => setOverrideOpen(false)}
              className="inline-flex h-10 cursor-pointer items-center rounded-[10px] border border-line bg-surface px-4 text-[13px] font-semibold text-ink-body"
            >
              {t('securityDeposits:actions.cancel')}
            </button>
          </div>
        }
      >
        <div className="space-y-3">
          {ovError && (
            <div role="alert" className="rounded-[10px] border border-danger-border bg-danger-subtle px-3 py-2 text-[12.5px] font-semibold text-danger-strong">
              {ovError}
            </div>
          )}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[12px] font-bold text-ink">{t('securityDeposits:form.violatorAccountId')}</label>
              <input dir="ltr" value={ovOwnerId} onChange={(e) => setOvOwnerId(e.target.value)} className="admin-input h-10 px-3 font-mono text-[12.5px]" />
            </div>
            <div>
              <label className="mb-1 block text-[12px] font-bold text-ink">{t('securityDeposits:form.currency')}</label>
              <select value={ovCurrency} onChange={(e) => setOvCurrency(e.target.value)} className="admin-input h-10 px-3 text-[12.5px]">
                {CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[12px] font-bold text-ink">{t('securityDeposits:form.mode')}</label>
              <select value={ovMode} onChange={(e) => setOvMode(e.target.value)} className="admin-input h-10 px-3 text-[12.5px]">
                <option value="">{t('securityDeposits:form.inheritPlaceholder')}</option>
                {MODES.map((m) => <option key={m} value={m}>{t(`securityDeposits:modes.${m}`)}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[12px] font-bold text-ink">{t('securityDeposits:form.requiredAmount')}</label>
              <input type="number" min="0" dir="ltr" placeholder={t('securityDeposits:form.inheritPlaceholder')} value={ovRequired} onChange={(e) => setOvRequired(e.target.value)} className="admin-input h-10 px-3 font-mono text-[12.5px]" />
            </div>
            <div>
              <label className="mb-1 block text-[12px] font-bold text-ink">{t('securityDeposits:form.graceHours')}</label>
              <input type="number" min="0" dir="ltr" placeholder={t('securityDeposits:form.inheritPlaceholder')} value={ovGrace} onChange={(e) => setOvGrace(e.target.value)} className="admin-input h-10 px-3 font-mono text-[12.5px]" />
            </div>
            <div>
              <label className="mb-1 block text-[12px] font-bold text-ink">{t('securityDeposits:form.cooldownHours')}</label>
              <input type="number" min="0" dir="ltr" placeholder={t('securityDeposits:form.inheritPlaceholder')} value={ovCooldown} onChange={(e) => setOvCooldown(e.target.value)} className="admin-input h-10 px-3 font-mono text-[12.5px]" />
            </div>
            <div>
              <label className="mb-1 block text-[12px] font-bold text-ink">{t('securityDeposits:form.threshold')}</label>
              <input type="number" min="0" dir="ltr" placeholder={t('securityDeposits:form.inheritPlaceholder')} value={ovThreshold} onChange={(e) => setOvThreshold(e.target.value)} className="admin-input h-10 px-3 font-mono text-[12.5px]" />
            </div>
            <div>
              <label className="mb-1 block text-[12px] font-bold text-ink">{t('securityDeposits:form.reserveRate')}</label>
              <input type="number" min="0.01" max="1" step="0.01" dir="ltr" placeholder={t('securityDeposits:form.inheritPlaceholder')} value={ovRate} onChange={(e) => setOvRate(e.target.value)} className="admin-input h-10 px-3 font-mono text-[12.5px]" />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-[12px] font-bold text-ink">{t('securityDeposits:form.reason')}</label>
              <textarea rows={2} value={ovReason} onChange={(e) => setOvReason(e.target.value)} className="admin-input resize-none px-3 py-2 text-[12.5px]" />
            </div>
          </div>
        </div>
      </CenteredModal>

      <ToastBanner
        toasts={toasts}
        dismissAriaLabel={t('common:actions.close')}
        onDismiss={dismissToast}
        onPause={pauseToast}
        onResume={resumeToast}
      />
    </AdminShell>
  );
}
