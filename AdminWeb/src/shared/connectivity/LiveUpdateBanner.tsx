import { useTranslation } from 'react-i18next';
import { AppIcon } from '../components/icons/AppIcon.tsx';

interface LiveUpdateBannerProps {
  visible: boolean;
  onRefresh: () => void;
  onDismiss: () => void;
}

/**
 * Non-destructive floating banner shown when live SignalR/SSE updates arrive while
 * the user has unsaved (`isDirty`) edits open, preserving form state until confirmed.
 */
export function LiveUpdateBanner({
  visible,
  onRefresh,
  onDismiss,
}: LiveUpdateBannerProps) {
  const { t, i18n } = useTranslation('common');

  if (!visible) {
    return null;
  }

  const isAr = !i18n.language.toLowerCase().startsWith('en');

  return (
    <div
      role="status"
      aria-live="polite"
      dir={isAr ? 'rtl' : 'ltr'}
      className="pointer-events-none fixed inset-x-0 top-14 z-[84] flex justify-center px-4"
    >
      <div className="pointer-events-auto flex flex-wrap items-center gap-2.5 rounded-[12px] border border-primary-border bg-surface px-4 py-2 text-[12.5px] font-bold text-ink shadow-md">
        <AppIcon name="refreshCw" size="sm" className="shrink-0 text-primary-text" />
        <span>{t('liveUpdate.banner')}</span>
        <button
          type="button"
          onClick={onRefresh}
          className="cursor-pointer rounded-[8px] bg-primary px-3 py-1 text-[12px] font-bold text-on-accent transition-colors hover:bg-primary-hover"
        >
          {t('liveUpdate.refreshButton')}
        </button>
        <button
          type="button"
          onClick={onDismiss}
          aria-label={t('liveUpdate.dismissAria')}
          className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-md text-ink-muted hover:bg-surface-hover hover:text-ink"
        >
          <AppIcon name="x" size="xs" />
        </button>
      </div>
    </div>
  );
}
