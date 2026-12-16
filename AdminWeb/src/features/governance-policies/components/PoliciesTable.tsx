import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { EmptyState } from '../../../shared/components/ui/EmptyState.tsx';
import { StatusBadge } from '../../../shared/components/ui/StatusBadge.tsx';
import {
  ACTOR_CAPABILITY_KEYS,
  isActorColumnSystemLocked,
  isLastActiveOptionAcrossAnyActor,
  type ActorOperationPolicyDto,
  type MatrixActorKey,
  type PoliciesTabKey,
  type PublishingPolicyMatrixDto,
} from '../types/policies.types.ts';

export interface PoliciesTableProps {
  tab: PoliciesTabKey;
  matrixRows: PublishingPolicyMatrixDto[];
  allMatrixRows: PublishingPolicyMatrixDto[];
  actorRows: ActorOperationPolicyDto[];
  loading: boolean;
  apiUnavailable: boolean;
  hasActiveFilters: boolean;
  togglingCode: string | null;
  onEditMatrix: (row: PublishingPolicyMatrixDto) => void;
  onToggleMatrix: (row: PublishingPolicyMatrixDto) => void;
  onReorderMatrix: (orderedCodes: string[]) => void;
  onEditActor: (row: ActorOperationPolicyDto) => void;
  onToggleActor: (row: ActorOperationPolicyDto) => void;
  onClearFilters: () => void;
  onRetry: () => void;
}

function formatCommissionPercent(rate: number): string {
  const pct = Number((rate * 100).toFixed(2));
  return `${pct}%`;
}

