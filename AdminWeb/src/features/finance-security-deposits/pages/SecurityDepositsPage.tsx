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
import { ReadinessBanner } from '../components/ReadinessBanner.tsx';
import { ResolveUncoveredReviewModal } from '../components/ResolveUncoveredReviewModal.tsx';
import {
  R1_SUPPORTED_MODES,
  type SecurityDepositCaseDto,
  type SecurityDepositCaseStatus,
  type SecurityDepositDecisionType,
  type SecurityDepositEnforcementMode,
  type SecurityDepositPolicyDto,
  type SecurityDepositReadinessStatusDto,
  type SecurityDepositRoleCode,
  type SecurityDepositUserOverrideDto,
  type UncoveredClaimReviewResolution,
  type UncoveredClaimReviewStatus,
} from '../types/securityDeposit.types.ts';
import {
  fmtReviewDate,
  fmtSecurityMoney,
  isRaisingRequiredAmount,
  resolveCaseStripeClass,
} from '../utils/securityDepositFormat.ts';

type TabKey = 'cases' | 'policies' | 'overrides';

const ROLES: readonly SecurityDepositRoleCode[] = [
  'IndividualShipper',
  'CommercialShipper',
  'IndependentDriver',
  'TransportPartner',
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

function resolveReviewTone(status: UncoveredClaimReviewStatus): StatusBadgeTone {
  switch (status) {
    case 'PendingReview':
      return 'warning';
    case 'AcknowledgedExternal':
      return 'info';
    case 'Waived':
      return 'neutral';
    case 'Closed':
      return 'success';
  }
}

function isForbiddenError(reason: unknown): boolean {
  return reason instanceof CatalogApiError && reason.kind === 'forbidden';
}

/** AdminWeb page for managing security deposits, role policies, overrides, and uncovered claim reviews. */
export function SecurityDepositsPage() {
  const { t, i18n } = useTranslation(['securityDeposits', 'userAccounts', 'common']);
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
  const [readiness, setReadiness] = useState<SecurityDepositReadinessStatusDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [accessForbidden, setAccessForbidden] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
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

  // Uncovered Claim Review modal (SuperAdmin)
  const [reviewCase, setReviewCase] = useState<SecurityDepositCaseDto | null>(null);
  const [reviewError, setReviewError] = useState<string | null>(null);

  // Policy modal
  const [policyOpen, setPolicyOpen] = useState(false);
  const [polRole, setPolRole] = useState<SecurityDepositRoleCode>('CommercialShipper');
  const [polCurrency, setPolCurrency] = useState<string>('YER');
  const [polMode, setPolMode] = useState<SecurityDepositEnforcementMode>('FixedRequired');
  const [polRequired, setPolRequired] = useState('');
  const [polGrace, setPolGrace] = useState('72');
  const [polCooldown, setPolCooldown] = useState('48');
  const [polReviewDays, setPolReviewDays] = useState('14');
  const [polThreshold, setPolThreshold] = useState('0');
  const [polReason, setPolReason] = useState('');
  const [polError, setPolError] = useState<string | null>(null);

  // Override modal
  const [overrideOpen, setOverrideOpen] = useState(false);
  const [ovOwnerId, setOvOwnerId] = useState('');
  const [ovCurrency, setOvCurrency] = useState<string>('YER');
  const [ovMode, setOvMode] = useState<string>('');
  const [ovRequired, setOvRequired] = useState('');
  const [ovGrace, setOvGrace] = useState('');
  const [ovCooldown, setOvCooldown] = useState('');
  const [ovThreshold, setOvThreshold] = useState('');
  const [ovReason, setOvReason] = useState('');
  const [ovError, setOvError] = useState<string | null>(null);

  const { toasts, pushToast, dismissToast, pauseToast, resumeToast } =
    useToastNotifications();

  const readinessCurrency = currencyFilter === 'ALL' ? 'YER' : currencyFilter;

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;

    async function load() {
      setLoading(true);
      setLoadError(null);

      const [rRes, cRes, pRes, oRes] = await Promise.allSettled([
        securityDepositApi.getReadiness(readinessCurrency, controller.signal),
        securityDepositApi.listCases(
          { status: statusFilter || undefined, currencyCode: currencyFilter },
          controller.signal,
        ),
        securityDepositApi.listPolicies(false, currencyFilter, controller.signal),
        securityDepositApi.listOverrides(false, undefined, controller.signal),
      ]);

      if (cancelled) return;

      const results = [rRes, cRes, pRes, oRes];
      const forbidden = results.some(
        (res) => res.status === 'rejected' && isForbiddenError(res.reason),
      );

      if (forbidden) {
        setAccessForbidden(true);
        setReadiness(null);
        setCases([]);
        setPolicies([]);
        setOverrides([]);
        setLockOpen(false);
        setActiveCase(null);
        setReviewCase(null);
        setPolicyOpen(false);
        setOverrideOpen(false);
        setLoading(false);
        return;
      }

      setAccessForbidden(false);
      let anyFailure = false;

      if (rRes.status === 'fulfilled') setReadiness(rRes.value);
      else anyFailure = true;

      if (cRes.status === 'fulfilled') setCases(cRes.value.data);
      else anyFailure = true;

      if (pRes.status === 'fulfilled') setPolicies(pRes.value);
      else anyFailure = true;

      if (oRes.status === 'fulfilled') setOverrides(oRes.value);
      else anyFailure = true;

      if (anyFailure) {
        setLoadError(t('securityDeposits:errors.loadFailed'));
      }
      setLoading(false);
    }

    void load();
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [currencyFilter, readinessCurrency, statusFilter, reloadNonce, t]);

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
  const pendingUncoveredCount = cases.filter(
    (c) =>
      c.shortfallAmount > 0 && c.uncoveredClaimReviewStatus === 'PendingReview',
  ).length;

  const activePolicyForModal = policies
    .filter(
      (p) =>
        p.isActive &&
        p.actorRoleCode === polRole &&
        p.currencyCode === polCurrency,
    )
    .sort((a, b) => b.policyVersion - a.policyVersion)[0];

  const parsedPolRequired = polRequired.trim() ? Number(polRequired) : null;
  const showTransitionalGraceNotice = isRaisingRequiredAmount(
    polMode,
    parsedPolRequired,
    activePolicyForModal?.requiredAmount,
  );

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

  const openPolicyForRole = (
    targetRole: SecurityDepositRoleCode,
    targetCurrency: string,
  ) => {
    setPolRole(targetRole);
    setPolCurrency(targetCurrency);
    setPolMode('FixedRequired');
    setPolRequired('');
    setPolGrace('72');
    setPolCooldown('48');
    setPolReviewDays('14');
    setPolThreshold('0');
    setPolReason('');
    setPolError(null);
    setPolicyOpen(true);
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

  const handleResolveReviewSubmit = async (payload: {
    caseId: string;
    concurrencyVersion: number;
    resolutionStatus: UncoveredClaimReviewResolution;
    notes: string;
  }) => {
    setBusy(true);
    setReviewError(null);
    try {
      await securityDepositApi.resolveUncoveredClaimReview(payload.caseId, {
        concurrencyVersion: payload.concurrencyVersion,
        resolutionStatus: payload.resolutionStatus,
        notes: payload.notes,
      });
      setReviewCase(null);
      pushToast('success', t('securityDeposits:review.resolvedToast'));
      reload();
    } catch (err) {
      setReviewError(extractError(err));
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
        requiredAmount: polMode === 'FixedRequired' && polRequired.trim()
          ? Number(polRequired)
          : null,
        reserveRatePerSettlement: null,
        replenishGraceHours: polGrace.trim() ? Number(polGrace) : null,
        cooldownReleaseHours: polCooldown.trim() ? Number(polCooldown) : null,
        slashMakerCheckerThreshold: Number(polThreshold || 0),
        uncoveredClaimReviewDays: polReviewDays.trim()
          ? Number(polReviewDays)
          : 14,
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
        reserveRatePerSettlement: null,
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
          <div className="flex items-start gap-3">
            <span className="icon-chip icon-chip--lg icon-chip--obsidian mt-0.5">
              <AppIcon name="shieldCheck" size="md" />
            </span>
            <div>
              <h1 className="text-[22px] font-bold tracking-tight text-ink sm:text-[24px]">
                {t('securityDeposits:title')}
              </h1>
              <p className="mt-1 text-[13px] text-ink-muted">
                {t('securityDeposits:subtitle')}
              </p>
            </div>
          </div>

          {!accessForbidden && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={reload}
                className="btn-secondary min-h-10 px-3.5 text-[13px]"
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
                  className="btn-primary min-h-10 px-4 text-[13px]"
                >
                  <AppIcon name="lock" size="xs" />
                  <span>{t('securityDeposits:actions.lockNew')}</span>
                </button>
              )}
              {tab === 'policies' && isSuperAdmin && (
                <button
                  type="button"
                  onClick={() => openPolicyForRole('CommercialShipper', readinessCurrency)}
                  className="btn-primary min-h-10 px-4 text-[13px]"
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
                  className="btn-primary min-h-10 px-4 text-[13px]"
                >
                  <AppIcon name="plus" size="xs" />
                  <span>{t('securityDeposits:actions.addOverride')}</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Full 403 Restricted State (all data cleared, zero fake KPIs) */}
        {accessForbidden ? (
          <EmptyState
            icon="lock"
            title={t('securityDeposits:empty.forbiddenTitle')}
            description={t('securityDeposits:empty.forbiddenDesc')}
          />
        ) : (
          <>
            {/* Load Error Banner (non-403) */}
            {loadError && (
              <div
                role="alert"
                className="admin-surface-card card-stripe-danger flex flex-wrap items-center justify-between gap-3 border-danger-border bg-danger-subtle px-4 py-3 text-[13px] font-semibold text-danger-strong"
              >
                <div className="flex items-center gap-2.5">
                  <span className="icon-chip icon-chip--sm icon-chip--danger">
                    <AppIcon name="alertTriangle" size="xs" />
                  </span>
                  <span>{loadError}</span>
                </div>
                <button
                  type="button"
                  onClick={reload}
                  className="btn-danger-soft h-9 min-h-0 px-3.5 text-[12.5px]"
                >
                  {t('securityDeposits:actions.retry')}
                </button>
              </div>
            )}

            {/* Readiness Banner */}
            <ReadinessBanner
              readiness={readiness}
              loading={loading}
              isSuperAdmin={isSuperAdmin}
              onConfigureRole={openPolicyForRole}
              onGoToPolicies={() => setTab('policies')}
            />

            {/* KPIs */}
            <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <KpiCard
                icon="lock"
                label={t('securityDeposits:kpi.openCases')}
                value={String(openCasesCount)}
                subtitle={t('securityDeposits:tabs.cases')}
                tone={openCasesCount > 0 ? 'bronze' : 'default'}
                loading={loading}
              />
              <KpiCard
                icon="shieldWarning"
                label={t('securityDeposits:kpi.pendingApprovals')}
                value={String(pendingApprovalsCount)}
                subtitle={t('securityDeposits:hints.noThreshold')}
                tone={pendingApprovalsCount > 0 ? 'gold' : 'default'}
                loading={loading}
              />
              <KpiCard
                icon="alertTriangle"
                label={t('securityDeposits:kpi.pendingUncoveredReviews')}
                value={String(pendingUncoveredCount)}
                subtitle={t('securityDeposits:review.column')}
                tone={pendingUncoveredCount > 0 ? 'danger' : 'default'}
                loading={loading}
              />
              <KpiCard
                icon="shieldCheck"
                label={t('securityDeposits:kpi.activePolicies')}
                value={String(policies.length)}
                subtitle={t('securityDeposits:kpi.overridesSub', {
                  count: overrides.length,
                })}
                tone="indigo"
                loading={loading}
              />
            </section>

            {/* Tabs & Currency Filter */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line-subtle pb-3">
              <div role="tablist" className="flex flex-wrap items-center gap-2">
                {(['cases', 'policies', 'overrides'] as const).map((key) => {
                  const active = tab === key;
                  const count =
                    key === 'cases'
                      ? cases.length
                      : key === 'policies'
                        ? policies.length
                        : overrides.length;
                  return (
                    <button
                      key={key}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setTab(key)}
                      className={`inline-flex cursor-pointer items-center gap-2 rounded-[10px] px-4 py-2 text-[13px] font-bold transition ${
                        active
                          ? 'bg-primary text-on-accent shadow-xs'
                          : 'border border-line-card bg-surface text-ink-secondary hover:border-primary-border hover:text-ink'
                      }`}
                    >
                      <span>{t(`securityDeposits:tabs.${key}`)}</span>
                      <span
                        dir="ltr"
                        className={`inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-bold tabular-nums ${
                          active
                            ? 'bg-black/15 text-on-accent'
                            : 'bg-surface-muted text-ink-secondary'
                        }`}
                      >
                        {count}
                      </span>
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
              <div className="hamoola-fade-in space-y-3">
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
                  <div className="hamoola-shimmer h-44 rounded-[16px] border border-line-card" />
                ) : loadError && cases.length === 0 ? null : cases.length === 0 ? (
                  <EmptyState
                    icon="shieldCheck"
                    title={t('securityDeposits:empty.noCasesTitle')}
                    description={t('securityDeposits:empty.noCasesDesc')}
                  />
                ) : (
                  <div className="admin-table-shell">
                    <div className="overflow-x-auto">
                      <table className="admin-data-table w-full min-w-[1120px]">
                        <thead>
                          <tr>
                            <th>{t('securityDeposits:columns.caseRef')}</th>
                            <th className="col-start">{t('securityDeposits:columns.violator')}</th>
                            <th>{t('securityDeposits:columns.locked')}</th>
                            <th>{t('securityDeposits:columns.compensation')}</th>
                            <th>{t('securityDeposits:columns.penalty')}</th>
                            <th>{t('securityDeposits:columns.shortfall')}</th>
                            <th>{t('securityDeposits:columns.status')}</th>
                            <th>{t('securityDeposits:review.column')}</th>
                            <th className="col-sticky-end">{t('securityDeposits:columns.actions')}</th>
                          </tr>
                        </thead>
                        <tbody>
                          {cases.map((c) => {
                            const actionable =
                              c.caseStatus === 'LockedForReview' ||
                              c.caseStatus === 'PendingSuperAdminApproval';
                            const canResolveReview =
                              isSuperAdmin &&
                              c.shortfallAmount > 0 &&
                              c.uncoveredClaimReviewStatus === 'PendingReview' &&
                              !c.isSelfOwnedCase;
                            const stripe = resolveCaseStripeClass(
                              c.caseStatus,
                              c.uncoveredClaimReviewStatus,
                            );

                            return (
                              <tr key={c.caseId}>
                                <td dir="ltr" className={`${stripe} font-mono text-[12px] font-bold text-ink`}>
                                  {c.caseReference}
                                </td>
                                <td className="col-start">
                                  <div className="font-bold text-ink">{c.violatorDisplayName}</div>
                                  {c.violatorRoleLabel && (
                                    <div className="text-[11px] text-ink-muted">
                                      {formatOwnerRoleLabel(c.violatorRoleLabel, t)}
                                    </div>
                                  )}
                                </td>
                                <td dir="ltr" className="font-mono font-bold text-ink tabular-nums">
                                  {fmtSecurityMoney(c.lockedAmount, c.currencyCode)}
                                </td>
                                <td>
                                  <div dir="ltr" className="font-mono font-semibold text-ink tabular-nums">
                                    {fmtSecurityMoney(c.compensationAmount, c.currencyCode)}
                                  </div>
                                  {c.shortfallAmount > 0 && (c.uncoveredCompensationAmount ?? 0) > 0 && (
                                    <div className="mt-0.5 flex items-center justify-center gap-1 text-[10.5px] font-semibold text-danger-strong">
                                      <span>{t('securityDeposits:hints.uncoveredLabel')}</span>
                                      <bdi className="font-mono tabular-nums">
                                        {fmtSecurityMoney(c.uncoveredCompensationAmount ?? 0, c.currencyCode)}
                                      </bdi>
                                    </div>
                                  )}
                                </td>
                                <td>
                                  <div dir="ltr" className="font-mono font-semibold text-ink tabular-nums">
                                    {fmtSecurityMoney(c.penaltyAmount, c.currencyCode)}
                                  </div>
                                  {c.shortfallAmount > 0 && (c.uncoveredPenaltyAmount ?? 0) > 0 && (
                                    <div className="mt-0.5 flex items-center justify-center gap-1 text-[10.5px] font-semibold text-warning-strong">
                                      <span>{t('securityDeposits:hints.uncoveredLabel')}</span>
                                      <bdi className="font-mono tabular-nums">
                                        {fmtSecurityMoney(c.uncoveredPenaltyAmount ?? 0, c.currencyCode)}
                                      </bdi>
                                    </div>
                                  )}
                                </td>
                                <td
                                  dir="ltr"
                                  className={`font-mono font-bold tabular-nums ${
                                    c.shortfallAmount > 0 ? 'text-danger-strong' : 'text-ink-muted'
                                  }`}
                                >
                                  {fmtSecurityMoney(c.shortfallAmount, c.currencyCode)}
                                </td>
                                <td>
                                  <StatusBadge
                                    label={t(`securityDeposits:caseStatuses.${c.caseStatus}`)}
                                    tone={resolveCaseTone(c.caseStatus)}
                                  />
                                </td>
                                <td>
                                  {c.uncoveredClaimReviewStatus ? (
                                    <div className="flex flex-col items-center gap-1">
                                      <StatusBadge
                                        label={t(
                                          `securityDeposits:review.statuses.${c.uncoveredClaimReviewStatus}`,
                                        )}
                                        tone={resolveReviewTone(c.uncoveredClaimReviewStatus)}
                                      />
                                      {c.uncoveredClaimReviewDueAtUtc &&
                                        c.uncoveredClaimReviewStatus === 'PendingReview' && (
                                          <span className="text-[10.5px] font-medium text-ink-muted">
                                            {fmtReviewDate(
                                              c.uncoveredClaimReviewDueAtUtc,
                                              i18n.language,
                                            )}
                                          </span>
                                        )}
                                    </div>
                                  ) : (
                                    <span className="text-[12px] text-ink-muted">—</span>
                                  )}
                                </td>
                                <td className="col-sticky-end">
                                  <div className="flex items-center justify-center gap-1.5">
                                    {actionable && !c.isSelfOwnedCase && (
                                      <button
                                        type="button"
                                        onClick={() => openAdjudicateModal(c)}
                                        className="btn-bronze-soft h-8 min-h-0 rounded-[8px] px-2.5 text-[11.5px]"
                                      >
                                        {t('securityDeposits:actions.adjudicate')}
                                      </button>
                                    )}
                                    {canResolveReview && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setReviewError(null);
                                          setReviewCase(c);
                                        }}
                                        className="btn-gold-soft h-8 min-h-0 rounded-[8px] px-2.5 text-[11.5px]"
                                      >
                                        {t('securityDeposits:review.actionBtn')}
                                      </button>
                                    )}
                                    {!actionable && !canResolveReview && (
                                      <span className="text-[12px] text-ink-muted">—</span>
                                    )}
                                  </div>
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
              <div className="hamoola-fade-in">
                {loading ? (
                  <div className="hamoola-shimmer h-40 rounded-[16px] border border-line-card" />
                ) : loadError && policies.length === 0 ? null : policies.length === 0 ? (
                  <EmptyState
                    icon="shieldWarning"
                    title={t('securityDeposits:empty.noPoliciesTitle')}
                    description={t('securityDeposits:empty.noPoliciesDesc')}
                  />
                ) : (
                  <div className="admin-table-shell">
                    <div className="overflow-x-auto">
                      <table className="admin-data-table w-full min-w-[980px]">
                        <thead>
                          <tr>
                            <th className="col-start">{t('securityDeposits:columns.role')}</th>
                            <th>{t('securityDeposits:columns.currency')}</th>
                            <th>{t('securityDeposits:columns.mode')}</th>
                            <th>{t('securityDeposits:columns.requiredAmount')}</th>
                            <th>{t('securityDeposits:columns.graceHours')}</th>
                            <th>{t('securityDeposits:columns.cooldownHours')}</th>
                            <th>{t('securityDeposits:columns.reviewDays')}</th>
                            <th>{t('securityDeposits:columns.threshold')}</th>
                            <th>{t('securityDeposits:columns.version')}</th>
                          </tr>
                        </thead>
                        <tbody>
                          {policies.map((p) => {
                            const unsupported = p.enforcementMode === 'ProgressiveReserve';
                            return (
                              <tr key={p.policyId}>
                                <td className="col-start font-bold text-ink">
                                  {t(`securityDeposits:roles.${p.actorRoleCode}`)}
                                </td>
                                <td dir="ltr" className="font-mono font-bold text-ink">
                                  {p.currencyCode}
                                </td>
                                <td>
                                  <div className="flex flex-wrap items-center justify-center gap-1.5">
                                    <StatusBadge
                                      label={t(`securityDeposits:modes.${p.enforcementMode}`)}
                                      tone={
                                        unsupported
                                          ? 'danger'
                                          : p.enforcementMode === 'Exempt'
                                            ? 'neutral'
                                            : 'info'
                                      }
                                    />
                                    {unsupported && (
                                      <StatusBadge
                                        label={t('securityDeposits:hints.unsupportedInR1Badge')}
                                        tone="danger"
                                      />
                                    )}
                                  </div>
                                </td>
                                <td dir="ltr" className="font-mono font-semibold tabular-nums">
                                  {fmtSecurityMoney(p.requiredAmount, p.currencyCode)}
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
                                <td>
                                  {t('securityDeposits:hints.daysSuffix', {
                                    days: p.uncoveredClaimReviewDays ?? 14,
                                  })}
                                </td>
                                <td dir="ltr" className="font-mono tabular-nums">
                                  {p.slashMakerCheckerThreshold > 0
                                    ? fmtSecurityMoney(p.slashMakerCheckerThreshold, p.currencyCode)
                                    : t('securityDeposits:hints.noThreshold')}
                                </td>
                                <td dir="ltr" className="font-mono font-bold text-primary-text">
                                  v{p.policyVersion}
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

            {/* Overrides Tab */}
            {tab === 'overrides' && (
              <div className="hamoola-fade-in">
                {loading ? (
                  <div className="hamoola-shimmer h-40 rounded-[16px] border border-line-card" />
                ) : loadError && overrides.length === 0 ? null : overrides.length === 0 ? (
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
                            <th className="col-start">{t('securityDeposits:columns.violator')}</th>
                            <th>{t('securityDeposits:columns.currency')}</th>
                            <th>{t('securityDeposits:columns.mode')}</th>
                            <th>{t('securityDeposits:columns.requiredAmount')}</th>
                            <th>{t('securityDeposits:columns.graceHours')}</th>
                            <th>{t('securityDeposits:columns.threshold')}</th>
                            <th className="col-start">{t('securityDeposits:columns.reason')}</th>
                            <th className="col-sticky-end">{t('securityDeposits:columns.actions')}</th>
                          </tr>
                        </thead>
                        <tbody>
                          {overrides.map((o) => {
                            const unsupported = o.enforcementMode === 'ProgressiveReserve';
                            return (
                              <tr key={o.overrideId}>
                                <td className="col-start font-bold text-ink">{o.ownerDisplayName}</td>
                                <td dir="ltr" className="font-mono font-bold">
                                  {o.currencyCode}
                                </td>
                                <td>
                                  <div className="flex flex-wrap items-center justify-center gap-1.5">
                                    <span>
                                      {o.enforcementMode
                                        ? t(`securityDeposits:modes.${o.enforcementMode}`)
                                        : t('securityDeposits:hints.inherited')}
                                    </span>
                                    {unsupported && (
                                      <StatusBadge
                                        label={t('securityDeposits:hints.unsupportedInR1Badge')}
                                        tone="danger"
                                      />
                                    )}
                                  </div>
                                </td>
                                <td dir="ltr" className="font-mono tabular-nums">
                                  {o.requiredAmount != null
                                    ? fmtSecurityMoney(o.requiredAmount, o.currencyCode)
                                    : t('securityDeposits:hints.inherited')}
                                </td>
                                <td>
                                  {o.replenishGraceHours != null
                                    ? t('securityDeposits:hints.hoursSuffix', { hours: o.replenishGraceHours })
                                    : t('securityDeposits:hints.inherited')}
                                </td>
                                <td dir="ltr" className="font-mono tabular-nums">
                                  {o.slashMakerCheckerThreshold != null
                                    ? fmtSecurityMoney(o.slashMakerCheckerThreshold, o.currencyCode)
                                    : t('securityDeposits:hints.inherited')}
                                </td>
                                <td className="col-start max-w-[220px] truncate">{o.reason}</td>
                                <td className="col-sticky-end">
                                  {isSuperAdmin ? (
                                    <button
                                      type="button"
                                      disabled={busy}
                                      onClick={() => void handleDeactivateOverride(o)}
                                      className="btn-danger-soft h-8 min-h-0 rounded-[8px] px-2.5 text-[11.5px]"
                                    >
                                      {t('securityDeposits:actions.deactivate')}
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
          </>
        )}
      </div>

      {/* Lock Deposit Modal */}
      <CenteredModal
        open={lockOpen}
        size="lg"
        title={t('securityDeposits:actions.lockNew')}
        closeAriaLabel={t('common:actions.close')}
        onClose={() => setLockOpen(false)}
        footer={
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleLockSubmit()}
              className="btn-bronze min-h-10 px-5 text-[13px]"
            >
              <AppIcon name="lock" size="xs" />
              <span>{t('securityDeposits:actions.save')}</span>
            </button>
            <button
              type="button"
              onClick={() => setLockOpen(false)}
              className="btn-secondary min-h-10 px-4 text-[13px]"
            >
              {t('securityDeposits:actions.cancel')}
            </button>
          </div>
        }
      >
        <div className="space-y-3">
          {lockError && (
            <div role="alert" className="hamoola-shake rounded-[10px] border border-danger-border bg-danger-subtle px-3 py-2 text-[12.5px] font-semibold text-danger-strong">
              {lockError}
            </div>
          )}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="sd-lock-violator" className="mb-1 block text-[12px] font-bold text-ink">
                {t('securityDeposits:form.violatorAccountId')}
              </label>
              <input
                id="sd-lock-violator"
                dir="ltr"
                value={lockViolatorId}
                onChange={(e) => setLockViolatorId(e.target.value)}
                className="admin-input h-10 px-3 font-mono text-[12.5px]"
              />
            </div>
            <div>
              <label htmlFor="sd-lock-role" className="mb-1 block text-[12px] font-bold text-ink">
                {t('securityDeposits:form.role')}
              </label>
              <select
                id="sd-lock-role"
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
              <label htmlFor="sd-lock-currency" className="mb-1 block text-[12px] font-bold text-ink">
                {t('securityDeposits:form.currency')}
              </label>
              <select
                id="sd-lock-currency"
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
              <label htmlFor="sd-lock-amount" className="mb-1 block text-[12px] font-bold text-ink">
                {t('securityDeposits:form.amount')}
              </label>
              <input
                id="sd-lock-amount"
                type="number"
                min="1"
                dir="ltr"
                value={lockAmount}
                onChange={(e) => setLockAmount(e.target.value)}
                className="admin-input h-10 px-3 font-mono text-[12.5px]"
              />
            </div>
            <div>
              <label htmlFor="sd-lock-harmed" className="mb-1 block text-[12px] font-bold text-ink">
                {t('securityDeposits:form.harmedAccountId')}
              </label>
              <input
                id="sd-lock-harmed"
                dir="ltr"
                value={lockHarmedId}
                onChange={(e) => setLockHarmedId(e.target.value)}
                className="admin-input h-10 px-3 font-mono text-[12.5px]"
              />
            </div>
            <div>
              <label htmlFor="sd-lock-load" className="mb-1 block text-[12px] font-bold text-ink">
                {t('securityDeposits:form.loadCode')}
              </label>
              <input
                id="sd-lock-load"
                dir="ltr"
                value={lockLoadCode}
                onChange={(e) => setLockLoadCode(e.target.value)}
                className="admin-input h-10 px-3 font-mono text-[12.5px]"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="sd-lock-evidence" className="mb-1 block text-[12px] font-bold text-ink">
                {t('securityDeposits:form.evidenceRef')}
              </label>
              <input
                id="sd-lock-evidence"
                dir="ltr"
                value={lockEvidence}
                onChange={(e) => setLockEvidence(e.target.value)}
                className="admin-input h-10 px-3 font-mono text-[12.5px]"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="sd-lock-reason" className="mb-1 block text-[12px] font-bold text-ink">
                {t('securityDeposits:form.reason')}
              </label>
              <textarea
                id="sd-lock-reason"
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
            ? `${activeCase.violatorDisplayName} • ${fmtSecurityMoney(activeCase.lockedAmount, activeCase.currencyCode)}`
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
                className="btn-primary min-h-10 px-5 text-[13px]"
              >
                {t('securityDeposits:actions.save')}
              </button>
              {isSuperAdmin && activeCase.caseStatus === 'PendingSuperAdminApproval' && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleReturnProposal()}
                  className="btn-warning-soft min-h-10 px-4 text-[13px]"
                >
                  {t('securityDeposits:actions.returnToReview')}
                </button>
              )}
              {isSuperAdmin && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleCancelCase()}
                  className="btn-danger-soft min-h-10 px-4 text-[13px]"
                >
                  {t('securityDeposits:actions.cancelCase')}
                </button>
              )}
              <button
                type="button"
                onClick={() => setActiveCase(null)}
                className="btn-secondary min-h-10 px-4 text-[13px]"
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
              <div role="alert" className="hamoola-shake rounded-[10px] border border-danger-border bg-danger-subtle px-3 py-2 text-[12.5px] font-semibold text-danger-strong">
                {adjError}
              </div>
            )}
            <p className="card-stripe-info rounded-[10px] border border-info-border bg-info-soft px-3 py-2 text-[12px] font-medium text-info-strong">
              {t('securityDeposits:hints.makerCheckerNote')}
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="sd-adj-decision" className="mb-1 block text-[12px] font-bold text-ink">
                  {t('securityDeposits:form.decisionType')}
                </label>
                <select
                  id="sd-adj-decision"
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
                    <label htmlFor="sd-adj-comp" className="mb-1 block text-[12px] font-bold text-ink">
                      {t('securityDeposits:form.compensationAmount')}
                    </label>
                    <input
                      id="sd-adj-comp"
                      type="number"
                      min="0"
                      dir="ltr"
                      value={compAmount}
                      onChange={(e) => setCompAmount(e.target.value)}
                      className="admin-input h-10 px-3 font-mono text-[12.5px]"
                    />
                  </div>
                  <div>
                    <label htmlFor="sd-adj-harmed" className="mb-1 block text-[12px] font-bold text-ink">
                      {t('securityDeposits:form.harmedAccountId')}
                    </label>
                    <input
                      id="sd-adj-harmed"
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
                  <label htmlFor="sd-adj-penalty" className="mb-1 block text-[12px] font-bold text-ink">
                    {t('securityDeposits:form.penaltyAmount')}
                  </label>
                  <input
                    id="sd-adj-penalty"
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
                <label htmlFor="sd-adj-evidence" className="mb-1 block text-[12px] font-bold text-ink">
                  {t('securityDeposits:form.evidenceRef')}
                </label>
                <input
                  id="sd-adj-evidence"
                  dir="ltr"
                  value={decisionEvidence}
                  onChange={(e) => setDecisionEvidence(e.target.value)}
                  className="admin-input h-10 px-3 font-mono text-[12.5px]"
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="sd-adj-reason" className="mb-1 block text-[12px] font-bold text-ink">
                  {t('securityDeposits:form.reason')}
                </label>
                <textarea
                  id="sd-adj-reason"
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

      {/* Uncovered Claim Review Resolution Modal (SuperAdmin only) */}
      <ResolveUncoveredReviewModal
        key={reviewCase?.caseId ?? 'closed'}
        activeCase={reviewCase}
        busy={busy}
        serverError={reviewError}
        onClose={() => setReviewCase(null)}
        onSubmit={handleResolveReviewSubmit}
      />

      {/* Publish Policy Modal (R1 supported modes only — ProgressiveReserve hidden) */}
      <CenteredModal
        open={policyOpen}
        size="lg"
        title={t('securityDeposits:actions.publishPolicy')}
        closeAriaLabel={t('common:actions.close')}
        onClose={() => setPolicyOpen(false)}
        footer={
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              disabled={busy}
              onClick={() => void handlePublishPolicy()}
              className="btn-primary min-h-10 px-5 text-[13px]"
            >
              {t('securityDeposits:actions.save')}
            </button>
            <button
              type="button"
              onClick={() => setPolicyOpen(false)}
              className="btn-secondary min-h-10 px-4 text-[13px]"
            >
              {t('securityDeposits:actions.cancel')}
            </button>
          </div>
        }
      >
        <div className="space-y-3">
          {polError && (
            <div role="alert" className="hamoola-shake rounded-[10px] border border-danger-border bg-danger-subtle px-3 py-2 text-[12.5px] font-semibold text-danger-strong">
              {polError}
            </div>
          )}

          {showTransitionalGraceNotice && (
            <div
              role="note"
              className="card-stripe-gold flex items-start gap-2.5 rounded-[12px] border border-gold-border bg-gold-soft px-3.5 py-2.5 text-[12.5px] font-semibold text-gold-strong"
            >
              <AppIcon name="clock" size="xs" className="mt-0.5 shrink-0" />
              <p>
                {t('securityDeposits:hints.transitionalGraceNotice', {
                  hours: Number(polGrace || 72),
                })}
              </p>
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="sd-pol-role" className="mb-1 block text-[12px] font-bold text-ink">
                {t('securityDeposits:form.role')}
              </label>
              <select
                id="sd-pol-role"
                value={polRole}
                onChange={(e) => setPolRole(e.target.value as SecurityDepositRoleCode)}
                className="admin-input h-10 px-3 text-[12.5px]"
              >
                {ROLES.map((r) => (
                  <option key={r} value={r}>{t(`securityDeposits:roles.${r}`)}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="sd-pol-currency" className="mb-1 block text-[12px] font-bold text-ink">
                {t('securityDeposits:form.currency')}
              </label>
              <select
                id="sd-pol-currency"
                value={polCurrency}
                onChange={(e) => setPolCurrency(e.target.value)}
                className="admin-input h-10 px-3 text-[12.5px]"
              >
                {CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="sd-pol-mode" className="mb-1 block text-[12px] font-bold text-ink">
                {t('securityDeposits:form.mode')}
              </label>
              <select
                id="sd-pol-mode"
                value={polMode}
                onChange={(e) => setPolMode(e.target.value as SecurityDepositEnforcementMode)}
                className="admin-input h-10 px-3 text-[12.5px]"
              >
                {R1_SUPPORTED_MODES.map((m) => (
                  <option key={m} value={m}>{t(`securityDeposits:modes.${m}`)}</option>
                ))}
              </select>
            </div>
            {polMode === 'FixedRequired' && (
              <div>
                <label htmlFor="sd-pol-required" className="mb-1 block text-[12px] font-bold text-ink">
                  {t('securityDeposits:form.requiredAmount')}
                </label>
                <input
                  id="sd-pol-required"
                  type="number"
                  min="0"
                  dir="ltr"
                  value={polRequired}
                  onChange={(e) => setPolRequired(e.target.value)}
                  className="admin-input h-10 px-3 font-mono text-[12.5px]"
                />
              </div>
            )}
            <div>
              <label htmlFor="sd-pol-grace" className="mb-1 block text-[12px] font-bold text-ink">
                {t('securityDeposits:form.graceHours')}
              </label>
              <input
                id="sd-pol-grace"
                type="number"
                min="0"
                dir="ltr"
                value={polGrace}
                onChange={(e) => setPolGrace(e.target.value)}
                className="admin-input h-10 px-3 font-mono text-[12.5px]"
              />
            </div>
            <div>
              <label htmlFor="sd-pol-cooldown" className="mb-1 block text-[12px] font-bold text-ink">
                {t('securityDeposits:form.cooldownHours')}
              </label>
              <input
                id="sd-pol-cooldown"
                type="number"
                min="0"
                dir="ltr"
                value={polCooldown}
                onChange={(e) => setPolCooldown(e.target.value)}
                className="admin-input h-10 px-3 font-mono text-[12.5px]"
              />
            </div>
            <div>
              <label htmlFor="sd-pol-review-days" className="mb-1 block text-[12px] font-bold text-ink">
                {t('securityDeposits:form.reviewDays')}
              </label>
              <input
                id="sd-pol-review-days"
                type="number"
                min="1"
                max="365"
                dir="ltr"
                value={polReviewDays}
                onChange={(e) => setPolReviewDays(e.target.value)}
                className="admin-input h-10 px-3 font-mono text-[12.5px]"
              />
            </div>
            <div>
              <label htmlFor="sd-pol-threshold" className="mb-1 block text-[12px] font-bold text-ink">
                {t('securityDeposits:form.threshold')}
              </label>
              <input
                id="sd-pol-threshold"
                type="number"
                min="0"
                dir="ltr"
                value={polThreshold}
                onChange={(e) => setPolThreshold(e.target.value)}
                className="admin-input h-10 px-3 font-mono text-[12.5px]"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="sd-pol-reason" className="mb-1 block text-[12px] font-bold text-ink">
                {t('securityDeposits:form.reason')}
              </label>
              <textarea
                id="sd-pol-reason"
                rows={2}
                value={polReason}
                onChange={(e) => setPolReason(e.target.value)}
                className="admin-input resize-none px-3 py-2 text-[12.5px]"
              />
            </div>
          </div>
        </div>
      </CenteredModal>

      {/* Upsert Override Modal (R1 supported modes only — ProgressiveReserve hidden) */}
      <CenteredModal
        open={overrideOpen}
        size="lg"
        title={t('securityDeposits:actions.addOverride')}
        closeAriaLabel={t('common:actions.close')}
        onClose={() => setOverrideOpen(false)}
        footer={
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleUpsertOverride()}
              className="btn-primary min-h-10 px-5 text-[13px]"
            >
              {t('securityDeposits:actions.save')}
            </button>
            <button
              type="button"
              onClick={() => setOverrideOpen(false)}
              className="btn-secondary min-h-10 px-4 text-[13px]"
            >
              {t('securityDeposits:actions.cancel')}
            </button>
          </div>
        }
      >
        <div className="space-y-3">
          {ovError && (
            <div role="alert" className="hamoola-shake rounded-[10px] border border-danger-border bg-danger-subtle px-3 py-2 text-[12.5px] font-semibold text-danger-strong">
              {ovError}
            </div>
          )}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="sd-ov-owner" className="mb-1 block text-[12px] font-bold text-ink">
                {t('securityDeposits:form.violatorAccountId')}
              </label>
              <input
                id="sd-ov-owner"
                dir="ltr"
                value={ovOwnerId}
                onChange={(e) => setOvOwnerId(e.target.value)}
                className="admin-input h-10 px-3 font-mono text-[12.5px]"
              />
            </div>
            <div>
              <label htmlFor="sd-ov-currency" className="mb-1 block text-[12px] font-bold text-ink">
                {t('securityDeposits:form.currency')}
              </label>
              <select
                id="sd-ov-currency"
                value={ovCurrency}
                onChange={(e) => setOvCurrency(e.target.value)}
                className="admin-input h-10 px-3 text-[12.5px]"
              >
                {CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="sd-ov-mode" className="mb-1 block text-[12px] font-bold text-ink">
                {t('securityDeposits:form.mode')}
              </label>
              <select
                id="sd-ov-mode"
                value={ovMode}
                onChange={(e) => setOvMode(e.target.value)}
                className="admin-input h-10 px-3 text-[12.5px]"
              >
                <option value="">{t('securityDeposits:form.inheritPlaceholder')}</option>
                {R1_SUPPORTED_MODES.map((m) => (
                  <option key={m} value={m}>{t(`securityDeposits:modes.${m}`)}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="sd-ov-required" className="mb-1 block text-[12px] font-bold text-ink">
                {t('securityDeposits:form.requiredAmount')}
              </label>
              <input
                id="sd-ov-required"
                type="number"
                min="0"
                dir="ltr"
                placeholder={t('securityDeposits:form.inheritPlaceholder')}
                value={ovRequired}
                onChange={(e) => setOvRequired(e.target.value)}
                className="admin-input h-10 px-3 font-mono text-[12.5px]"
              />
            </div>
            <div>
              <label htmlFor="sd-ov-grace" className="mb-1 block text-[12px] font-bold text-ink">
                {t('securityDeposits:form.graceHours')}
              </label>
              <input
                id="sd-ov-grace"
                type="number"
                min="0"
                dir="ltr"
                placeholder={t('securityDeposits:form.inheritPlaceholder')}
                value={ovGrace}
                onChange={(e) => setOvGrace(e.target.value)}
                className="admin-input h-10 px-3 font-mono text-[12.5px]"
              />
            </div>
            <div>
              <label htmlFor="sd-ov-cooldown" className="mb-1 block text-[12px] font-bold text-ink">
                {t('securityDeposits:form.cooldownHours')}
              </label>
              <input
                id="sd-ov-cooldown"
                type="number"
                min="0"
                dir="ltr"
                placeholder={t('securityDeposits:form.inheritPlaceholder')}
                value={ovCooldown}
                onChange={(e) => setOvCooldown(e.target.value)}
                className="admin-input h-10 px-3 font-mono text-[12.5px]"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="sd-ov-threshold" className="mb-1 block text-[12px] font-bold text-ink">
                {t('securityDeposits:form.threshold')}
              </label>
              <input
                id="sd-ov-threshold"
                type="number"
                min="0"
                dir="ltr"
                placeholder={t('securityDeposits:form.inheritPlaceholder')}
                value={ovThreshold}
                onChange={(e) => setOvThreshold(e.target.value)}
                className="admin-input h-10 px-3 font-mono text-[12.5px]"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="sd-ov-reason" className="mb-1 block text-[12px] font-bold text-ink">
                {t('securityDeposits:form.reason')}
              </label>
              <textarea
                id="sd-ov-reason"
                rows={2}
                value={ovReason}
                onChange={(e) => setOvReason(e.target.value)}
                className="admin-input resize-none px-3 py-2 text-[12.5px]"
              />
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
