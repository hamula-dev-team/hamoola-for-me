import { useTranslation } from 'react-i18next';
import { AppIcon } from './icons/AppIcon.tsx';

export interface SupportSectionProps {
  compact?: boolean;
}

const WHATSAPP_SUPPORT_URL = 'https://wa.me/967770000000';
const TOLL_FREE_HREF = 'tel:8000000';
const TOLL_FREE_DISPLAY = '8000000';

export function SupportSection({ compact = false }: SupportSectionProps) {
  const { t } = useTranslation('common');

  return (
    <section
      aria-label={t('support.title')}
      className={`rounded-2xl border border-line-subtle bg-surface ${
        compact ? 'p-4' : 'p-5'
      }`}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="text-[13.5px] font-extrabold text-ink">
            {t('support.title')}
          </h3>
          <p className="mt-0.5 text-[12px] text-ink-muted">
            {t('support.subtitle')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href={WHATSAPP_SUPPORT_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-success-border bg-success-soft px-3.5 text-[12px] font-bold text-success-strong transition-colors hover:opacity-90"
          >
            <AppIcon name="message-circle" size="xs" />
            <span>{t('support.whatsappBtn')}</span>
          </a>

          <a
            href={TOLL_FREE_HREF}
            dir="ltr"
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-primary-border bg-primary-soft px-3.5 text-[12px] font-bold text-primary-text transition-colors hover:opacity-90"
          >
            <AppIcon name="phone" size="xs" />
            <span>
              {t('support.tollFreeBtn', { number: TOLL_FREE_DISPLAY })}
            </span>
          </a>
        </div>
      </div>
    </section>
  );
}
