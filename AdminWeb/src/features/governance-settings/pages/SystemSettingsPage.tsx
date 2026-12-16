import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { AdminShell } from '../../../shared/components/layout/AdminShell.tsx';
import { EmptyState } from '../../../shared/components/ui/EmptyState.tsx';
import { KpiCard } from '../../../shared/components/ui/KpiCard.tsx';
import { StatusBadge } from '../../../shared/components/ui/StatusBadge.tsx';
import {
  ToastBanner,
  type ToastItem,
} from '../../../shared/components/ui/ToastBanner.tsx';
import { CatalogApiError } from '../../cargo-catalogs/api/cargoCatalogsApi.ts';
import { settingsApi } from '../api/settingsApi.ts';
import { SettingsAuditLogView } from '../components/SettingsAuditLogView.tsx';
import { SettingsDiffDrawer } from '../components/SettingsDiffDrawer.tsx';
import { SettingsGroupForm } from '../components/SettingsGroupForm.tsx';
import { SettingsPublishModal } from '../components/SettingsPublishModal.tsx';
import { validateSystemSettingsDraft } from '../schemas/settingsValidation.ts';
import {
  computeSettingsDiff,
  snapshotToDraft,
  type SettingsTabKey,
  type SettingsValidationError,
  type SystemSettingsAuditLogDto,
  type SystemSettingsFormDraft,
  type SystemSettingsSnapshotDto,
} from '../types/settings.types.ts';

const SETTINGS_TABS: readonly SettingsTabKey[] = [
  'scheduling',
  'loadLimits',
  'marketplace',
  'reversalsFinance',
  'auditLog',
] as const;

