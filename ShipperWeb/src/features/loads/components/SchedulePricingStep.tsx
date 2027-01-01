import { SearchableSelect } from '../../../shared/components/ui/SearchableSelect.tsx';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { formatCurrencyLabel } from '../../../shared/utils/currencyLabels.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import type { LocalDraftPayload } from '../../../shared/storage/shipperIndexedDb.ts';
import type { PublishReadinessSummary } from '../schemas/loadValidation.ts';
import type {
  CurrencyItem,
  PublicGovernancePolicyItem,
} from '../types/loads.types.ts';
import { PickupSchedulePicker } from './PickupSchedulePicker.tsx';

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
  cargoPhotoRequired?: boolean;
  missingDispatchDocNames?: string[];
  onJumpToAttachments?: () => void;
  onChangePricingMode: (
    nextMode: 'OpenBidding' | 'FixedPriceInstantBook',
  ) => void;
  onChangeAudience: (
    next: 'AllProviders' | 'IndependentDriversOnly' | 'TransportPartnersOnly',
  ) => void;
  onUpdatePayload: (updater: (prev: LocalDraftPayload) => LocalDraftPayload) => void;
}

function toDatetimeLocalValue(iso: string | null): string {
  void iso;
  return '';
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
  cargoPhotoRequired = false,
  missingDispatchDocNames = [],
  onJumpToAttachments,
  onChangePricingMode,
  onChangeAudience,
  onUpdatePayload,
}: SchedulePricingStepProps) {
  const { t } = useTranslation('loads');
  const uid = useId();
  void toDatetimeLocalValue;

  const ratePctLabel = `${Number((ownerCommissionRate * 100).toFixed(2))}%`;
  const rawFreight =
    typeof payload.freightPriceAmount === 'number' && payload.freightPriceAmount > 0
      ? payload.freightPriceAmount
      : 0;
  const previewFee = Math.round(rawFreight * ownerCommissionRate * 100) / 100;
  const previewTotal = Math.round((rawFreight + previewFee) * 100) / 100;
  const currencyLabel = formatCurrencyLabel(payload.loadCurrency ?? 'YER', lang);

  const checklistItems: Array<{ ok: boolean; key: string; jumpToAttachments?: boolean }> = [
    { ok: readiness.stopsOk, key: 'checkStops' },
    { ok: readiness.cargoOk, key: 'checkCargo' },
    ...(cargoPhotoRequired
      ? [{ ok: readiness.photosOk, key: 'checkPhotos', jumpToAttachments: true }]
      : []),
    { ok: readiness.windowsOk, key: 'checkWindows' },
    ...(pricingMode === 'FixedPriceInstantBook'
      ? [{ ok: readiness.fixedPricingOk, key: 'checkFixed' }]
      : []),
  ];

  return (
    <section className="shipper-surface-card space-y-5 rounded-[16px] border border-line-subtle bg-surface p-5">
      <PickupSchedulePicker
        pickupStartUtc={payload.pickupWindowStartUtc}
        pickupEndUtc={payload.pickupWindowEndUtc}
        deliveryDeadlineUtc={payload.deliveryDeadlineUtc}
        lang={lang}
        disabled={!isEditing}
        onChange={(next) =>
          onUpdatePayload((prev) => ({
            ...prev,
            pickupWindowStartUtc: next.pickupWindowStartUtc,
            pickupWindowEndUtc: next.pickupWindowEndUtc,
            deliveryDeadlineUtc: next.deliveryDeadlineUtc,
          }))
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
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
            <li key={chk.key} className="flex flex-wrap items-center gap-2">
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
              {!chk.ok && chk.jumpToAttachments && onJumpToAttachments && (
                <button
                  type="button"
                  onClick={onJumpToAttachments}
                  className="cursor-pointer text-[12px] font-bold text-primary-text hover:underline"
                >
                  {lang === 'en' ? 'Go to Photos & Docs' : 'الانتقال للصور والوثائق'}
                </button>
              )}
            </li>
          ))}
        </ul>
        {missingDispatchDocNames.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-info-border bg-info-soft px-3 py-2 text-[12px] font-semibold text-info-strong">
            <span>
              {lang === 'en'
                ? `Can publish now — recommended/required before dispatch: ${missingDispatchDocNames.join(', ')}`
                : `يمكنك النشر الآن — وثائق مطلوبة قبل انطلاق الشاحنة: ${missingDispatchDocNames.join('، ')}`}
            </span>
            {onJumpToAttachments && (
              <button
                type="button"
                onClick={onJumpToAttachments}
                className="cursor-pointer font-bold underline"
              >
                {lang === 'en' ? 'Attach' : 'إرفاق'}
              </button>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
