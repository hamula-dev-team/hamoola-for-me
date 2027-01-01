import { useTranslation } from 'react-i18next';
import type { PartnerCatalogBundle } from '../../marketplace/types/catalogs.types.ts';

export interface OutboundStepSchedulePricingProps {
  lang: 'ar' | 'en';
  catalogs: PartnerCatalogBundle;
  isNegotiable: boolean;
  freightPrice: string;
  currency: string;
  pickupStart: string;
  deliveryDeadline: string;
  biddingDeadline: string;
  handlingNotes: string;
  onChangeNegotiable: (value: boolean) => void;
  onChangeFreightPrice: (value: string) => void;
  onChangeCurrency: (value: string) => void;
  onChangePickupStart: (value: string) => void;
  onChangeDeliveryDeadline: (value: string) => void;
  onChangeBiddingDeadline: (value: string) => void;
  onChangeHandlingNotes: (value: string) => void;
}

export function OutboundStepSchedulePricing({
  lang,
  catalogs,
  isNegotiable,
  freightPrice,
  currency,
  pickupStart,
  deliveryDeadline,
  biddingDeadline,
  handlingNotes,
  onChangeNegotiable,
  onChangeFreightPrice,
  onChangeCurrency,
  onChangePickupStart,
  onChangeDeliveryDeadline,
  onChangeBiddingDeadline,
  onChangeHandlingNotes,
}: OutboundStepSchedulePricingProps) {
  const { t } = useTranslation('outboundLoads');
  const independentDriverAudience = catalogs.audiencePolicies?.find(
    (policy) => policy.code === 'IndependentDriversOnly',
  );
  const canPublishToIndependentDrivers = Boolean(
    independentDriverAudience?.isActive && independentDriverAudience.allowedForOutboundPartner,
  );

  return (
    <div className="space-y-5">
      {/* Pricing Mode Cards */}
      <section className="partner-surface-card space-y-4 rounded-[16px] p-5">
        <p className="text-[13.5px] font-extrabold text-ink">{t('editor.pricingMode')}</p>
        <div className="grid gap-3 md:grid-cols-2">
          <button
            type="button"
            onClick={() => onChangeNegotiable(true)}
            className={`cursor-pointer rounded-[14px] border p-4 text-start transition-colors ${
              isNegotiable
                ? 'border-primary bg-primary-soft ring-1 ring-primary'
                : 'border-line bg-surface-subtle hover:border-primary'
            }`}
          >
            <p className="text-[14px] font-extrabold text-ink">{t('editor.openBidding')}</p>
            <p className="mt-1 text-[12px] text-ink-secondary">{t('editor.openBiddingDesc')}</p>
          </button>

          <button
            type="button"
            onClick={() => onChangeNegotiable(false)}
            className={`cursor-pointer rounded-[14px] border p-4 text-start transition-colors ${
              !isNegotiable
                ? 'border-primary bg-primary-soft ring-1 ring-primary'
                : 'border-line bg-surface-subtle hover:border-primary'
            }`}
          >
            <p className="text-[14px] font-extrabold text-ink">{t('editor.instantBook')}</p>
            <p className="mt-1 text-[12px] text-ink-secondary">{t('editor.instantBookDesc')}</p>
          </button>
        </div>

        <div
          role={canPublishToIndependentDrivers ? 'status' : 'alert'}
          className={`rounded-[10px] border px-3.5 py-2.5 ${
            canPublishToIndependentDrivers
              ? 'border-primary-border bg-primary-soft'
              : 'border-warning-border bg-warning-soft'
          }`}
        >
          <p className={`text-[12px] font-bold ${canPublishToIndependentDrivers ? 'text-primary-text' : 'text-warning-strong'}`}>
            {t('editor.publishAudienceLabel')}
          </p>
          <p className="mt-0.5 text-[12.5px] leading-relaxed text-ink-secondary">
            {t(
              canPublishToIndependentDrivers
                ? 'editor.publishAudienceIndependentDriversOnly'
                : 'editor.publishAudienceUnavailable',
            )}
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-1">
            <label htmlFor="outbound-freight-price" className="block text-[12.5px] font-bold text-ink-secondary">
              {t('editor.freightPrice')} {!isNegotiable ? '*' : ''}
            </label>
            <input
              id="outbound-freight-price"
              name="freightPriceAmount"
              dir="ltr"
              type="number"
              min="1"
              step="100"
              value={freightPrice}
              onChange={(e) => onChangeFreightPrice(e.target.value)}
              placeholder={t('editor.freightPricePlaceholder')}
              className="min-h-[42px] w-full rounded-[10px] border border-line bg-canvas px-3 text-[13.5px] font-bold tabular-nums text-ink outline-none focus:border-primary"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="outbound-currency" className="block text-[12.5px] font-bold text-ink-secondary">
              {t('editor.currency')}
            </label>
            <select
              id="outbound-currency"
              name="loadCurrency"
              value={currency}
              onChange={(e) => onChangeCurrency(e.target.value)}
              className="min-h-[42px] w-full rounded-[10px] border border-line bg-canvas px-3 text-[13px] text-ink outline-none focus:border-primary"
            >
              {catalogs.currencies.map((cur) => (
                <option key={cur.currencyCode} value={cur.currencyCode}>
                  {lang === 'en'
                    ? `${cur.nameEn} (${cur.currencyCode})`
                    : `${cur.nameAr} (${cur.symbolAr || cur.currencyCode})`}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {/* Schedule & Notes */}
      <section className="partner-surface-card space-y-4 rounded-[16px] p-5">
        <div className="grid gap-4 md:grid-cols-3">
          <div className="space-y-1">
            <label htmlFor="outbound-pickup-start" className="block text-[12.5px] font-bold text-ink-secondary">
              {t('editor.pickupStart')}
            </label>
            <input
              id="outbound-pickup-start"
              name="pickupWindowStart"
              dir="ltr"
              type="datetime-local"
              value={pickupStart}
              onChange={(e) => onChangePickupStart(e.target.value)}
              className="min-h-[42px] w-full rounded-[10px] border border-line bg-canvas px-3 text-[13px] tabular-nums text-ink outline-none focus:border-primary"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="outbound-delivery-deadline" className="block text-[12.5px] font-bold text-ink-secondary">
              {t('editor.deliveryDeadline')}
            </label>
            <input
              id="outbound-delivery-deadline"
              name="deliveryDeadline"
              dir="ltr"
              type="datetime-local"
              value={deliveryDeadline}
              onChange={(e) => onChangeDeliveryDeadline(e.target.value)}
              className="min-h-[42px] w-full rounded-[10px] border border-line bg-canvas px-3 text-[13px] tabular-nums text-ink outline-none focus:border-primary"
            />
          </div>

          {isNegotiable && (
            <div className="space-y-1">
              <label htmlFor="outbound-bidding-deadline" className="block text-[12.5px] font-bold text-ink-secondary">
                {t('editor.biddingDeadline')}
              </label>
              <input
                id="outbound-bidding-deadline"
                name="biddingDeadline"
                dir="ltr"
                type="datetime-local"
                value={biddingDeadline}
                onChange={(e) => onChangeBiddingDeadline(e.target.value)}
                className="min-h-[42px] w-full rounded-[10px] border border-line bg-canvas px-3 text-[13px] tabular-nums text-ink outline-none focus:border-primary"
              />
            </div>
          )}
        </div>

        <div className="space-y-1">
          <label htmlFor="outbound-handling-notes" className="block text-[12.5px] font-bold text-ink-secondary">
            {t('editor.handlingNotes')}
          </label>
          <textarea
            id="outbound-handling-notes"
            name="handlingInstructions"
            rows={3}
            value={handlingNotes}
            onChange={(e) => onChangeHandlingNotes(e.target.value)}
            placeholder={t('editor.handlingNotesPlaceholder')}
            className="w-full rounded-[10px] border border-line bg-canvas p-3 text-[13px] text-ink outline-none focus:border-primary"
          />
        </div>
      </section>
    </div>
  );
}
