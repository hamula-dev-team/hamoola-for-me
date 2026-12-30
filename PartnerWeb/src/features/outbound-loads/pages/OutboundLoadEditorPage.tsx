import { type FormEvent, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { PartnerApiError } from '../../../shared/api/httpClient.ts';
import { usePartnerSession as usePartnerActor } from '../../../shared/auth/partnerSessionContext.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { PartnerShell } from '../../../shared/components/layout/PartnerShell.tsx';
import { useToast } from '../../../shared/toast/toastContext.ts';
import { fetchPartnerCatalogBundle } from '../../marketplace/api/publicCatalogsApi.ts';
import type { PartnerCatalogBundle } from '../../marketplace/types/catalogs.types.ts';
import {
  createOutboundDraft,
  getOutboundLoadById,
  publishOutboundLoad,
  updateOutboundDraft,
} from '../api/outboundLoadsApi.ts';
import type { UpsertOutboundDraftRequest } from '../types/outboundLoads.types.ts';

function toLocalDateTimeInput(iso: string | null | undefined, fallbackOffsetHours: number): string {
  const dt = iso ? new Date(iso) : new Date(Date.now() + fallbackOffsetHours * 3600_000);
  if (Number.isNaN(dt.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}T${pad(dt.getHours())}:${pad(dt.getMinutes())}`;
}

export function OutboundLoadEditorPage() {
  const { loadId } = useParams<{ loadId?: string }>();
  const isEdit = Boolean(loadId);
  const { t, i18n } = useTranslation(['outboundLoads', 'common']);
  const lang = i18n.language.toLowerCase().startsWith('en') ? 'en' : 'ar';
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { actorUserId, partnerAccountId, accountType, actorRole } = usePartnerActor();
  const actor = useMemo(
    () => ({ actorUserId, partnerAccountId, accountType, actorRole }),
    [actorUserId, partnerAccountId, accountType, actorRole],
  );

  const [catalogs, setCatalogs] = useState<PartnerCatalogBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [rowVersion, setRowVersion] = useState<string | null>(null);

  // Private External Client fields (DB-PH01-048)
  const [clientName, setClientName] = useState('');
  const [clientRef, setClientRef] = useState('');

  // Stops
  const [originCityId, setOriginCityId] = useState('');
  const [originFacility, setOriginFacility] = useState('');
  const [originAddress, setOriginAddress] = useState('');
  const [originContactName, setOriginContactName] = useState('');
  const [originContactPhone, setOriginContactPhone] = useState('');

  const [destCityId, setDestCityId] = useState('');
  const [destFacility, setDestFacility] = useState('');
  const [destAddress, setDestAddress] = useState('');
  const [destContactName, setDestContactName] = useState('');
  const [destContactPhone, setDestContactPhone] = useState('');

  // Cargo, truck & pricing
  const [cargoCategoryId, setCargoCategoryId] = useState('');
  const [weightTons, setWeightTons] = useState('15');
  const [truckTypeId, setTruckTypeId] = useState('');
  const [bodyTypeId, setBodyTypeId] = useState('');
  const [pricingMode, setPricingMode] = useState<'OpenBidding' | 'FixedPriceInstantBook'>('OpenBidding');
  const [freightPrice, setFreightPrice] = useState('300000');
  const [currency, setCurrency] = useState('YER');
  const [pickupStart, setPickupStart] = useState(() => toLocalDateTimeInput(null, 24));
  const [deliveryDeadline, setDeliveryDeadline] = useState(() => toLocalDateTimeInput(null, 72));
  const [handlingNotes, setHandlingNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      setLoading(true);
      try {
        const [bundle, detail] = await Promise.all([
          fetchPartnerCatalogBundle(actor, controller.signal),
          loadId ? getOutboundLoadById(loadId, actor, controller.signal) : Promise.resolve(null),
        ]);
        if (controller.signal.aborted) return;
        setCatalogs(bundle);

        if (detail) {
          setRowVersion(detail.rowVersion);
          setClientName(detail.externalClientName ?? '');
          setClientRef(detail.externalClientReference ?? '');
          const pickup = detail.locations.find((l) => l.locationType === 'Pickup');
          const dropoff = detail.locations.find((l) => l.locationType === 'Dropoff');
          setOriginCityId(pickup?.cityId ?? '');
          setOriginFacility(pickup?.facilityName ?? '');
          setOriginAddress(pickup?.addressLine ?? '');
          setOriginContactName(pickup?.contactName ?? '');
          setOriginContactPhone(pickup?.contactPhone ?? '');
          setDestCityId(dropoff?.cityId ?? '');
          setDestFacility(dropoff?.facilityName ?? '');
          setDestAddress(dropoff?.addressLine ?? '');
          setDestContactName(dropoff?.contactName ?? '');
          setDestContactPhone(dropoff?.contactPhone ?? '');
          setCargoCategoryId(detail.primaryCargoCategoryId ?? '');
          setWeightTons(
            detail.estimatedTotalWeightKg ? String(detail.estimatedTotalWeightKg / 1000) : '15',
          );
          setTruckTypeId(detail.truckTypeId ?? '');
          setBodyTypeId(detail.bodyTypeId ?? '');
          setPricingMode(detail.isNegotiable ? 'OpenBidding' : 'FixedPriceInstantBook');
          setFreightPrice(detail.freightPriceAmount != null ? String(detail.freightPriceAmount) : '');
          setCurrency(detail.loadCurrency ?? 'YER');
          setPickupStart(toLocalDateTimeInput(detail.pickupWindowStartUtc, 24));
          setDeliveryDeadline(toLocalDateTimeInput(detail.deliveryDeadlineUtc, 72));
          setHandlingNotes(detail.handlingInstructions ?? '');
        } else {
          if (bundle.currencies[0]?.currencyCode) setCurrency(bundle.currencies[0].currencyCode);
        }
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          setFormError(err instanceof PartnerApiError ? err.message : t('common:errors.apiUnavailable'));
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    })();
    return () => controller.abort();
  }, [actor, loadId, t]);

  const selectableCities = useMemo(
    () => (catalogs?.cities ?? []).filter((c) => !c.isOtherOption),
    [catalogs],
  );

  const cityById = useMemo(
    () => new Map((catalogs?.cities ?? []).map((c) => [c.cityId, c])),
    [catalogs],
  );

  const buildPayload = (): UpsertOutboundDraftRequest | null => {
    const originCity = cityById.get(originCityId);
    const destCity = cityById.get(destCityId);
    const weightNum = Number(weightTons);
    const priceNum = Number(freightPrice);

    if (
      !clientName.trim() ||
      !originCity ||
      !destCity ||
      !cargoCategoryId ||
      !truckTypeId ||
      !Number.isFinite(weightNum) ||
      weightNum <= 0
    ) {
      setFormError(t('outboundLoads:editor.validationMissing'));
      return null;
    }

    const startIso = pickupStart ? new Date(pickupStart).toISOString() : new Date(Date.now() + 24 * 3600_000).toISOString();
    const endIso = new Date(new Date(startIso).getTime() + 4 * 3600_000).toISOString();
    const deadlineIso = deliveryDeadline ? new Date(deliveryDeadline).toISOString() : null;

    return {
      loadSource: 'Outbound',
      bookingModel: 'Spot',
      externalClientName: clientName.trim(),
      externalClientReference: clientRef.trim() || null,
      primaryCargoCategoryId: cargoCategoryId,
      weightInputMode: 'EstimatedTotalWeightAllowed',
      estimatedTotalWeightKg: Math.round(weightNum * 1000 * 100) / 100,
      pickupWindowStartUtc: startIso,
      pickupWindowEndUtc: endIso,
      deliveryDeadlineUtc: deadlineIso,
      truckTypeSelectionMode: 'Standard',
      truckTypeId,
      bodyTypeId: bodyTypeId || null,
      handlingInstructions: handlingNotes.trim() || null,
      isNegotiable: pricingMode === 'OpenBidding',
      freightPriceAmount: Number.isFinite(priceNum) && priceNum > 0 ? priceNum : null,
      loadCurrency: currency,
      locations: [
        {
          locationType: 'Pickup',
          sequenceOrder: 1,
          regionId: originCity.regionId,
          cityId: originCity.cityId,
          facilityName: originFacility.trim() || null,
          addressLine: originAddress.trim() || null,
          contactName: originContactName.trim() || null,
          contactPhone: originContactPhone.trim() || null,
        },
        {
          locationType: 'Dropoff',
          sequenceOrder: 2,
          regionId: destCity.regionId,
          cityId: destCity.cityId,
          facilityName: destFacility.trim() || null,
          addressLine: destAddress.trim() || null,
          contactName: destContactName.trim() || null,
          contactPhone: destContactPhone.trim() || null,
        },
      ],
      rowVersion,
    };
  };

  const handleSave = async (publishAfterSave: boolean, e?: FormEvent) => {
    e?.preventDefault();
    setFormError(null);
    const payload = buildPayload();
    if (!payload) return;

    setSubmitting(true);
    try {
      const saved = isEdit && loadId
        ? await updateOutboundDraft(loadId, payload, actor)
        : await createOutboundDraft(payload, actor);

      if (publishAfterSave) {
        const deadlineIso = pricingMode === 'OpenBidding'
          ? new Date(Date.now() + 48 * 3600_000).toISOString()
          : null;
        await publishOutboundLoad(
          saved.loadId,
          {
            pricingMode,
            audience: 'AllProviders',
            distributionScope: 'OpenMarketplaceOnly',
            biddingDeadlineUtc: deadlineIso,
            idempotencyKey: `partner-out-pub-${saved.loadId}-${Date.now()}`,
            rowVersion: saved.rowVersion,
          },
          actor,
        );
        showToast(t('outboundLoads:editor.publishedToast'), 'success');
      } else {
        showToast(t('outboundLoads:editor.savedToast'), 'success');
      }

      navigate(`/outbound-loads/${saved.loadId}`);
    } catch (err) {
      const msg = err instanceof PartnerApiError ? err.message : t('common:errors.apiUnavailable');
      setFormError(msg);
      showToast(msg, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const breadcrumb = t(isEdit ? 'outboundLoads:breadcrumbEdit' : 'outboundLoads:breadcrumbNew', {
    returnObjects: true,
  }) as string[];

  return (
    <PartnerShell breadcrumb={breadcrumb}>
      <div className="mx-auto max-w-4xl space-y-5">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-[21px] font-extrabold text-ink">
              {t(isEdit ? 'outboundLoads:editor.titleEdit' : 'outboundLoads:editor.titleNew')}
            </h1>
          </div>
          <Link
            to="/outbound-loads"
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-[10px] border border-line bg-surface px-3.5 text-[13px] font-bold text-ink hover:border-primary"
          >
            <AppIcon name="arrow-back" size="xs" />
            <span>{t('outboundLoads:actions.backToList')}</span>
          </Link>
        </header>

        {formError && (
          <div
            role="alert"
            className="rounded-[12px] border border-danger-border bg-danger-bg px-4 py-3 text-[13px] font-semibold text-danger-strong"
          >
            {formError}
          </div>
        )}

        {loading ? (
          <div className="partner-surface-card h-72 animate-pulse rounded-[16px]" />
        ) : (
          <form onSubmit={(e) => void handleSave(false, e)} className="space-y-5">
            {/* Section 1: Private External Client (DB-PH01-048) */}
            <section className="rounded-[16px] border border-primary-border bg-primary-soft/60 p-5">
              <div className="mb-3 flex items-center gap-2 text-primary-text">
                <AppIcon name="lock" size="sm" />
                <h2 className="text-[14.5px] font-extrabold">
                  {t('outboundLoads:editor.clientSection')}
                </h2>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block space-y-1 text-[12.5px] font-bold text-ink">
                  <span>{t('outboundLoads:editor.clientName')} *</span>
                  <input
                    id="outbound-client-name"
                    type="text"
                    required
                    value={clientName}
                    onChange={(e) => setClientName(e.target.value)}
                    placeholder={t('outboundLoads:editor.clientNamePlaceholder')}
                    className="min-h-[42px] w-full rounded-[10px] border border-line bg-surface px-3 text-[13.5px] font-normal text-ink outline-none focus:border-primary"
                  />
                </label>
                <label className="block space-y-1 text-[12.5px] font-bold text-ink">
                  <span>{t('outboundLoads:editor.clientRef')}</span>
                  <input
                    id="outbound-client-ref"
                    type="text"
                    dir="ltr"
                    value={clientRef}
                    onChange={(e) => setClientRef(e.target.value)}
                    placeholder={t('outboundLoads:editor.clientRefPlaceholder')}
                    className="min-h-[42px] w-full rounded-[10px] border border-line bg-surface px-3 font-mono text-[13.5px] font-normal text-ink outline-none focus:border-primary"
                  />
                </label>
              </div>
            </section>

            {/* Section 2: Route Stops */}
            <section className="partner-surface-card space-y-4 rounded-[16px] p-5">
              <h2 className="text-[15px] font-extrabold text-ink">
                {t('outboundLoads:editor.routeSection')}
              </h2>
              <div className="grid gap-4 sm:grid-cols-2">
                {/* Origin */}
                <div className="space-y-3 rounded-[12px] border border-line-subtle bg-surface-subtle p-4">
                  <label className="block space-y-1 text-[12.5px] font-bold text-ink">
                    <span>{t('outboundLoads:editor.originCity')} *</span>
                    <select
                      id="outbound-origin-city"
                      required
                      value={originCityId}
                      onChange={(e) => setOriginCityId(e.target.value)}
                      className="min-h-[42px] w-full rounded-[10px] border border-line bg-surface px-3 text-[13px] text-ink outline-none focus:border-primary"
                    >
                      <option value="">{t('outboundLoads:editor.selectOption')}</option>
                      {selectableCities.map((c) => (
                        <option key={c.cityId} value={c.cityId}>
                          {lang === 'en' ? c.nameEn : c.nameAr}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block space-y-1 text-[12px] font-semibold text-ink-secondary">
                    <span>{t('outboundLoads:editor.originFacility')}</span>
                    <input
                      type="text"
                      value={originFacility}
                      onChange={(e) => setOriginFacility(e.target.value)}
                      className="min-h-[40px] w-full rounded-[10px] border border-line bg-surface px-3 text-[13px] text-ink outline-none focus:border-primary"
                    />
                  </label>
                  <label className="block space-y-1 text-[12px] font-semibold text-ink-secondary">
                    <span>{t('outboundLoads:editor.originAddress')}</span>
                    <input
                      type="text"
                      value={originAddress}
                      onChange={(e) => setOriginAddress(e.target.value)}
                      className="min-h-[40px] w-full rounded-[10px] border border-line bg-surface px-3 text-[13px] text-ink outline-none focus:border-primary"
                    />
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={originContactName}
                      onChange={(e) => setOriginContactName(e.target.value)}
                      placeholder={t('outboundLoads:editor.originContactName')}
                      className="min-h-[38px] w-full rounded-[10px] border border-line bg-surface px-2.5 text-[12.5px] text-ink outline-none focus:border-primary"
                    />
                    <input
                      type="tel"
                      dir="ltr"
                      value={originContactPhone}
                      onChange={(e) => setOriginContactPhone(e.target.value)}
                      placeholder="+96777..."
                      className="min-h-[38px] w-full rounded-[10px] border border-line bg-surface px-2.5 text-[12.5px] text-ink outline-none focus:border-primary"
                    />
                  </div>
                </div>

                {/* Destination */}
                <div className="space-y-3 rounded-[12px] border border-line-subtle bg-surface-subtle p-4">
                  <label className="block space-y-1 text-[12.5px] font-bold text-ink">
                    <span>{t('outboundLoads:editor.destCity')} *</span>
                    <select
                      id="outbound-dest-city"
                      required
                      value={destCityId}
                      onChange={(e) => setDestCityId(e.target.value)}
                      className="min-h-[42px] w-full rounded-[10px] border border-line bg-surface px-3 text-[13px] text-ink outline-none focus:border-primary"
                    >
                      <option value="">{t('outboundLoads:editor.selectOption')}</option>
                      {selectableCities.map((c) => (
                        <option key={c.cityId} value={c.cityId}>
                          {lang === 'en' ? c.nameEn : c.nameAr}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block space-y-1 text-[12px] font-semibold text-ink-secondary">
                    <span>{t('outboundLoads:editor.destFacility')}</span>
                    <input
                      type="text"
                      value={destFacility}
                      onChange={(e) => setDestFacility(e.target.value)}
                      className="min-h-[40px] w-full rounded-[10px] border border-line bg-surface px-3 text-[13px] text-ink outline-none focus:border-primary"
                    />
                  </label>
                  <label className="block space-y-1 text-[12px] font-semibold text-ink-secondary">
                    <span>{t('outboundLoads:editor.destAddress')}</span>
                    <input
                      type="text"
                      value={destAddress}
                      onChange={(e) => setDestAddress(e.target.value)}
                      className="min-h-[40px] w-full rounded-[10px] border border-line bg-surface px-3 text-[13px] text-ink outline-none focus:border-primary"
                    />
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={destContactName}
                      onChange={(e) => setDestContactName(e.target.value)}
                      placeholder={t('outboundLoads:editor.destContactName')}
                      className="min-h-[38px] w-full rounded-[10px] border border-line bg-surface px-2.5 text-[12.5px] text-ink outline-none focus:border-primary"
                    />
                    <input
                      type="tel"
                      dir="ltr"
                      value={destContactPhone}
                      onChange={(e) => setDestContactPhone(e.target.value)}
                      placeholder="+96777..."
                      className="min-h-[38px] w-full rounded-[10px] border border-line bg-surface px-2.5 text-[12.5px] text-ink outline-none focus:border-primary"
                    />
                  </div>
                </div>
              </div>
            </section>

            {/* Section 3: Cargo, Truck & Pricing */}
            <section className="partner-surface-card space-y-4 rounded-[16px] p-5">
              <h2 className="text-[15px] font-extrabold text-ink">
                {t('outboundLoads:editor.cargoSection')}
              </h2>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <label className="block space-y-1 text-[12.5px] font-bold text-ink">
                  <span>{t('outboundLoads:editor.cargoCategory')} *</span>
                  <select
                    id="outbound-cargo-cat"
                    required
                    value={cargoCategoryId}
                    onChange={(e) => setCargoCategoryId(e.target.value)}
                    className="min-h-[42px] w-full rounded-[10px] border border-line bg-surface px-3 text-[13px] text-ink outline-none focus:border-primary"
                  >
                    <option value="">{t('outboundLoads:editor.selectOption')}</option>
                    {(catalogs?.cargoCategories ?? []).map((cat) => (
                      <option key={cat.cargoCategoryId} value={cat.cargoCategoryId}>
                        {lang === 'en' ? cat.nameEn : cat.nameAr}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1 text-[12.5px] font-bold text-ink">
                  <span>{t('outboundLoads:editor.weightTons')} *</span>
                  <input
                    id="outbound-weight-tons"
                    type="number"
                    min="0.5"
                    step="0.5"
                    required
                    dir="ltr"
                    value={weightTons}
                    onChange={(e) => setWeightTons(e.target.value)}
                    className="min-h-[42px] w-full rounded-[10px] border border-line bg-surface px-3 text-[13px] tabular-nums text-ink outline-none focus:border-primary"
                  />
                </label>

                <label className="block space-y-1 text-[12.5px] font-bold text-ink">
                  <span>{t('outboundLoads:editor.truckType')} *</span>
                  <select
                    id="outbound-truck-type"
                    required
                    value={truckTypeId}
                    onChange={(e) => setTruckTypeId(e.target.value)}
                    className="min-h-[42px] w-full rounded-[10px] border border-line bg-surface px-3 text-[13px] text-ink outline-none focus:border-primary"
                  >
                    <option value="">{t('outboundLoads:editor.selectOption')}</option>
                    {(catalogs?.trucks ?? []).map((tr) => (
                      <option key={tr.truckTypeId} value={tr.truckTypeId}>
                        {lang === 'en' ? tr.nameEn : tr.nameAr}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1 text-[12.5px] font-bold text-ink">
                  <span>{t('outboundLoads:editor.bodyType')}</span>
                  <select
                    id="outbound-body-type"
                    value={bodyTypeId}
                    onChange={(e) => setBodyTypeId(e.target.value)}
                    className="min-h-[42px] w-full rounded-[10px] border border-line bg-surface px-3 text-[13px] text-ink outline-none focus:border-primary"
                  >
                    <option value="">{t('outboundLoads:editor.selectOption')}</option>
                    {(catalogs?.bodies ?? []).map((b) => (
                      <option key={b.bodyTypeId} value={b.bodyTypeId}>
                        {lang === 'en' ? b.nameEn : b.nameAr}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1 text-[12.5px] font-bold text-ink">
                  <span>{t('outboundLoads:editor.pricingMode')}</span>
                  <select
                    value={pricingMode}
                    onChange={(e) =>
                      setPricingMode(e.target.value as 'OpenBidding' | 'FixedPriceInstantBook')
                    }
                    className="min-h-[42px] w-full rounded-[10px] border border-line bg-surface px-3 text-[13px] text-ink outline-none focus:border-primary"
                  >
                    <option value="OpenBidding">{t('outboundLoads:editor.openBidding')}</option>
                    <option value="FixedPriceInstantBook">
                      {t('outboundLoads:editor.instantBook')}
                    </option>
                  </select>
                </label>

                <div className="grid grid-cols-3 gap-2">
                  <label className="col-span-2 block space-y-1 text-[12.5px] font-bold text-ink">
                    <span>{t('outboundLoads:editor.freightPrice')}</span>
                    <input
                      id="outbound-freight-price"
                      type="number"
                      min="1"
                      dir="ltr"
                      value={freightPrice}
                      onChange={(e) => setFreightPrice(e.target.value)}
                      className="min-h-[42px] w-full rounded-[10px] border border-line bg-surface px-3 text-[13px] tabular-nums text-ink outline-none focus:border-primary"
                    />
                  </label>
                  <label className="block space-y-1 text-[12.5px] font-bold text-ink">
                    <span>{t('outboundLoads:editor.currency')}</span>
                    <select
                      value={currency}
                      onChange={(e) => setCurrency(e.target.value)}
                      className="min-h-[42px] w-full rounded-[10px] border border-line bg-surface px-2 text-[13px] text-ink outline-none focus:border-primary"
                    >
                      {(catalogs?.currencies ?? [{ currencyCode: 'YER' }]).map((cur) => (
                        <option key={cur.currencyCode} value={cur.currencyCode}>
                          {cur.currencyCode}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <label className="block space-y-1 text-[12.5px] font-bold text-ink">
                  <span>{t('outboundLoads:editor.pickupStart')}</span>
                  <input
                    type="datetime-local"
                    dir="ltr"
                    value={pickupStart}
                    onChange={(e) => setPickupStart(e.target.value)}
                    className="min-h-[42px] w-full rounded-[10px] border border-line bg-surface px-3 text-[13px] text-ink outline-none focus:border-primary"
                  />
                </label>

                <label className="block space-y-1 text-[12.5px] font-bold text-ink">
                  <span>{t('outboundLoads:editor.deliveryDeadline')}</span>
                  <input
                    type="datetime-local"
                    dir="ltr"
                    value={deliveryDeadline}
                    onChange={(e) => setDeliveryDeadline(e.target.value)}
                    className="min-h-[42px] w-full rounded-[10px] border border-line bg-surface px-3 text-[13px] text-ink outline-none focus:border-primary"
                  />
                </label>
              </div>

              <label className="block space-y-1 text-[12.5px] font-bold text-ink">
                <span>{t('outboundLoads:editor.handlingNotes')}</span>
                <textarea
                  rows={2}
                  value={handlingNotes}
                  onChange={(e) => setHandlingNotes(e.target.value)}
                  className="w-full rounded-[10px] border border-line bg-surface p-3 text-[13px] text-ink outline-none focus:border-primary"
                />
              </label>
            </section>

            {/* Footer Action Bar */}
            <div className="flex flex-wrap items-center justify-end gap-3">
              <button
                type="submit"
                disabled={submitting}
                className="partner-btn-press inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-[12px] border border-line bg-surface px-5 text-[13.5px] font-bold text-ink hover:border-primary disabled:opacity-50"
              >
                <span>{t('outboundLoads:editor.saveDraft')}</span>
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleSave(true)}
                className="partner-btn-press inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-[12px] bg-primary px-5 text-[13.5px] font-bold text-on-accent shadow-xs hover:bg-primary-hover disabled:opacity-50"
              >
                <AppIcon name="check" size="xs" />
                <span>{t('outboundLoads:editor.saveAndPublish')}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </PartnerShell>
  );
}
