import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { StatusBadge } from '../../../shared/components/ui/StatusBadge.tsx';
import type {
  FinancialProviderDto,
  PlatformAccountFormInput,
} from '../types/providers.types.ts';
import { ProviderBrandBadge } from './ProviderBrandBadge.tsx';

export interface PlatformAccountPreviewCardProps {
  provider?: FinancialProviderDto;
  form: PlatformAccountFormInput;
  isArabic: boolean;
}

/** Compact live preview showing how shippers and carriers will see this treasury account. */
export function PlatformAccountPreviewCard({
  provider,
  form,
  isArabic,
}: PlatformAccountPreviewCardProps) {
  const { t } = useTranslation(['providers']);
  const displayName =
    (isArabic ? form.accountDisplayNameAr : form.accountDisplayNameEn).trim() ||
    t('providers:pages.previewEmptyName');
  const holder =
    form.accountHolderName.trim() || t('providers:pages.previewEmptyHolder');

  return (
    <aside className="admin-surface-card overflow-hidden">
      <div className="h-1.5 w-full bg-primary" aria-hidden="true" />
      <div className="space-y-3.5 p-5">
        <p className="text-[12px] font-bold text-ink-muted">
          {t('providers:pages.sections.livePreview')}
        </p>

        <div className="space-y-3 rounded-[14px] border border-line-subtle bg-surface-subtle p-4">
          <div className="flex items-center gap-3">
            {provider ? (
              <ProviderBrandBadge
                providerCode={provider.providerCode}
                category={provider.providerCategory}
                logoUrl={provider.logoUrl}
                alt={displayName}
                size="lg"
              />
            ) : (
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[14px] border border-primary-border bg-primary-soft text-primary-text">
                <AppIcon name="wallet" size="md" />
              </span>
            )}
            <div className="min-w-0 flex-1">
              <p className="line-clamp-2 text-[14.5px] font-bold leading-snug text-ink">
                {displayName}
              </p>
              <p className="mt-0.5 truncate text-[12px] text-ink-muted">
                {holder}
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 rounded-[10px] border border-line-subtle bg-surface px-3 py-2">
            <span
              dir="ltr"
              className="truncate font-mono text-[13.5px] font-extrabold text-primary-text tabular-nums"
            >
              {form.accountNumberOrIdentifier.trim() || '••••••••'}
            </span>
            <span className="shrink-0 rounded-md bg-primary-soft px-2 py-0.5 font-mono text-[11px] font-bold text-primary-text">
              {form.currencyCode || 'YER'}
            </span>
          </div>

          <div className="flex items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1">
              {form.isAllowedForTopup && (
                <span className="rounded bg-success-soft px-1.5 py-0.5 text-[10.5px] font-bold text-success-strong">
                  {t('providers:treasury.topupShort')}
                </span>
              )}
              {form.isAllowedForPayoutSource && (
                <span className="rounded bg-info-soft px-1.5 py-0.5 text-[10.5px] font-bold text-info-strong">
                  {t('providers:treasury.payoutShort')}
                </span>
              )}
            </div>
            <StatusBadge
              label={
                form.isActive
                  ? t('providers:badges.active')
                  : t('providers:badges.inactive')
              }
              tone={form.isActive ? 'success' : 'neutral'}
              showDot
            />
          </div>
        </div>
      </div>
    </aside>
  );
}
