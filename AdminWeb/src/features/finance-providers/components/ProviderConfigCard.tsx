import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { StatusBadge } from '../../../shared/components/ui/StatusBadge.tsx';
import type {
  FinancialProviderConfigDto,
  FinancialProviderDto,
} from '../types/providers.types.ts';
import { ProviderBrandBadge } from './ProviderBrandBadge.tsx';

export interface ProviderConfigCardProps {
  config: FinancialProviderConfigDto;
  provider?: FinancialProviderDto;
  isArabic: boolean;
  onPublishConfig: (baseConfig: FinancialProviderConfigDto) => void;
}

const numberFormatter = new Intl.NumberFormat('en-US', {
  maximumFractionDigits: 2,
});

/** Elevated card displaying one versioned fee & connection configuration record. */
export function ProviderConfigCard({
  config,
  provider,
  isArabic,
  onPublishConfig,
}: ProviderConfigCardProps) {
  const { t } = useTranslation(['providers']);
  const provName = provider
    ? isArabic
      ? provider.nameAr
      : provider.nameEn
    : config.financialProviderId;

  const feeDisplay =
    config.feeType === 'None'
      ? t('providers:feeTypes.None')
      : config.feeType === 'Percentage'
        ? `${numberFormatter.format(config.feeValue)}%`
        : numberFormatter.format(config.feeValue);

  const boundsDisplay =
    config.minOperationAmount === null && config.maxOperationAmount === null
      ? t('providers:cards.notSpecified')
      : `${config.minOperationAmount !== null ? numberFormatter.format(config.minOperationAmount) : '0'} – ${config.maxOperationAmount !== null ? numberFormatter.format(config.maxOperationAmount) : '∞'}`;

  const auditText =
    config.auditReason?.trim() ||
    config.vaultSecretRef?.trim() ||
    t('providers:badges.noValue');

  return (
    <article
      className={`admin-surface-card admin-surface-card-interactive flex h-full flex-col overflow-hidden ${
        config.isCurrent ? '' : 'opacity-80'
      }`}
    >
      <div className="flex flex-1 flex-col gap-4 p-5">
        {/* Header: Brand Logo + Provider + Version Badge */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3.5">
            <ProviderBrandBadge
              providerCode={provider?.providerCode ?? 'CFG'}
              category={provider?.providerCategory ?? 'PaymentGateway'}
              logoUrl={provider?.logoUrl}
              alt={provName}
              size="lg"
            />
            <div className="min-w-0">
              <h3
                className="line-clamp-2 text-[14.5px] font-bold leading-snug text-ink"
                title={provider?.providerCode ? `${provName} (${provider.providerCode})` : provName}
              >
                {provName}
              </h3>
              <p className="mt-0.5 truncate text-[12px] font-medium text-ink-muted">
                {provider ? t(`providers:categories.${provider.providerCategory}`) : '—'}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 flex-col items-end gap-1.5">
            <StatusBadge
              label={
                config.isCurrent
                  ? t('providers:badges.current', { version: config.configVersion })
                  : t('providers:badges.archived', { version: config.configVersion })
              }
              tone={config.isCurrent ? 'success' : 'neutral'}
              showDot={config.isCurrent}
            />
            <span
              dir="ltr"
              className="rounded-full border border-line bg-surface-subtle px-2 py-0.5 font-mono text-[10.5px] font-bold text-ink-secondary"
            >
              {config.currencyCode || t('providers:fields.allCurrenciesScope')}
            </span>
          </div>
        </div>

        {/* Inset Summary Box: Connection, Fees, Bounds */}
        <dl className="divide-y divide-line-subtle rounded-[12px] border border-line-subtle bg-surface-subtle px-3.5 py-1 text-[12.5px]">
          <div className="flex items-center justify-between gap-3 py-2.5">
            <dt className="font-semibold text-ink-muted">
              {t('providers:cards.connectionMode')}
            </dt>
            <dd className="flex flex-wrap items-center justify-end gap-1.5">
              <StatusBadge
                label={t(`providers:modes.${config.integrationMode}`)}
                tone={
                  config.integrationMode === 'ManualReceiptOnly'
                    ? 'neutral'
                    : 'info'
                }
              />
              {config.webhookEnabled && (
                <StatusBadge
                  label={t('providers:badges.webhookOn')}
                  tone="success"
                />
              )}
            </dd>
          </div>

          <div className="flex items-center justify-between gap-3 py-2.5">
            <dt className="font-semibold text-ink-muted">
              {t('providers:cards.fees')}
            </dt>
            <dd
              className={`font-bold text-ink ${
                config.feeType === 'None' ? '' : 'font-mono tabular-nums'
              }`}
            >
              {feeDisplay}
            </dd>
          </div>

          <div className="flex items-center justify-between gap-3 py-2.5">
            <dt className="font-semibold text-ink-muted">
              {t('providers:cards.minMax')}
            </dt>
            <dd
              dir={
                config.minOperationAmount === null &&
                config.maxOperationAmount === null
                  ? undefined
                  : 'ltr'
              }
              className={`font-semibold text-ink-body ${
                config.minOperationAmount === null &&
                config.maxOperationAmount === null
                  ? ''
                  : 'font-mono tabular-nums'
              }`}
            >
              {boundsDisplay}
            </dd>
          </div>
        </dl>

        {/* Audit Reason */}
        <div className="rounded-[10px] border border-dashed border-line-subtle px-3 py-2 text-[12px]">
          <p className="font-bold text-ink-muted">
            {t('providers:cards.auditReason')}
          </p>
          <p
            className="mt-0.5 line-clamp-2 leading-relaxed text-ink-secondary"
            title={auditText}
          >
            {auditText}
          </p>
        </div>

        {/* Footer CTA */}
        <div className="mt-auto border-t border-line-subtle pt-3.5">
          <button
            type="button"
            onClick={() => onPublishConfig(config)}
            className="admin-btn-press inline-flex h-10 w-full cursor-pointer items-center justify-center gap-1.5 rounded-[10px] border border-primary-border bg-primary-soft px-3 text-[13px] font-bold text-primary-text transition hover:bg-primary hover:text-on-accent"
          >
            <AppIcon name="plus" size="xs" />
            <span>{t('providers:actions.publishNewVersion')}</span>
          </button>
        </div>
      </div>
    </article>
  );
}
