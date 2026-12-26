import { SearchableSelect } from '../../../shared/components/ui/SearchableSelect.tsx';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import type { LocalDraftPayload } from '../../../shared/storage/shipperIndexedDb.ts';
import type { PublishReadinessSummary } from '../schemas/loadValidation.ts';
import type {
  CurrencyItem,
  PublicGovernancePolicyItem,
} from '../types/loads.types.ts';
import { formatCompactDateTime } from '../utils/draftFormatting.ts';

export interface SchedulePricingStepProps {
  payload: LocalDraftPayload;
  lang: 'ar' | 'en';
  isEditing: boolean;
  currencies: CurrencyItem[];
  pricingMode: 'OpenBidding' | 'FixedPriceInstantBook';
  audience: 'AllProviders' | 'IndependentDriversOnly' | 'TransportPartnersOnly';
  allowedPricingModes: PublicGovernancePolicyItem[];
  allowedAudiences: PublicGovernancePolicyItem[];
  readiness: PublishReadinessSummary;
  ownerCommissionRate?: number;
  onChangePricingMode: (
    nextMode: 'OpenBidding' | 'FixedPriceInstantBook',
  ) => void;
  onChangeAudience: (
    next: 'AllProviders' | 'IndependentDriversOnly' | 'TransportPartnersOnly',
  ) => void;
  onUpdatePayload: (updater: (prev: LocalDraftPayload) => LocalDraftPayload) => void;
}

