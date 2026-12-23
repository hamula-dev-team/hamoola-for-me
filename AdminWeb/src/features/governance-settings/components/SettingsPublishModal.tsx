import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import type { SettingDiffEntry } from '../types/settings.types.ts';

export interface SettingsPublishModalProps {
  open: boolean;
  nextVersion: number;
  diffs: SettingDiffEntry[];
  changeReason: string;
  busy: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/** Confirmation summary dialog before publishing an immutable SystemSettings snapshot. */
export function SettingsPublishModal({
  open,
  nextVersion,
  diffs,
  changeReason,
  busy,
  onConfirm,
  onCancel,
}: SettingsPublishModalProps) {
  const { t } = useTranslation(['settings', 'common']);

  if (!open) return null;

  return (
    <div
      className="admin-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-scrim p-4 backdrop-blur-[1px]"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="set-publish-title"
      onClick={() => {
        if (!busy) onCancel();
      }}
    >
      <div
        className="admin-modal-panel w-full max-w-lg rounded-[18px] border border-line-subtle bg-surface p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-primary-soft text-primary-text">
            <AppIcon name="shieldCheck" size="md" />
          </div>
          <div>
            <h2
              id="set-publish-title"
              className="text-[16px] font-bold text-ink"
            >
              {t('settings:confirm.publishTitle', { nextVersion })}
            </h2>
            <p className="mt-1 text-[13.5px] leading-relaxed text-ink-secondary">
              {t('settings:confirm.publishDescription')}
            </p>
          </div>
        </div>

        <div className="mt-4 max-h-56 space-y-2 overflow-y-auto rounded-[12px] border border-line-subtle bg-surface-subtle p-3">
          {diffs.map((item) => (
            <div
              key={item.field}
              className="flex items-center justify-between gap-2 rounded-[9px] border border-line-subtle bg-surface px-3 py-2 text-[12.5px]"
            >
              <span className="font-bold text-ink">
                {t(`settings:fields.${item.field}`, {
                  defaultValue: item.field,
                })}
              </span>
              <div
                dir="ltr"
                className="flex shrink-0 items-center gap-1.5 font-mono text-[12px] tabular-nums"
              >
                <span className="rounded bg-danger-soft px-1.5 py-0.5 font-semibold text-danger-strong">
                  {String(item.previousValue)}
                </span>
                <span className="text-ink-faint">→</span>
                <span className="rounded bg-success-soft px-1.5 py-0.5 font-bold text-success-strong">
                  {String(item.newValue)}
                </span>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-3 rounded-[10px] border border-warning-border bg-notice-soft px-3.5 py-2.5 text-[12.5px]">
          <span className="font-bold text-warning-strong">
            {t('settings:confirm.reasonLabel')}:{' '}
          </span>
          <span className="font-medium text-ink">{changeReason}</span>
        </div>

        <div className="mt-5 flex items-center justify-end gap-2.5">
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="h-10 rounded-[10px] border border-line bg-surface px-4 text-[13.5px] font-semibold text-ink-secondary transition hover:bg-surface-subtle cursor-pointer"
          >
            {t('common:actions.cancel')}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onConfirm}
            className="admin-btn-press h-10 rounded-[10px] bg-primary px-5 text-[13.5px] font-bold text-on-accent hover:bg-primary-hover disabled:opacity-60 cursor-pointer"
          >
            {t('settings:stickyBar.publishButton', { nextVersion })}
          </button>
        </div>
      </div>
    </div>
  );
}