/** Full-width 100% Governance Policy Matrix & Actor Operations table (fixed system rows, no add/delete). */
export function PoliciesTable({
  tab,
  matrixRows,
  allMatrixRows,
  actorRows,
  loading,
  apiUnavailable,
  hasActiveFilters,
  togglingCode,
  onEditMatrix,
  onToggleMatrix,
  onReorderMatrix,
  onEditActor,
  onToggleActor,
  onClearFilters,
  onRetry,
}: PoliciesTableProps) {
  const { t, i18n } = useTranslation(['policies', 'common']);
  const isArabic = i18n.language === 'ar';
  const [draggingCode, setDraggingCode] = useState<string | null>(null);
  const [dragOverCode, setDragOverCode] = useState<string | null>(null);

  const rowCount = tab === 'actors' ? actorRows.length : matrixRows.length;

  if (loading) {
    return (
      <div className="admin-surface-card overflow-hidden rounded-[16px] border border-line-subtle bg-surface">
        <div className="divide-y divide-line-subtle">
          {[1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="flex items-center justify-between gap-4 px-5 py-4"
            >
              <div className="space-y-2">
                <div className="h-4 w-44 animate-pulse rounded bg-line-subtle" />
                <div className="h-3 w-28 animate-pulse rounded bg-canvas" />
              </div>
              <div className="h-6 w-28 animate-pulse rounded-full bg-canvas" />
              <div className="h-6 w-28 animate-pulse rounded-full bg-canvas" />
              <div className="h-8 w-20 animate-pulse rounded-lg bg-line-subtle" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (rowCount === 0) {
    if (hasActiveFilters) {
      return (
        <EmptyState
          icon="search"
          title={t('policies:empty.noFilterMatchesTitle')}
          description={t('policies:empty.noFilterMatchesDescription')}
          actionLabel={t('common:actions.resetFilters')}
          onAction={onClearFilters}
        />
      );
    }

    return (
      <EmptyState
        icon="shieldCheck"
        title={t('policies:empty.noBackendTitle')}
        description={t('policies:empty.noBackendDescription')}
        actionLabel={apiUnavailable ? t('common:actions.refresh') : undefined}
        onAction={apiUnavailable ? onRetry : undefined}
      />
    );
  }

  const handleDropOn = (
    targetCode: string,
    orderedCodes: string[],
  ) => {
    if (!draggingCode || draggingCode === targetCode) {
      setDraggingCode(null);
      setDragOverCode(null);
      return;
    }
    const fromIdx = orderedCodes.indexOf(draggingCode);
    const toIdx = orderedCodes.indexOf(targetCode);
    if (fromIdx === -1 || toIdx === -1) {
      setDraggingCode(null);
      setDragOverCode(null);
      return;
    }
    const next = [...orderedCodes];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    onReorderMatrix(next);
    setDraggingCode(null);
    setDragOverCode(null);
  };

  if (tab === 'actors') {
    return (
      <div className="overflow-hidden rounded-[16px] border border-line-subtle bg-surface admin-surface-card">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[920px] border-collapse text-start">
            <thead>
              <tr className="border-b border-line-subtle bg-surface-subtle text-[12px] font-bold text-ink-secondary">
                <th className="px-4 py-3 text-start">
                  {t('policies:columns.actorRole')}
                </th>
                <th className="px-4 py-3 text-start">
                  {t('policies:columns.ownerCommission')}
                </th>
                <th className="px-4 py-3 text-start">
                  {t('policies:columns.providerCommission')}
                </th>
                <th className="px-4 py-3 text-start">
                  {t('policies:columns.capabilities')}
                </th>
                <th className="px-4 py-3 text-start">
                  {t('policies:columns.overrides')}
                </th>
                <th className="px-4 py-3 text-start">
                  {t('policies:columns.status')}
                </th>
                <th className="w-36 px-4 py-3 text-end">
                  {t('policies:columns.actions')}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line-subtle">
              {actorRows.map((row) => {
                const primaryName = isArabic ? row.nameAr : row.nameEn;
                const secondaryName = isArabic ? row.nameEn : row.nameAr;
                const enabledCaps = ACTOR_CAPABILITY_KEYS.filter(
                  (key) => row[key],
                );

                return (
                  <tr
                    key={row.actorRoleCode}
                    className={`transition-colors ${
                      row.isActive
                        ? 'hover:bg-surface-subtle'
                        : 'bg-surface-subtle/60 opacity-75'
                    }`}
                  >
                    <td className="px-4 py-3.5">
                      <p className="text-[14px] font-bold text-ink">
                        {primaryName}
                      </p>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-[11px] font-semibold text-ink-muted">
                          {row.actorRoleCode}
                        </span>
                        <span className="text-[11.5px] text-ink-faint">•</span>
                        <span className="text-[12px] text-ink-muted">
                          {secondaryName}
                        </span>
                      </div>
                    </td>

                    <td className="px-4 py-3.5">
                      <span
                        dir="ltr"
                        className="inline-flex rounded-md bg-primary-soft px-2.5 py-1 font-mono text-[13px] font-bold text-primary-text tabular-nums"
                      >
                        {formatCommissionPercent(row.ownerCommissionRate)}
                      </span>
                    </td>

                    <td className="px-4 py-3.5">
                      <span
                        dir="ltr"
                        className="inline-flex rounded-md bg-canvas px-2.5 py-1 font-mono text-[13px] font-bold text-ink tabular-nums"
                      >
                        {formatCommissionPercent(row.providerCommissionRate)}
                      </span>
                    </td>

                    <td className="px-4 py-3.5">
                      <div className="flex flex-wrap gap-1">
                        {enabledCaps.slice(0, 3).map((capKey) => (
                          <span
                            key={capKey}
                            className="inline-flex rounded-md border border-line-subtle bg-surface-subtle px-2 py-0.5 text-[11.5px] font-semibold text-ink-body"
                          >
                            {t(`policies:capabilities.${capKey}`)}
                          </span>
                        ))}
                        {enabledCaps.length > 3 && (
                          <span className="inline-flex rounded-md bg-primary-soft px-2 py-0.5 text-[11.5px] font-bold text-primary-text">
                            +{enabledCaps.length - 3}
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="px-4 py-3.5">
                      {row.maxPublishedLoadsOverride === null &&
                      row.maxPendingBidsOverride === null ? (
                        <span className="text-[12.5px] font-medium text-ink-muted">
                          {t('policies:badges.globalDefault')}
                        </span>
                      ) : (
                        <div className="flex flex-wrap gap-1">
                          {row.maxPublishedLoadsOverride !== null && (
                            <StatusBadge
                              label={t('policies:badges.loadsCap', {
                                count: row.maxPublishedLoadsOverride,
                              })}
                              tone="info"
                            />
                          )}
                          {row.maxPendingBidsOverride !== null && (
                            <StatusBadge
                              label={t('policies:badges.bidsCap', {
                                count: row.maxPendingBidsOverride,
                              })}
                              tone="warning"
                            />
                          )}
                        </div>
                      )}
                    </td>

                    <td className="px-4 py-3.5">
                      <StatusBadge
                        label={
                          row.isActive
                            ? t('policies:badges.active')
                            : t('policies:badges.inactive')
                        }
                        tone={row.isActive ? 'success' : 'neutral'}
                        showDot
                      />
                    </td>

                    <td className="px-4 py-3.5">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => onEditActor(row)}
                          aria-label={`${t('common:actions.edit')} ${primaryName}`}
                          className="inline-flex h-9 items-center gap-1.5 rounded-[10px] border border-line bg-surface px-2.5 text-[12.5px] font-semibold text-ink transition hover:bg-surface-subtle cursor-pointer"
                        >
                          <AppIcon name="edit" size="xs" />
                          <span>{t('common:actions.edit')}</span>
                        </button>

                        <button
                          type="button"
                          role="switch"
                          aria-checked={row.isActive}
                          aria-label={`${t('policies:columns.status')} ${primaryName}`}
                          disabled={togglingCode === row.actorRoleCode}
                          onClick={() => onToggleActor(row)}
                          className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border border-transparent transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                            togglingCode === row.actorRoleCode
                              ? 'cursor-not-allowed opacity-50'
                              : 'cursor-pointer'
                          } ${row.isActive ? 'bg-primary' : 'bg-line'}`}
                        >
                          <span
                            className={`inline-block h-5 w-5 rounded-full bg-on-accent shadow-xs transition-transform ${
                              row.isActive
                                ? 'translate-x-5 rtl:-translate-x-5'
                                : 'translate-x-0.5 rtl:-translate-x-0.5'
                            }`}
                          />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  // Matrix Tabs: Audience, Distribution, Pricing
  const matrixTab = tab;
  const sorted = [...matrixRows].sort((a, b) => a.sortOrder - b.sortOrder);
  const orderedCodes = sorted.map((r) => r.code);

  const policyColLabel =
    matrixTab === 'audience'
      ? t('policies:columns.policyAudience')
      : matrixTab === 'distribution'
        ? t('policies:columns.policyDistribution')
        : t('policies:columns.policyPricing');

  const renderActorCell = (
    row: PublishingPolicyMatrixDto,
    actor: MatrixActorKey,
  ) => {
    if (isActorColumnSystemLocked(matrixTab, row.code, actor)) {
      return (
        <StatusBadge
          label={t('policies:badges.systemLocked')}
          tone="neutral"
          locked
          title={t('policies:drawer.systemLockedHint')}
        />
      );
    }

    const allowed =
      actor === 'individual'
        ? row.allowedForIndividualShipper
        : actor === 'commercial'
          ? row.allowedForCommercialShipper
          : row.allowedForOutboundPartner;

    const isDefault =
      actor === 'individual'
        ? row.isDefaultForIndividualShipper
        : actor === 'commercial'
          ? row.isDefaultForCommercialShipper
          : row.isDefaultForOutboundPartner;

    if (allowed && isDefault) {
      return (
        <StatusBadge
          label={t('policies:badges.allowedDefault')}
          tone="success"
          showDot
        />
      );
    }
    if (allowed) {
      return (
        <StatusBadge label={t('policies:badges.allowedOnly')} tone="info" />
      );
    }
    return (
      <StatusBadge label={t('policies:badges.notAllowed')} tone="neutral" />
    );
  };

  return (
    <div className="overflow-hidden rounded-[16px] border border-line-subtle bg-surface admin-surface-card">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[900px] border-collapse text-start">
          <thead>
            <tr className="border-b border-line-subtle bg-surface-subtle text-[12px] font-bold text-ink-secondary">
              <th className="w-16 px-4 py-3 text-start">
                {t('policies:columns.order')}
              </th>
              <th className="px-4 py-3 text-start">{policyColLabel}</th>
              <th className="px-4 py-3 text-start">
                {t('policies:columns.individualShipper')}
              </th>
              <th className="px-4 py-3 text-start">
                {t('policies:columns.commercialShipper')}
              </th>
              <th className="px-4 py-3 text-start">
                {t('policies:columns.outboundPartner')}
              </th>
              <th className="px-4 py-3 text-start">
                {t('policies:columns.status')}
              </th>
              <th className="w-36 px-4 py-3 text-end">
                {t('policies:columns.actions')}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line-subtle">
            {sorted.map((row) => {
              const primaryName = isArabic ? row.nameAr : row.nameEn;
              const isLastForActor = isLastActiveOptionAcrossAnyActor(
                row,
                allMatrixRows,
              );
              const toggleDisabled =
                togglingCode === row.code || isLastForActor;

              return (
                <tr
                  key={row.code}
                  draggable={!hasActiveFilters}
                  onDragStart={() => {
                    if (!hasActiveFilters) setDraggingCode(row.code);
                  }}
                  onDragOver={(e) => {
                    if (!hasActiveFilters) {
                      e.preventDefault();
                      setDragOverCode(row.code);
                    }
                  }}
                  onDragLeave={() => {
                    if (dragOverCode === row.code) setDragOverCode(null);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (!hasActiveFilters) handleDropOn(row.code, orderedCodes);
                  }}
                  onDragEnd={() => {
                    setDraggingCode(null);
                    setDragOverCode(null);
                  }}
                  className={`transition-colors ${
                    row.isActive
                      ? 'hover:bg-surface-subtle'
                      : 'bg-surface-subtle/60 opacity-75'
                  } ${dragOverCode === row.code ? 'outline-2 outline-dashed outline-primary' : ''}`}
                >
                  <td className="px-4 py-3.5">
                    <div className="flex items-center gap-1.5 text-[12.5px] font-semibold text-ink-muted tabular-nums">
                      <span
                        aria-label={t('policies:columns.dragAria')}
                        className={`text-ink-faint ${hasActiveFilters ? 'cursor-not-allowed opacity-40' : 'cursor-grab'}`}
                      >
                        <AppIcon name="gripVertical" size="xs" />
                      </span>
                      <span>{row.sortOrder}</span>
                    </div>
                  </td>

                  <td className="px-4 py-3.5">
                    <p className="text-[14px] font-bold text-ink">
                      {primaryName}
                    </p>
                    <p className="mt-0.5 font-mono text-[11.5px] font-semibold text-ink-muted">
                      {row.code}
                    </p>
                  </td>

                  <td className="px-4 py-3.5">
                    {renderActorCell(row, 'individual')}
                  </td>

                  <td className="px-4 py-3.5">
                    {renderActorCell(row, 'commercial')}
                  </td>

                  <td className="px-4 py-3.5">
                    {renderActorCell(row, 'outbound')}
                  </td>

                  <td className="px-4 py-3.5">
                    {isLastForActor ? (
                      <StatusBadge
                        label={t('policies:badges.lastActorOption')}
                        tone="info"
                        locked
                      />
                    ) : (
                      <StatusBadge
                        label={
                          row.isActive
                            ? t('policies:badges.active')
                            : t('policies:badges.inactive')
                        }
                        tone={row.isActive ? 'success' : 'neutral'}
                        showDot
                      />
                    )}
                  </td>

                  <td className="px-4 py-3.5">
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => onEditMatrix(row)}
                        aria-label={`${t('common:actions.edit')} ${primaryName}`}
                        className="inline-flex h-9 items-center gap-1.5 rounded-[10px] border border-line bg-surface px-2.5 text-[12.5px] font-semibold text-ink transition hover:bg-surface-subtle cursor-pointer"
                      >
                        <AppIcon name="edit" size="xs" />
                        <span>{t('common:actions.edit')}</span>
                      </button>

                      <button
                        type="button"
                        role="switch"
                        aria-checked={row.isActive}
                        aria-label={`${t('policies:columns.status')} ${primaryName}`}
                        disabled={toggleDisabled}
                        title={
                          isLastForActor
                            ? t('policies:badges.lastActorOption')
                            : undefined
                        }
                        onClick={() => onToggleMatrix(row)}
                        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border border-transparent transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                          toggleDisabled
                            ? 'cursor-not-allowed opacity-50'
                            : 'cursor-pointer'
                        } ${row.isActive ? 'bg-primary' : 'bg-line'}`}
                      >
                        <span
                          className={`inline-block h-5 w-5 rounded-full bg-on-accent shadow-xs transition-transform ${
                            row.isActive
                              ? 'translate-x-5 rtl:-translate-x-5'
                              : 'translate-x-0.5 rtl:-translate-x-0.5'
                          }`}
                        />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
