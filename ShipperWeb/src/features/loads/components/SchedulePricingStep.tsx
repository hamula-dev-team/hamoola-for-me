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
  audience: 'AllProviders' | 'IndependentDriversOnly' | 'TransportPartnersOnly' | null;
  audienceStatus: 'loading' | 'ready' | 'unavailable';
  allowedPricingModes: PublicGovernancePolicyItem[];
  allowedAudiences: PublicGovernancePolicyItem[];
  readiness: PublishReadinessSummary;
  ownerCommissionRate: number | null;
  commissionStatus: 'loading' | 'ready' | 'unavailable';
  onRetryCommission?: () => void;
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

export function SchedulePricingStep({
  payload,
  lang,
  isEditing,
  currencies,
  pricingMode,
  audience,
  audienceStatus,
  allowedPricingModes,
  allowedAudiences,
  readiness,
  ownerCommissionRate,
  commissionStatus,
  onRetryCommission,
  cargoPhotoRequired = false,
  missingDispatchDocNames = [],
  onJumpToAttachments,
  onChangePricingMode,
  onChangeAudience,
  onUpdatePayload,
}: SchedulePricingStepProps) {
  const { t } = useTranslation('loads');
  const uid = useId();

  const hasValidRate =
    commissionStatus === 'ready' &&
    typeof ownerCommissionRate === 'number' &&
    Number.isFinite(ownerCommissionRate);
  const ratePctLabel = hasValidRate
    ? `${Number((ownerCommissionRate * 100).toFixed(2))}%`
    : null;
  const rawFreight =
    typeof payload.freightPriceAmount === 'number' && payload.freightPriceAmount > 0
      ? payload.freightPriceAmount
      : 0;
  const previewFee = hasValidRate
    ? Math.round(rawFreight * ownerCommissionRate * 100) / 100
    : null;
  const previewTotal =
    previewFee !== null ? Math.round((rawFreight + previewFee) * 100) / 100 : null;
  const currencyLabel = formatCurrencyLabel(payload.loadCurrency ?? 'YER', lang);

  const modeCodes: Array<'OpenBidding' | 'FixedPriceInstantBook'> =
    allowedPricingModes.length > 0
      ? allowedPricingModes
          .map((m) => m.code)
          .filter(
            (c): c is 'OpenBidding' | 'FixedPriceInstantBook' =>
              c === 'OpenBidding' || c === 'FixedPriceInstantBook',
          )
      : ['OpenBidding', 'FixedPriceInstantBook'];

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

      {/* Two calm pricing mode cards (matching approved reference design: uniform 4-sided borders) */}
      <div className="space-y-2">
        <span className="block text-[13px] font-bold text-ink-secondary">
          {t('editor.pricing.pricingMode')}
        </span>
        <div
          role="radiogroup"
          aria-label={t('editor.pricing.pricingMode')}
          className="grid gap-3 sm:grid-cols-2"
        >
          {modeCodes.map((code) => {
            const policy = allowedPricingModes.find((p) => p.code === code);
            const selected = pricingMode === code;
            const isOpen = code === 'OpenBidding';
            const title = policy
              ? lang === 'en'
                ? policy.nameEn
                : policy.nameAr
              : t(isOpen ? 'editor.pricing.negotiable' : 'editor.pricing.fixedPrice');
            const description = policy
              ? lang === 'en'
                ? policy.descriptionEn || t(isOpen ? 'editor.pricing.pricingCardOpenBiddingDesc' : 'editor.pricing.pricingCardFixedDesc')
                : policy.descriptionAr || t(isOpen ? 'editor.pricing.pricingCardOpenBiddingDesc' : 'editor.pricing.pricingCardFixedDesc')
              : t(isOpen ? 'editor.pricing.pricingCardOpenBiddingDesc' : 'editor.pricing.pricingCardFixedDesc');

            return (
              <button
                key={code}
                type="button"
                role="radio"
                aria-checked={selected}
                disabled={!isEditing}
                onClick={() => {
                  onChangePricingMode(code);
                  onUpdatePayload((prev) => ({
                    ...prev,
                    isNegotiable: isOpen,
                  }));
                }}
                className={`flex flex-col justify-between gap-2 rounded-[14px] border p-4 text-start transition-colors ${
                  selected
                    ? 'border-primary bg-primary-soft/50'
                    : 'border-line-subtle bg-surface hover:border-primary/50 hover:bg-surface-subtle/60'
                } ${!isEditing ? 'cursor-default opacity-80' : 'cursor-pointer'}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                        selected
                          ? 'border-primary bg-primary text-on-accent'
                          : 'border-line bg-surface'
                      }`}
                    >
                      {selected && <AppIcon name="check" size="xs" />}
                    </span>
                    <span className="text-[14px] font-bold text-ink">{title}</span>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                      isOpen
                        ? 'bg-success-soft text-success-strong'
                        : 'bg-warning-soft text-warning-strong'
                    }`}
                  >
                    {t(isOpen ? 'editor.pricing.zeroHoldBadge' : 'editor.pricing.instantHoldBadge')}
                  </span>
                </div>
                <p className="text-[12.5px] leading-relaxed text-ink-secondary">
                  {description}
                </p>
              </button>
            );
          })}
        </div>
      </div>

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
            htmlFor={`${uid}-freight-amount`}
            className="mb-1 block text-[13px] font-bold text-ink-secondary"
          >
            {t(
              pricingMode === 'OpenBidding'
                ? 'editor.pricing.freightAmountSuggested'
                : 'editor.pricing.freightAmount',
            )}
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
          {pricingMode === 'OpenBidding' && (
            <p className="mt-1 text-[11.5px] text-ink-muted">
              {t('editor.pricing.freightAmountSuggestedHint')}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor={`${uid}-audience`}
            className="mb-1 block text-[13px] font-bold text-ink-secondary"
          >
            {t('editor.pricing.audience')}
          </label>
          {audienceStatus === 'loading' ? (
            <p className="rounded-[10px] border border-line-subtle bg-surface-subtle px-3 py-2.5 text-[12.5px] text-ink-muted">
              {t('editor.pricing.audienceLoading')}
            </p>
          ) : audienceStatus === 'unavailable' ? (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-warning-border bg-warning-soft px-3 py-2.5 text-[12.5px] font-semibold text-warning-strong"
            >
              <span>{t('editor.pricing.audienceUnavailable')}</span>
              {onRetryCommission && (
                <button
                  type="button"
                  onClick={onRetryCommission}
                  className="shipper-btn-press cursor-pointer rounded-[10px] border border-warning-border bg-surface px-3 py-1.5 text-[12px] font-bold text-warning-strong hover:bg-surface-subtle"
                >
                  {t('editor.pricing.audienceRetry')}
                </button>
              )}
            </div>
          ) : allowedAudiences.length === 1 ? (
            <div
              role="status"
              className="flex items-center gap-2 rounded-[10px] border border-primary-border bg-primary-soft px-3 py-2.5 text-[12.5px] font-semibold text-primary-text"
            >
              <AppIcon name="info" size="xs" className="shrink-0" />
              <span>
                {t('editor.pricing.audienceOnlyAllowed', {
                  audience: lang === 'en' ? allowedAudiences[0].nameEn : allowedAudiences[0].nameAr,
                })}
              </span>
            </div>
          ) : (
            <>
              <SearchableSelect
                id={`${uid}-audience`}
                disabled={!isEditing}
                value={audience ?? ''}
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
                {allowedAudiences.map((opt) => (
                  <option key={opt.code} value={opt.code}>
                    {lang === 'en' ? opt.nameEn : opt.nameAr}
                  </option>
                ))}
              </SearchableSelect>
              {audience === null && (
                <p className="mt-1 text-[12px] font-medium text-warning-strong">
                  {t('multiPublish.audienceChoose')}
                </p>
              )}
            </>
          )}
        </div>
      </div>

      {/* Explicit fee breakdown — NEVER displays fake 0% when loading or unavailable */}
      <div
        className={`rounded-[14px] border p-4 ${
          commissionStatus === 'unavailable'
            ? 'border-warning-border bg-warning-soft/45'
            : 'border-primary-border bg-primary-soft/35'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AppIcon
              name={commissionStatus === 'unavailable' ? 'alertTriangle' : 'coins'}
              size="sm"
              className={
                commissionStatus === 'unavailable'
                  ? 'text-warning-strong'
                  : 'text-primary-text'
              }
            />
            <h3 className="text-[13.5px] font-bold text-ink">
              {t('editor.pricing.commissionPreviewTitle')}
            </h3>
          </div>
          {hasValidRate && ratePctLabel && (
            <span
              dir="ltr"
              className="rounded-full bg-surface px-2.5 py-0.5 font-mono text-[12px] font-bold text-primary-text"
            >
              {ratePctLabel}
            </span>
          )}
        </div>

        {commissionStatus === 'loading' ? (
          <p className="mt-2 text-[12.5px] font-medium text-ink-secondary">
            {t('editor.pricing.commissionLoading')}
          </p>
        ) : commissionStatus === 'unavailable' || !hasValidRate || !ratePctLabel ? (
          <div role="alert" className="mt-2 flex flex-wrap items-center justify-between gap-2">
            <p className="text-[12.5px] font-semibold text-warning-strong">
              {t('editor.pricing.commissionUnavailable')}
            </p>
            {onRetryCommission && (
              <button
                type="button"
                onClick={onRetryCommission}
                className="shipper-btn-press cursor-pointer rounded-[10px] border border-warning-border bg-surface px-3 py-1.5 text-[12px] font-bold text-warning-strong hover:bg-surface-subtle"
              >
                {t('editor.pricing.commissionRetry')}
              </button>
            )}
          </div>
        ) : pricingMode === 'FixedPriceInstantBook' &&
          rawFreight > 0 &&
          previewFee !== null &&
          previewTotal !== null ? (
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