/** Screen: Central Versioned System Settings & Append-Only Audit Log (SuperAdmin Only). */
export function SystemSettingsPage() {
  const { t } = useTranslation(['settings', 'common']);

  const [activeTab, setActiveTab] = useState<SettingsTabKey>('scheduling');
  const [currentSnapshot, setCurrentSnapshot] =
    useState<SystemSettingsSnapshotDto | null>(null);
  const [draft, setDraft] = useState<SystemSettingsFormDraft | null>(null);
  const [auditLogs, setAuditLogs] = useState<SystemSettingsAuditLogDto[]>([]);
  const [auditSearch, setAuditSearch] = useState('');
  const [inspectedAuditEntry, setInspectedAuditEntry] =
    useState<SystemSettingsAuditLogDto | null>(null);

  const [loading, setLoading] = useState(true);

  const [changeReason, setChangeReason] = useState('');
  const [validationError, setValidationError] =
    useState<SettingsValidationError | null>(null);
  const [publishConfirmOpen, setPublishConfirmOpen] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const pushToast = (tone: ToastItem['tone'], message: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-2), { id, tone, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 4500);
  };

  useEffect(() => {
    let cancelled = false;
    async function loadInitial() {
      const [snapRes, auditRes] = await Promise.allSettled([
        settingsApi.getCurrentSnapshot(),
        settingsApi.listAuditLog(),
      ]);
      if (cancelled) return;

      if (snapRes.status === 'fulfilled') {
        setCurrentSnapshot(snapRes.value);
        setDraft(snapshotToDraft(snapRes.value));
      }
      if (auditRes.status === 'fulfilled') {
        setAuditLogs(auditRes.value);
      }
      setLoading(false);
    }
    void loadInitial();
    return () => {
      cancelled = true;
    };
  }, []);

  const refreshAll = async () => {
    setLoading(true);
    const [snapRes, auditRes] = await Promise.allSettled([
      settingsApi.getCurrentSnapshot(),
      settingsApi.listAuditLog(),
    ]);

    if (snapRes.status === 'fulfilled') {
      setCurrentSnapshot(snapRes.value);
      setDraft(snapshotToDraft(snapRes.value));
    }
    if (auditRes.status === 'fulfilled') {
      setAuditLogs(auditRes.value);
    }
    setChangeReason('');
    setValidationError(null);
    setLoading(false);
  };

  const diffs = computeSettingsDiff(currentSnapshot, draft);
  const changedFieldSet = new Set(diffs.map((d) => d.field));
  const currentVersion = currentSnapshot?.settingsVersion ?? 0;
  const nextVersion = currentVersion + 1;

  const handleDraftPatch = (patch: Partial<SystemSettingsFormDraft>) => {
    setValidationError(null);
    setDraft((prev) => (prev ? { ...prev, ...patch } : prev));
  };

  const handleResetDraft = () => {
    if (!currentSnapshot) return;
    setDraft(snapshotToDraft(currentSnapshot));
    setChangeReason('');
    setValidationError(null);
    pushToast('info', t('settings:toasts.draftReset'));
  };

  const handleRequestPublish = () => {
    if (!draft) return;
    const err = validateSystemSettingsDraft(draft, changeReason);
    if (err) {
      setValidationError(err);
      if (err.field !== 'changeReason') {
        setActiveTab(err.tab);
      }
      return;
    }
    setPublishConfirmOpen(true);
  };

  const handleConfirmPublish = async () => {
    if (!draft) return;
    setPublishing(true);
    try {
      const published = await settingsApi.publishNewVersion(
        draft,
        changeReason,
      );
      setPublishConfirmOpen(false);
      pushToast(
        'success',
        t('settings:toasts.published', { version: published.settingsVersion }),
      );
      await refreshAll();
    } catch (err) {
      setPublishConfirmOpen(false);
      if (err instanceof CatalogApiError) {
        if (err.kind === 'apiUnavailable') {
          pushToast('error', t('common:errors.network.apiUnavailable'));
        } else if (err.kind === 'conflict') {
          pushToast('error', t('common:errors.http.conflict'));
        } else if (err.kind === 'forbidden') {
          pushToast('error', t('common:errors.http.forbidden'));
        } else {
          pushToast('error', err.message || t('common:errors.unknown'));
        }
      } else {
        pushToast('error', t('common:errors.unknown'));
      }
    } finally {
      setPublishing(false);
    }
  };

  const syncLabelText = currentVersion
    ? `${t('settings:syncLabel')} v${currentVersion}`
    : t('settings:syncLabel');

  return (
    <AdminShell
      breadcrumb={[
        t('common:nav.groups.governance'),
        t('settings:pageTitle'),
      ]}
      allowedRoles={['SuperAdmin']}
      syncVersionLabel={syncLabelText}
    >
      <div className={`space-y-6 ${diffs.length > 0 ? 'pb-28' : ''}`}>
        {/* Page Header + Active Version Badge */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1.5">
            <h1 className="text-[24px] font-bold tracking-tight text-ink">
              {t('settings:pageTitle')}
            </h1>
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge
                label={
                  currentVersion
                    ? t('settings:currentVersionBadge', {
                        version: currentVersion,
                      })
                    : t('settings:noVersionYet')
                }
                tone={currentVersion ? 'info' : 'neutral'}
                showDot={Boolean(currentVersion)}
              />
              {currentSnapshot && (
                <span className="text-[12.5px] font-medium text-ink-muted">
                  {t('settings:effectiveSince', {
                    date: currentSnapshot.effectiveFromUtc
                      .slice(0, 16)
                      .replace('T', ' '),
                    role: currentSnapshot.createdByRole,
                  })}
                </span>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => void refreshAll()}
            className="inline-flex h-10 items-center gap-2 self-start rounded-[10px] border border-line bg-surface px-3.5 text-[13.5px] font-semibold text-ink-body transition hover:bg-surface-subtle cursor-pointer sm:self-auto"
          >
            <AppIcon name="refresh" size="xs" />
            <span>{t('common:actions.refresh')}</span>
          </button>
        </div>

        {/* 4 Interactive KPI Summary Cards */}
        <section
          aria-label="System Settings Summary KPIs"
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
        >
          <KpiCard
            label={t('settings:kpi.currentVersion')}
            value={currentVersion ? `v${currentVersion}` : '—'}
            subtitle={t('settings:kpi.currentVersionSub')}
            icon="sliders"
            tone="indigo"
            loading={loading}
            active={activeTab === 'scheduling'}
            onClick={() => setActiveTab('scheduling')}
          />

          <KpiCard
            label={t('settings:kpi.auditVersions')}
            value={auditLogs.length}
            subtitle={t('settings:kpi.auditVersionsSub')}
            icon="fileText"
            tone="default"
            loading={loading}
            active={activeTab === 'auditLog'}
            onClick={() => setActiveTab('auditLog')}
          />

          <KpiCard
            label={t('settings:kpi.pendingChanges')}
            value={diffs.length}
            subtitle={t('settings:kpi.pendingChangesSub')}
            icon="edit"
            tone={diffs.length > 0 ? 'copper' : 'default'}
            loading={loading}
          />

          <KpiCard
            label={t('settings:kpi.slaSummary')}
            value={
              currentSnapshot
                ? `${currentSnapshot.topupReceiptReviewSlaMinutes} / ${currentSnapshot.payoutReviewSlaMinutes}`
                : '—'
            }
            subtitle={t('settings:kpi.slaSummarySub', {
              topup: currentSnapshot?.topupReceiptReviewSlaMinutes ?? 0,
              payout: currentSnapshot?.payoutReviewSlaMinutes ?? 0,
            })}
            icon="shieldCheck"
            tone="emerald"
            loading={loading}
            active={activeTab === 'reversalsFinance'}
            onClick={() => setActiveTab('reversalsFinance')}
          />
        </section>

        {/* 5 Underline Navigation Tabs */}
        <div className="border-b border-line">
          <nav
            aria-label={t('settings:pageTitle')}
            className="flex flex-wrap gap-1 sm:gap-2"
          >
            {SETTINGS_TABS.map((tabKey) => {
              const selected = activeTab === tabKey;
              const hasTabError = validationError?.tab === tabKey;
              return (
                <button
                  key={tabKey}
                  type="button"
                  onClick={() => setActiveTab(tabKey)}
                  className={`inline-flex min-h-[44px] items-center gap-2 border-b-2 px-3.5 py-2.5 text-[13.5px] font-bold transition cursor-pointer ${
                    selected
                      ? 'border-primary text-primary-text'
                      : 'border-transparent text-ink-muted hover:border-line hover:text-ink'
                  }`}
                >
                  <span>{t(`settings:tabs.${tabKey}`)}</span>
                  {tabKey === 'auditLog' && (
                    <span
                      className={`rounded-full px-2 py-0.5 font-mono text-[11px] font-bold tabular-nums ${
                        selected
                          ? 'bg-primary-soft text-primary-text'
                          : 'bg-surface-muted text-ink-secondary'
                      }`}
                    >
                      {auditLogs.length}
                    </span>
                  )}
                  {hasTabError && (
                    <span className="h-2 w-2 rounded-full bg-danger" />
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Active Tab Content */}
        {activeTab === 'auditLog' ? (
          <SettingsAuditLogView
            logs={auditLogs}
            loading={loading}
            search={auditSearch}
            onSearchChange={setAuditSearch}
            onInspectDiff={setInspectedAuditEntry}
          />
        ) : loading ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {[1, 2, 3, 4].map((idx) => (
              <div
                key={idx}
                className="h-24 animate-pulse rounded-[14px] border border-line-subtle bg-surface p-4"
              />
            ))}
          </div>
        ) : !draft ? (
          <EmptyState
            icon="sliders"
            title={t('settings:empty.noBackendTitle')}
            description={t('settings:empty.noBackendDescription')}
            actionLabel={t('common:actions.refresh')}
            onAction={() => void refreshAll()}
          />
        ) : (
          <SettingsGroupForm
            tab={activeTab}
            draft={draft}
            changedFieldSet={changedFieldSet}
            validationError={validationError}
            onChange={handleDraftPatch}
          />
        )}
      </div>

      {/* Floating Sticky Publish Version Bar (visible whenever settings are modified) */}
      {diffs.length > 0 && draft && (
        <div className="sticky bottom-3 z-20 mx-auto mt-4 rounded-[16px] border border-primary-border bg-surface p-4 shadow-xl">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex-1 space-y-1.5">
              <div className="flex items-center gap-2">
                <StatusBadge
                  label={t('settings:stickyBar.modifiedCount', {
                    count: diffs.length,
                    version: currentVersion,
                  })}
                  tone="warning"
                  showDot
                />
              </div>
              <label htmlFor="set-change-reason" className="sr-only">
                {t('settings:stickyBar.reasonPlaceholder', { nextVersion })}
              </label>
              <input
                id="set-change-reason"
                name="changeReason"
                type="text"
                value={changeReason}
                onChange={(e) => {
                  setValidationError((prev) =>
                    prev?.field === 'changeReason' ? null : prev,
                  );
                  setChangeReason(e.target.value);
                }}
                placeholder={t('settings:stickyBar.reasonPlaceholder', {
                  nextVersion,
                })}
                className={`admin-input min-h-[42px] px-3 text-[13.5px] ${
                  validationError?.field === 'changeReason'
                    ? 'admin-input--error'
                    : ''
                }`}
              />
              {validationError?.field === 'changeReason' && (
                <p
                  role="alert"
                  className="text-[12px] font-semibold text-danger-strong"
                >
                  {t(validationError.messageKey)}
                </p>
              )}
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleResetDraft}
                className="h-10 rounded-[10px] border border-line bg-surface px-4 text-[13.5px] font-semibold text-ink-secondary transition hover:bg-surface-subtle cursor-pointer"
              >
                {t('settings:stickyBar.resetDraft')}
              </button>

              <button
                type="button"
                onClick={handleRequestPublish}
                className="admin-btn-press inline-flex h-10 items-center gap-2 rounded-[10px] bg-primary px-5 text-[13.5px] font-bold text-on-accent hover:bg-primary-hover cursor-pointer"
              >
                <AppIcon name="check" size="xs" />
                <span>
                  {t('settings:stickyBar.publishButton', { nextVersion })}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Diff Inspector Drawer */}
      <SettingsDiffDrawer
        entry={inspectedAuditEntry}
        onClose={() => setInspectedAuditEntry(null)}
      />

      {/* Double Confirmation Publish Summary Modal */}
      <SettingsPublishModal
        open={publishConfirmOpen}
        nextVersion={nextVersion}
        diffs={diffs}
        changeReason={changeReason.trim()}
        busy={publishing}
        onConfirm={() => void handleConfirmPublish()}
        onCancel={() => setPublishConfirmOpen(false)}
      />

      <ToastBanner
        toasts={toasts}
        dismissAriaLabel={t('common:actions.close')}
        onDismiss={(id) =>
          setToasts((prev) => prev.filter((item) => item.id !== id))
        }
      />
    </AdminShell>
  );
}