function toDatetimeLocalValue(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function fromDatetimeLocalValue(val: string): string | null {
  if (!val) return null;
  const d = new Date(val);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

export function SchedulePricingStep({
  payload,
  lang,
  isEditing,
  currencies,
  pricingMode,
  audience,
  allowedPricingModes,
  allowedAudiences,
  readiness,
  ownerCommissionRate = 0,
  onChangePricingMode,
  onChangeAudience,
  onUpdatePayload,
}: SchedulePricingStepProps) {
  const { t } = useTranslation('loads');
  const uid = useId();

  const ratePctLabel = `${Number((ownerCommissionRate * 100).toFixed(2))}%`;
  const rawFreight =
    typeof payload.freightPriceAmount === 'number' && payload.freightPriceAmount > 0
      ? payload.freightPriceAmount
      : 0;
  const previewFee = Math.round(rawFreight * ownerCommissionRate * 100) / 100;
  const previewTotal = Math.round((rawFreight + previewFee) * 100) / 100;
  const currencyLabel = payload.loadCurrency ?? 'YER';

  const checklistItems = [
    { ok: readiness.stopsOk, key: 'checkStops' },
    { ok: readiness.cargoOk && readiness.photosOk, key: 'checkCargo' },
    { ok: readiness.windowsOk, key: 'checkWindows' },
    ...(pricingMode === 'FixedPriceInstantBook'
      ? [{ ok: readiness.fixedPricingOk, key: 'checkFixed' }]
      : []),
  ];

  return (
    <section className="shipper-surface-card space-y-5 rounded-[16px] border border-line-subtle bg-surface p-5">
      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <label
            htmlFor={`${uid}-pickup-start`}
            className="mb-1 block text-[13px] font-bold text-ink-secondary"
          >
            {t('editor.pricing.pickupStart')}
          </label>
          <input
            id={`${uid}-pickup-start`}
            name="pickupWindowStartUtc"
            data-validation-field="pickupWindowStartUtc"
            type="datetime-local"
            dir="ltr"
            disabled={!isEditing}
            value={toDatetimeLocalValue(payload.pickupWindowStartUtc)}
            onChange={(e) =>
              onUpdatePayload((prev) => ({
                ...prev,
                pickupWindowStartUtc: fromDatetimeLocalValue(e.target.value),
              }))
            }
            className="shipper-input px-3 text-[13.5px] tabular-nums"
          />
          {payload.pickupWindowStartUtc && (
            <p className="mt-1 text-[11.5px] font-medium text-ink-muted tabular-nums">
              {formatCompactDateTime(payload.pickupWindowStartUtc, lang)}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor={`${uid}-pickup-end`}
            className="mb-1 block text-[13px] font-bold text-ink-secondary"
          >
            {t('editor.pricing.pickupEnd')}
          </label>
          <input
            id={`${uid}-pickup-end`}
            name="pickupWindowEndUtc"
            data-validation-field="pickupWindowEndUtc"
            type="datetime-local"
            dir="ltr"
            disabled={!isEditing}
            value={toDatetimeLocalValue(payload.pickupWindowEndUtc)}
            onChange={(e) =>
              onUpdatePayload((prev) => ({
                ...prev,
                pickupWindowEndUtc: fromDatetimeLocalValue(e.target.value),
              }))
            }
            className="shipper-input px-3 text-[13.5px] tabular-nums"
          />
          {payload.pickupWindowEndUtc && (
            <p className="mt-1 text-[11.5px] font-medium text-ink-muted tabular-nums">
              {formatCompactDateTime(payload.pickupWindowEndUtc, lang)}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor={`${uid}-delivery-deadline`}
            className="mb-1 block text-[13px] font-bold text-ink-secondary"
          >
            {t('editor.pricing.deliveryDeadline')}
          </label>
          <input
            id={`${uid}-delivery-deadline`}
            name="deliveryDeadlineUtc"
            data-validation-field="deliveryDeadlineUtc"
            type="datetime-local"
            dir="ltr"
            disabled={!isEditing}
            value={toDatetimeLocalValue(payload.deliveryDeadlineUtc)}
            onChange={(e) =>
              onUpdatePayload((prev) => ({
                ...prev,
                deliveryDeadlineUtc: fromDatetimeLocalValue(e.target.value),
              }))
            }
            className="shipper-input px-3 text-[13.5px] tabular-nums"
          />
          {payload.deliveryDeadlineUtc && (
            <p className="mt-1 text-[11.5px] font-medium text-ink-muted tabular-nums">
              {formatCompactDateTime(payload.deliveryDeadlineUtc, lang)}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor={`${uid}-currency`}
            className="mb-1 block text-[13px] font-bold text-ink-secondary"
          >
            {t('editor.pricing.currency')}
          </label>
          <SearchableSelect
            id={`${uid}-currency`}
            disabled={!isEditing}
            value={payload.loadCurrency ?? 'YER'}
            onValueChange={(selectedValue) =>
              onUpdatePayload((prev) => ({
                ...prev,
                loadCurrency: selectedValue,
              }))
            }
            className="shipper-input px-3 text-[13.5px]"
          >
            {currencies
              .filter((c) => c.isAllowedForFreight)
              .map((c) => (
                <option key={c.currencyCode} value={c.currencyCode}>
                  {lang === 'en' ? c.nameEn : c.nameAr}
                </option>
              ))}
          </SearchableSelect>
        </div>

        <div>
          <label
            htmlFor={`${uid}-pricing-mode`}
            className="mb-1 block text-[13px] font-bold text-ink-secondary"
          >
            {t('editor.pricing.pricingMode')}
          </label>
          <SearchableSelect
            id={`${uid}-pricing-mode`}
            disabled={!isEditing}
            value={pricingMode}
            onValueChange={(selectedValue) => {
              const nextMode = selectedValue as
                | 'OpenBidding'
                | 'FixedPriceInstantBook';
              onChangePricingMode(nextMode);
              onUpdatePayload((prev) => ({
                ...prev,
                isNegotiable: nextMode === 'OpenBidding',
              }));
            }}
            className="shipper-input px-3 text-[13.5px]"
          >
            {allowedPricingModes.length > 0 ? (
              allowedPricingModes.map((opt) => (
                <option key={opt.code} value={opt.code}>
                  {lang === 'en' ? opt.nameEn : opt.nameAr}
                </option>
              ))
            ) : (
              <>
                <option value="OpenBidding">{t('editor.pricing.negotiable')}</option>
                <option value="FixedPriceInstantBook">
                  {t('editor.pricing.fixedPrice')}
                </option>
              </>
            )}
          </SearchableSelect>
        </div>

        <div>
          <label
            htmlFor={`${uid}-freight-amount`}
            className="mb-1 block text-[13px] font-bold text-ink-secondary"
          >
            {t('editor.pricing.freightAmount')}
          </label>
          <input
            id={`${uid}-freight-amount`}
            name="freightPriceAmount"
            data-validation-field="freightPriceAmount"
            type="number"
            step="any"
            min="0"
            dir="ltr"
            disabled={!isEditing}
            value={payload.freightPriceAmount ?? ''}
            onChange={(e) =>
              onUpdatePayload((prev) => ({
                ...prev,
                freightPriceAmount:
                  e.target.value === '' ? null : Number(e.target.value),
              }))
            }
            className="shipper-input px-3 text-[13.5px] tabular-nums"
          />
        </div>

        {(allowedAudiences.length > 1 || allowedAudiences.length === 0) && (
          <div>
            <label
              htmlFor={`${uid}-audience`}
              className="mb-1 block text-[13px] font-bold text-ink-secondary"
            >
              {t('editor.pricing.audience')}
            </label>
            <SearchableSelect
              id={`${uid}-audience`}
              disabled={!isEditing}
              value={audience}
              onValueChange={(selectedValue) =>
                onChangeAudience(
                  selectedValue as
                    | 'AllProviders'
                    | 'IndependentDriversOnly'
                    | 'TransportPartnersOnly',
                )
              }
              className="shipper-input px-3 text-[13.5px]"
            >
              {allowedAudiences.length > 0 ? (
                allowedAudiences.map((opt) => (
                  <option key={opt.code} value={opt.code}>
                    {lang === 'en' ? opt.nameEn : opt.nameAr}
                  </option>
                ))
              ) : (
                <>
                  <option value="AllProviders">
                    {t('editor.pricing.audienceAll')}
                  </option>
                  <option value="IndependentDriversOnly">
                    {t('editor.pricing.audienceDrivers')}
                  </option>
                  <option value="TransportPartnersOnly">
                    {t('editor.pricing.audiencePartners')}
                  </option>
                </>
              )}
            </SearchableSelect>
          </div>
        )}
      </div>

      <div className="rounded-[14px] border border-primary-border bg-primary-soft/35 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AppIcon name="coins" size="sm" className="text-primary-text" />
            <h3 className="text-[13.5px] font-bold text-ink">
              {t('editor.pricing.commissionPreviewTitle')}
            </h3>
          </div>
          <span
            dir="ltr"
            className="rounded-full bg-surface px-2.5 py-0.5 font-mono text-[12px] font-bold text-primary-text"
          >
            {ratePctLabel}
          </span>
        </div>

        {pricingMode === 'FixedPriceInstantBook' && rawFreight > 0 ? (
          <dl className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3 text-[12.5px]">
            <div className="rounded-[10px] border border-line-subtle bg-surface px-3 py-2">
              <dt className="text-ink-muted">{t('editor.pricing.commissionFreightLabel')}</dt>
              <dd dir="ltr" className="mt-0.5 font-mono font-bold text-ink tabular-nums">
                {rawFreight.toLocaleString()} {currencyLabel}
              </dd>
            </div>
            <div className="rounded-[10px] border border-line-subtle bg-surface px-3 py-2">
              <dt className="text-ink-muted">
                {t('editor.pricing.commissionFeeLabel', { rate: ratePctLabel })}
              </dt>
              <dd dir="ltr" className="mt-0.5 font-mono font-bold text-ink-secondary tabular-nums">
                {previewFee.toLocaleString()} {currencyLabel}
              </dd>
            </div>
            <div className="rounded-[10px] border border-primary-border bg-surface px-3 py-2">
              <dt className="font-semibold text-primary-text">
                {t('editor.pricing.commissionTotalHoldLabel')}
              </dt>
              <dd dir="ltr" className="mt-0.5 font-mono font-extrabold text-primary-text tabular-nums">
                {previewTotal.toLocaleString()} {currencyLabel}
              </dd>
            </div>
          </dl>
        ) : (
          <p className="mt-2 text-[12.5px] leading-relaxed text-ink-secondary">
            {t('editor.pricing.commissionOpenBiddingHint', { rate: ratePctLabel })}
          </p>
        )}
      </div>

      <div className="rounded-[14px] border border-line-subtle bg-surface-subtle p-4">
        <h3 className="text-[14px] font-bold text-ink">
          {t('editor.pricing.readinessChecklist')}
        </h3>
        <ul className="mt-2.5 space-y-1.5 text-[13px]">
          {checklistItems.map((chk) => (
            <li key={chk.key} className="flex items-center gap-2">
              <span
                className={`inline-flex h-5 w-5 items-center justify-center rounded-full ${
                  chk.ok
                    ? 'bg-success-soft text-success-strong'
                    : 'bg-warning-soft text-warning-strong'
                }`}
              >
                <AppIcon name={chk.ok ? 'check' : 'clock'} size="xs" />
              </span>
              <span className={chk.ok ? 'text-ink' : 'text-ink-muted'}>
                {t(`editor.pricing.${chk.key}`)}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
