import { useTranslation } from 'react-i18next';
import { SlideOverDrawer } from '../../../shared/components/ui/SlideOverDrawer.tsx';
import type { SystemSettingsAuditLogDto } from '../types/settings.types.ts';

export interface SettingsDiffDrawerProps {
  entry: SystemSettingsAuditLogDto | null;
  onClose: () => void;
}

function formatSnapshotVal(val: unknown): string {
  if (val === undefined || val === null) return '—';
  if (typeof val === 'boolean') return val ? 'true' : 'false';
  return String(val);
}

/** Read-only Before/After diff inspector for SystemSettingsAuditLog snapshots. */
export function SettingsDiffDrawer({
  entry,
  onClose,
}: SettingsDiffDrawerProps) {
  const { t } = useTranslation(['settings', 'common']);

  if (!entry) return null;

  const subtitle =
    entry.previousSettingsVersion !== null
      ? t('settings:audit.diffDrawerSubtitle', {
          prev: entry.previousSettingsVersion,
          reason: entry.changeReason,
        })
      : t('settings:audit.diffInitialSubtitle', {
          reason: entry.changeReason,
        });

  return (
    <SlideOverDrawer
      open
      title={t('settings:audit.diffDrawerTitle', {
        version: entry.settingsVersion,
      })}
      subtitle={subtitle}
      closeAriaLabel={t('settings:audit.closeAria')}
      onClose={onClose}
      footer={
        <div className="flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="h-10 rounded-[10px] border border-line bg-surface px-4 text-[13.5px] font-semibold text-ink-secondary transition hover:bg-surface-subtle cursor-pointer"
          >
            {t('common:actions.close')}
          </button>
        </div>
      }
    >
      <div className="space-y-3">
        {entry.changedFields.map((field) => {
          const prevVal = entry.previousSnapshotJson?.[field];
          const nextVal = entry.newSnapshotJson?.[field];

          return (
            <div
              key={field}
              className="rounded-[12px] border border-line-subtle bg-surface-subtle p-3.5"
            >
              <p className="text-[13px] font-bold text-ink">
                {t(`settings:fields.${field}`, { defaultValue: field })}
              </p>
              <p className="mt-0.5 font-mono text-[11px] text-ink-muted">
                {field}
              </p>

              <div className="mt-2.5 grid grid-cols-2 gap-2.5">
                <div className="rounded-[10px] border border-danger-border bg-danger-subtle px-3 py-2">
                  <span className="block text-[11px] font-semibold text-danger-strong">
                    {t('settings:audit.beforeCol')}
                  </span>
                  <span
                    dir="ltr"
                    className="mt-0.5 block font-mono text-[13px] font-bold text-ink tabular-nums"
                  >
                    {formatSnapshotVal(prevVal)}
                  </span>
                </div>

                <div className="rounded-[10px] border border-success-border bg-success-soft px-3 py-2">
                  <span className="block text-[11px] font-semibold text-success-strong">
                    {t('settings:audit.afterCol')}
                  </span>
                  <span
                    dir="ltr"
                    className="mt-0.5 block font-mono text-[13px] font-bold text-ink tabular-nums"
                  >
                    {formatSnapshotVal(nextVal)}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </SlideOverDrawer>
  );
}
