import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { EmptyState } from '../../../shared/components/ui/EmptyState.tsx';
import { StatusBadge } from '../../../shared/components/ui/StatusBadge.tsx';
import type { SystemSettingsAuditLogDto } from '../types/settings.types.ts';

export interface SettingsAuditLogViewProps {
  logs: SystemSettingsAuditLogDto[];
  loading: boolean;
  search: string;
  onSearchChange: (val: string) => void;
  onInspectDiff: (entry: SystemSettingsAuditLogDto) => void;
}

/** Append-only immutable audit log view for SystemSettings snapshots. */
export function SettingsAuditLogView({
  logs,
  loading,
  search,
  onSearchChange,
  onInspectDiff,
}: SettingsAuditLogViewProps) {
  const { t } = useTranslation(['settings', 'common']);

  const q = search.trim().toLowerCase();
  const filteredLogs = [...logs]
    .sort((a, b) => b.settingsVersion - a.settingsVersion)
    .filter((entry) => {
      if (!q) return true;
      return (
        `v${entry.settingsVersion}`.toLowerCase().includes(q) ||
        entry.changeReason.toLowerCase().includes(q) ||
        entry.changedByRole.toLowerCase().includes(q) ||
        entry.changedFields.some((f) => f.toLowerCase().includes(q))
      );
    });

  if (loading) {
    return (
      <div className="admin-surface-card overflow-hidden rounded-[16px] border border-line-subtle bg-surface">
        <div className="divide-y divide-line-subtle">
          {[1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="flex items-center justify-between gap-4 px-5 py-4"
            >
              <div className="h-6 w-16 animate-pulse rounded-full bg-line-subtle" />
              <div className="h-4 w-48 animate-pulse rounded bg-line-subtle" />
              <div className="h-8 w-24 animate-pulse rounded-lg bg-line-subtle" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 text-[12px] font-semibold text-ink-secondary">
          <AppIcon name="lock" size="xs" />
          <span>{t('settings:audit.appendOnlyBadge')}</span>
        </span>

        <div className="relative min-w-[260px]">
          <label htmlFor="set-audit-search" className="sr-only">
            {t('settings:audit.searchPlaceholder')}
          </label>
          <span className="pointer-events-none absolute inset-y-0 start-3 flex items-center text-ink-faint">
            <AppIcon name="search" size="xs" />
          </span>
          <input
            id="set-audit-search"
            name="settingsAuditSearch"
            type="search"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={t('settings:audit.searchPlaceholder')}
            className="admin-input h-10 ps-9 text-[13.5px]"
          />
        </div>
      </div>

      {filteredLogs.length === 0 ? (
        search.trim() ? (
          <EmptyState
            icon="search"
            title={t('settings:empty.noFilterMatchesTitle')}
            description={t('settings:empty.noFilterMatchesDescription')}
            actionLabel={t('common:actions.resetFilters')}
            onAction={() => onSearchChange('')}
          />
        ) : (
          <EmptyState
            icon="fileText"
            title={t('settings:empty.noAuditTitle')}
            description={t('settings:empty.noAuditDescription')}
          />
        )
      ) : (
        <div className="admin-surface-card overflow-hidden rounded-[16px] border border-line-subtle bg-surface">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] border-collapse text-start">
              <thead>
                <tr className="border-b border-line-subtle bg-surface-subtle text-[12px] font-bold text-ink-secondary">
                  <th className="w-24 px-4 py-3 text-start">
                    {t('settings:audit.versionCol')}
                  </th>
                  <th className="px-4 py-3 text-start">
                    {t('settings:audit.changedFieldsCol')}
                  </th>
                  <th className="px-4 py-3 text-start">
                    {t('settings:audit.reasonCol')}
                  </th>
                  <th className="px-4 py-3 text-start">
                    {t('settings:audit.actorCol')}
                  </th>
                  <th className="px-4 py-3 text-start">
                    {t('settings:audit.timestampCol')}
                  </th>
                  <th className="w-36 px-4 py-3 text-end">
                    {t('settings:audit.actionsCol')}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line-subtle">
                {filteredLogs.map((entry) => (
                  <tr
                    key={entry.auditId}
                    className="transition-colors hover:bg-surface-subtle"
                  >
                    <td className="px-4 py-3.5">
                      <StatusBadge
                        label={`v${entry.settingsVersion}`}
                        tone="info"
                      />
                    </td>

                    <td className="px-4 py-3.5">
                      <div className="flex flex-wrap gap-1">
                        {entry.changedFields.slice(0, 3).map((field) => (
                          <span
                            key={field}
                            className="inline-flex rounded-md border border-line-subtle bg-surface-subtle px-2 py-0.5 text-[11.5px] font-semibold text-ink-body"
                          >
                            {t(`settings:fields.${field}`, {
                              defaultValue: field,
                            })}
                          </span>
                        ))}
                        {entry.changedFields.length > 3 && (
                          <span className="inline-flex rounded-md bg-primary-soft px-2 py-0.5 text-[11.5px] font-bold text-primary-text">
                            +{entry.changedFields.length - 3}
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="px-4 py-3.5 text-[13px] font-medium text-ink">
                      {entry.changeReason}
                    </td>

                    <td className="px-4 py-3.5">
                      <StatusBadge label={entry.changedByRole} tone="neutral" />
                    </td>

                    <td
                      dir="ltr"
                      className="px-4 py-3.5 text-start font-mono text-[12px] text-ink-muted tabular-nums"
                    >
                      {entry.changedAtUtc.slice(0, 19).replace('T', ' ')}
                    </td>

                    <td className="px-4 py-3.5 text-end">
                      <button
                        type="button"
                        onClick={() => onInspectDiff(entry)}
                        className="inline-flex h-9 items-center gap-1.5 rounded-[10px] border border-line bg-surface px-3 text-[12.5px] font-semibold text-primary-text transition hover:bg-primary-soft cursor-pointer"
                      >
                        <AppIcon name="eye" size="xs" />
                        <span>{t('settings:audit.previewDiff')}</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
