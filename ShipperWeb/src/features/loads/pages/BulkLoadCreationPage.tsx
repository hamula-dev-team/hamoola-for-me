import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import { ShipperApiError } from '../../../shared/api/httpClient.ts';
import { useShipperSession as useShipperProfileSession } from '../../../shared/auth/shipperSessionContext.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { ShipperShell } from '../../../shared/components/layout/ShipperShell.tsx';
import { SearchableSelect } from '../../../shared/components/ui/SearchableSelect.tsx';
import { StatusBadge } from '../../../shared/components/ui/StatusBadge.tsx';
import { ToastBanner } from '../../../shared/components/ui/ToastBanner.tsx';
import { useToastNotifications } from '../../../shared/hooks/useToastNotifications.ts';
import { loadShipperCatalogBundle } from '../api/publicCatalogsApi.ts';
import { shipperLoadsApi } from '../api/shipperLoadsApi.ts';
import {
  savedLocationsApi,
  type SavedLocationDto,
  useSavedLocations,
} from '../../saved-locations/index.ts';
import type {
  BulkCreateDraftsResultDto,
  ShipperCatalogBundle,
} from '../types/loads.types.ts';

type WizardStep = 1 | 2 | 3 | 4;
type SplitMode = 'byTripWeight' | 'byTripCount' | 'manual';
type ScheduleMode = 'unified' | 'dailyStagger';

interface PlannedTripRow {
  seq: number;
  weightTons: string;
  pickupDate: string;
  priceAmount: string;
}

function addDaysToIsoDate(baseDate: string, daysOffset: number): string {
  const parsed = new Date(`${baseDate}T08:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return baseDate;
  parsed.setUTCDate(parsed.getUTCDate() + daysOffset);
  return parsed.toISOString().slice(0, 10);
}

function defaultTomorrowDate(): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + 2);
  return d.toISOString().slice(0, 10);
}

/**
 * PH01 Bulk Load Creation Wizard (1..N independent loads created atomically in one batch).
 * Adheres strictly to DEC-PROD-004/005 (independent lifecycle per trip, Idempotency-Key guard,
 * zero operational LoadGroup coupling, PublishPreHold notice for InstantBook).
 */
export function BulkLoadCreationPage() {
  const { t, i18n } = useTranslation(['loads', 'savedLocations', 'common']);
  const lang = i18n.language === 'en' ? 'en' : 'ar';
  const navigate = useNavigate();
  const { actorUserId, ownerAccountId, profileType, isCommercial } = useShipperProfileSession();
  const { items: savedLocations } = useSavedLocations();
  const [selectedOriginSaved, setSelectedOriginSaved] = useState<SavedLocationDto | null>(null);
  const [selectedDestSaved, setSelectedDestSaved] = useState<SavedLocationDto | null>(null);
  const { toasts, pushToast, dismissToast, pauseToast, resumeToast } =
    useToastNotifications();

  const [catalogs, setCatalogs] = useState<ShipperCatalogBundle | null>(null);
  const [loadingCatalogs, setLoadingCatalogs] = useState(true);
  const [step, setStep] = useState<WizardStep>(1);

  // Step 1: Shared Route & Cargo
  const [batchLabel, setBatchLabel] = useState('');
  const [originCityId, setOriginCityId] = useState('');
  const [destinationCityId, setDestinationCityId] = useState('');
  const [cargoCategoryId, setCargoCategoryId] = useState('');
  const [truckTypeId, setTruckTypeId] = useState('');
  const [currencyCode, setCurrencyCode] = useState('YER');
  const [handlingNotes, setHandlingNotes] = useState('');

  // Step 2: Quantity Split
  const [splitMode, setSplitMode] = useState<SplitMode>('byTripWeight');
  const [totalWeightTons, setTotalWeightTons] = useState('100');
  const [perTripWeightTons, setPerTripWeightTons] = useState('25');
  const [tripCountInput, setTripCountInput] = useState('4');
  const [manualWeights, setManualWeights] = useState<string[]>(['25', '25', '25', '25']);

  // Step 3: Schedule & Pricing
  const [isNegotiable, setIsNegotiable] = useState(true);
  const [defaultTripPrice, setDefaultTripPrice] = useState('340000');
  const [audience, setAudience] = useState<
    'AllProviders' | 'IndependentDriversOnly' | 'TransportPartnersOnly' | null
  >(null);
  const [scheduleMode, setScheduleMode] = useState<ScheduleMode>('dailyStagger');
  const [firstPickupDate, setFirstPickupDate] = useState<string>(defaultTomorrowDate);

  // Step 4: Submission & Result
  const [submitting, setSubmitting] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [createdBatch, setCreatedBatch] = useState<BulkCreateDraftsResultDto | null>(null);
  const idempotencyKeyRef = useRef<string>(
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? `bulk-${crypto.randomUUID()}`
      : `bulk-${Date.now()}`,
  );

  const actor = useMemo(
    () => ({ actorUserId, ownerAccountId, profileType }),
    [actorUserId, ownerAccountId, profileType],
  );

  useEffect(() => {
    let active = true;
    loadShipperCatalogBundle()
      .then((bundle) => {
        if (!active) return;
        setCatalogs(bundle);
        const cities = bundle.geography.cities.filter((c) => !c.isOtherOption);
        if (cities.length >= 2) {
          setOriginCityId((prev) => prev || cities[0].cityId);
          setDestinationCityId((prev) => prev || cities[1].cityId);
        }
        const activeCats = bundle.cargo.cargoCategories.filter((c) => c.isActive);
        if (activeCats.length > 0) {
          setCargoCategoryId((prev) => prev || activeCats[0].cargoCategoryId);
        }
        if (bundle.vehicles.trucks.length > 0) {
          setTruckTypeId((prev) => prev || bundle.vehicles.trucks[0].truckTypeId);
        }
        setLoadingCatalogs(false);
      })
      .catch(() => {
        if (active) setLoadingCatalogs(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const maxPerBatch = catalogs?.governance?.limits.maxBulkLoadsPerBatch ?? 30;
  const cities = useMemo(
    () => (catalogs?.geography.cities ?? []).filter((c) => !c.isOtherOption),
    [catalogs],
  );
  const categories = useMemo(
    () => (catalogs?.cargo.cargoCategories ?? []).filter((c) => c.isActive),
    [catalogs],
  );
  const trucks = useMemo(
    () => catalogs?.vehicles.trucks ?? [],
    [catalogs],
  );
  const currencies = useMemo(
    () => (catalogs?.currencies ?? []).filter((c) => c.isAllowedForFreight && c.isActive),
    [catalogs],
  );
  const tonUnitId = useMemo(
    () =>
      catalogs?.cargo.measurementUnits.find(
        (u) => u.code.toUpperCase() === 'TON' || u.conversionFactorToBase === 1000,
      )?.unitId ?? null,
    [catalogs],
  );

  const allowedAudiences = useMemo(() => {
    const policies = catalogs?.governance?.audiencePolicies ?? [];
    return policies.filter(
      (policy) =>
        policy.isActive &&
        (isCommercial ? policy.allowedForCommercialShipper : policy.allowedForIndividualShipper),
    );
  }, [catalogs, isCommercial]);

  const effectiveAudience = useMemo<
    'AllProviders' | 'IndependentDriversOnly' | 'TransportPartnersOnly' | null
  >(() => {
    if (audience && allowedAudiences.some((policy) => policy.code === audience)) return audience;
    const roleDefault = allowedAudiences.find((policy) =>
      isCommercial ? policy.isDefaultForCommercialShipper : policy.isDefaultForIndividualShipper,
    )?.code;
    const chosen = roleDefault ?? (allowedAudiences.length === 1 ? allowedAudiences[0].code : null);
    return chosen === 'AllProviders' ||
      chosen === 'IndependentDriversOnly' ||
      chosen === 'TransportPartnersOnly'
      ? chosen
      : null;
  }, [allowedAudiences, audience, isCommercial]);

  const ownerCommissionRate = useMemo<number | null>(() => {
    const matched = catalogs?.governance?.commissionRates?.find(
      (policy) =>
        policy.actorRoleCode === (isCommercial ? 'CommercialShipper' : 'IndividualShipper'),
    );
    return typeof matched?.ownerCommissionRate === 'number' &&
      Number.isFinite(matched.ownerCommissionRate)
      ? matched.ownerCommissionRate
      : null;
  }, [catalogs, isCommercial]);

  // Derive planned trips deterministically from splitMode + scheduleMode
  const plannedTrips = useMemo<PlannedTripRow[]>(() => {
    const total = Number(totalWeightTons);
    const weights: number[] = [];

    if (splitMode === 'byTripWeight') {
      const perTrip = Number(perTripWeightTons);
      if (Number.isFinite(total) && total > 0 && Number.isFinite(perTrip) && perTrip > 0) {
        const count = Math.max(1, Math.ceil(total / perTrip));
        if (count > maxPerBatch) {
          // Expose overflow count cleanly so validation rejects without dumping leftover weight into the final load.
          return Array.from({ length: count }, (_, idx) => ({
            seq: idx + 1,
            weightTons: String(perTrip),
            pickupDate:
              scheduleMode === 'dailyStagger'
                ? addDaysToIsoDate(firstPickupDate, idx)
                : firstPickupDate,
            priceAmount: defaultTripPrice,
          }));
        }
        let rem = total;
        for (let i = 0; i < count; i++) {
          const w = i === count - 1 ? Number(Math.max(0.001, rem).toFixed(3)) : Math.min(perTrip, rem);
          weights.push(Number(w.toFixed(3)));
          rem = Math.max(0, rem - w);
        }
      }
    } else if (splitMode === 'byTripCount') {
      const count = Math.max(1, Math.floor(Number(tripCountInput) || 1));
      if (count > maxPerBatch) {
        return Array.from({ length: count }, (_, idx) => ({
          seq: idx + 1,
          weightTons: String(Number((total / count).toFixed(3)) || 0),
          pickupDate:
            scheduleMode === 'dailyStagger'
              ? addDaysToIsoDate(firstPickupDate, idx)
              : firstPickupDate,
          priceAmount: defaultTripPrice,
        }));
      }
      if (Number.isFinite(total) && total > 0) {
        const base = Number((total / count).toFixed(3));
        let acc = 0;
        for (let i = 0; i < count; i++) {
          const w = i === count - 1 ? Number(Math.max(0.001, total - acc).toFixed(3)) : base;
          weights.push(w);
          acc += w;
        }
      }
    } else {
      for (const raw of manualWeights) {
        const n = Number(raw);
        weights.push(Number.isFinite(n) && n > 0 ? n : 0);
      }
    }

    return weights.map((w, idx) => ({
      seq: idx + 1,
      weightTons: String(w),
      pickupDate:
        scheduleMode === 'dailyStagger'
          ? addDaysToIsoDate(firstPickupDate, idx)
          : firstPickupDate,
      priceAmount: defaultTripPrice,
    }));
  }, [
    defaultTripPrice,
    firstPickupDate,
    manualWeights,
    maxPerBatch,
    perTripWeightTons,
    scheduleMode,
    splitMode,
    totalWeightTons,
    tripCountInput,
  ]);

  const financialPreview = useMemo(() => {
    const tripFreights = plannedTrips.map((trip) => {
      const amount = Number(trip.priceAmount);
      return Number.isFinite(amount) && amount > 0 ? amount : null;
    });
    const totalFreight = tripFreights.every((amount) => amount !== null)
      ? tripFreights.reduce((sum, amount) => sum + (amount ?? 0), 0)
      : null;
    const totalServiceFees =
      ownerCommissionRate !== null && totalFreight !== null
        ? Math.round(totalFreight * ownerCommissionRate * 100) / 100
        : null;
    const totalRequiredHold = isNegotiable
      ? 0
      : totalFreight !== null && totalServiceFees !== null
        ? Math.round((totalFreight + totalServiceFees) * 100) / 100
        : null;
    return { totalFreight, totalServiceFees, totalRequiredHold };
  }, [isNegotiable, ownerCommissionRate, plannedTrips]);

  const plannedTotalTons = useMemo(
    () =>
      Number(
        plannedTrips.reduce((sum, item) => sum + (Number(item.weightTons) || 0), 0).toFixed(3),
      ),
    [plannedTrips],
  );
  const manualRemainderTons = useMemo(() => {
    const target = Number(totalWeightTons);
    if (!Number.isFinite(target) || target <= 0) return 0;
    return Number((target - plannedTotalTons).toFixed(3));
  }, [plannedTotalTons, totalWeightTons]);

  const validateCurrentStep = (targetStep: WizardStep): string | null => {
    if (targetStep >= 2) {
      if (!originCityId || !destinationCityId) {
        return t('loads:bulk.validation.routeRequired');
      }
      if (originCityId === destinationCityId) {
        return t('loads:bulk.validation.sameOriginDestination');
      }
      if (!cargoCategoryId) {
        return t('loads:bulk.validation.cargoRequired');
      }
    }
    if (targetStep >= 3) {
      if (plannedTrips.length < 1) {
        return t('loads:bulk.validation.minOneTrip');
      }
      if (plannedTrips.length > maxPerBatch) {
        return t('loads:bulk.validation.maxBatchExceeded', { max: maxPerBatch });
      }
      if (plannedTrips.some((tr) => !(Number(tr.weightTons) > 0))) {
        return t('loads:bulk.validation.tripWeightPositive');
      }
      if (splitMode === 'manual' && Math.abs(manualRemainderTons) > 0.01) {
        return t('loads:bulk.validation.manualRemainderZero', {
          rem: manualRemainderTons,
        });
      }
    }
    if (targetStep >= 4) {
      if (!firstPickupDate) {
        return t('loads:bulk.validation.pickupDateRequired');
      }
      if (!isNegotiable && !(Number(defaultTripPrice) > 0)) {
        return t('loads:bulk.validation.fixedPriceRequired');
      }
    }
    return null;
  };

  const goToStep = (next: WizardStep) => {
    if (next > step) {
      const err = validateCurrentStep(next);
      if (err) {
        setValidationError(err);
        return;
      }
    }
    setValidationError(null);
    setStep(next);
  };

  const normalizePrecision = (
    raw: string | null | undefined,
    lat: number | null | undefined,
  ): 'ExactPin' | 'CityCenterApprox' | 'HubCenter' => {
    if (raw === 'ExactPin' || raw === 'HubCenter' || raw === 'CityCenterApprox') {
      return raw;
    }
    return lat !== null && lat !== undefined ? 'ExactPin' : 'CityCenterApprox';
  };

  const handleSubmitBatch = async () => {
    const err = validateCurrentStep(4);
    if (err) {
      setValidationError(err);
      return;
    }

    const originCity = cities.find((c) => c.cityId === originCityId);
    const destCity = cities.find((c) => c.cityId === destinationCityId);
    if (!originCity || !destCity) {
      setValidationError(t('loads:bulk.validation.routeRequired'));
      return;
    }

    setSubmitting(true);
    setValidationError(null);

    try {
      const priceValue = Number(defaultTripPrice);
      const validPrice = Number.isFinite(priceValue) && priceValue > 0 ? priceValue : null;

      const result = await shipperLoadsApi.bulkCreateDrafts(
        {
          idempotencyKey: idempotencyKeyRef.current,
          batchLabel:
            batchLabel.trim() ||
            `${lang === 'en' ? originCity.nameEn : originCity.nameAr} ${
              lang === 'en' ? '→' : '←'
            } ${lang === 'en' ? destCity.nameEn : destCity.nameAr} (${plannedTrips.length})`,
          loadSource: 'ShipperLoad',
          bookingModel: 'Spot',
          primaryCargoCategoryId: cargoCategoryId,
          weightInputMode: 'EstimatedTotalWeightAllowed',
          preferredWeightUnitId: tonUnitId,
          truckTypeSelectionMode: 'Standard',
          truckTypeId: truckTypeId || null,
          handlingInstructions: handlingNotes.trim() || null,
          isNegotiable,
          freightPriceAmount: validPrice,
          loadCurrency: currencyCode || 'YER',
          draftAudience: effectiveAudience,
          totalPlannedWeightKg:
            Number(totalWeightTons) > 0 ? Math.round(Number(totalWeightTons) * 1000) : null,
          locations: [
            {
              locationType: 'Pickup',
              sequenceOrder: 1,
              regionId: selectedOriginSaved?.regionId ?? originCity.regionId,
              cityId: selectedOriginSaved?.cityId ?? originCity.cityId,
              logisticsHubId: selectedOriginSaved?.logisticsHubId ?? null,
              districtId: selectedOriginSaved?.districtId ?? null,
              customCityName: selectedOriginSaved?.customCityName ?? null,
              customDistrictName: selectedOriginSaved?.customDistrictName ?? null,
              latitude: selectedOriginSaved?.latitude ?? originCity.centerLatitude,
              longitude: selectedOriginSaved?.longitude ?? originCity.centerLongitude,
              coordinatePrecision: normalizePrecision(
                selectedOriginSaved?.coordinatePrecision,
                selectedOriginSaved?.latitude,
              ),
              facilityName: selectedOriginSaved?.facilityName ?? selectedOriginSaved?.label ?? null,
              addressLine: selectedOriginSaved?.addressLine ?? null,
              locationLandmarkNotes: selectedOriginSaved?.locationLandmarkNotes ?? null,
              windowStartUtc: null,
              windowEndUtc: null,
              contactName: selectedOriginSaved?.contactName ?? null,
              contactPhone: selectedOriginSaved?.contactPhone ?? null,
            },
            {
              locationType: 'Dropoff',
              sequenceOrder: 2,
              regionId: selectedDestSaved?.regionId ?? destCity.regionId,
              cityId: selectedDestSaved?.cityId ?? destCity.cityId,
              logisticsHubId: selectedDestSaved?.logisticsHubId ?? null,
              districtId: selectedDestSaved?.districtId ?? null,
              customCityName: selectedDestSaved?.customCityName ?? null,
              customDistrictName: selectedDestSaved?.customDistrictName ?? null,
              latitude: selectedDestSaved?.latitude ?? destCity.centerLatitude,
              longitude: selectedDestSaved?.longitude ?? destCity.centerLongitude,
              coordinatePrecision: normalizePrecision(
                selectedDestSaved?.coordinatePrecision,
                selectedDestSaved?.latitude,
              ),
              facilityName: selectedDestSaved?.facilityName ?? selectedDestSaved?.label ?? null,
              addressLine: selectedDestSaved?.addressLine ?? null,
              locationLandmarkNotes: selectedDestSaved?.locationLandmarkNotes ?? null,
              windowStartUtc: null,
              windowEndUtc: null,
              contactName: selectedDestSaved?.contactName ?? null,
              contactPhone: selectedDestSaved?.contactPhone ?? null,
            },
          ],
          trips: plannedTrips.map((row) => {
            const tons = Number(row.weightTons);
            const startIso = new Date(`${row.pickupDate}T08:00:00Z`).toISOString();
            const endIso = new Date(`${row.pickupDate}T12:00:00Z`).toISOString();
            const deadlineIso = new Date(
              `${addDaysToIsoDate(row.pickupDate, 2)}T18:00:00Z`,
            ).toISOString();
            return {
              estimatedTotalWeightKg: Math.round(tons * 1000),
              enteredWeightValue: tons,
              pickupWindowStartUtc: startIso,
              pickupWindowEndUtc: endIso,
              deliveryDeadlineUtc: deadlineIso,
              freightPriceAmount: validPrice,
            };
          }),
        },
        idempotencyKeyRef.current,
        actor,
      );

      setCreatedBatch(result);
      pushToast(
        'success',
        t('loads:bulk.createdToast', { count: result.createdCount }),
      );
      idempotencyKeyRef.current =
        typeof crypto !== 'undefined' && 'randomUUID' in crypto
          ? `bulk-${crypto.randomUUID()}`
          : `bulk-${Date.now()}`;
    } catch (e) {
      if (e instanceof ShipperApiError && e.message) {
        setValidationError(e.message);
      } else {
        setValidationError(t('common:errors.apiUnavailable'));
      }
    } finally {
      setSubmitting(false);
    }
  };

  const originCityObj = cities.find((c) => c.cityId === originCityId);
  const destCityObj = cities.find((c) => c.cityId === destinationCityId);

  return (
    <ShipperShell
      breadcrumb={[t('common:nav.groups.loads'), t('loads:bulk.pageTitle')]}
    >
      <div className="space-y-5">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="icon-chip icon-chip--primary">
              <AppIcon name="layers" size="sm" />
            </span>
            <div>
              <h1 className="text-[22px] font-bold tracking-tight text-ink">
                {t('loads:bulk.pageTitle')}
              </h1>
              <p className="text-[13.5px] text-ink-muted">
                {t('loads:bulk.pageSubtitle', { max: maxPerBatch })}
              </p>
            </div>
          </div>

          <Link
            to="/loads/drafts"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-[10px] border border-line bg-surface px-3.5 text-[13px] font-bold text-ink hover:border-primary"
          >
            <AppIcon name="chevronRight" size="xs" className="ltr:rotate-180" />
            <span>{t('loads:bulk.backToDrafts')}</span>
          </Link>
        </header>

        {/* Created Batch Success Summary (Fast Individual Open/Publish) */}
        {createdBatch ? (
          <section className="shipper-surface-card space-y-5 rounded-[18px] border border-success-border bg-surface p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <span className="icon-chip icon-chip--success">
                  <AppIcon name="check" size="sm" />
                </span>
                <div>
                  <h2 className="text-[18px] font-extrabold text-ink">
                    {t('loads:bulk.successTitle', { count: createdBatch.createdCount })}
                  </h2>
                  <p className="mt-0.5 text-[13px] text-ink-muted">
                    {createdBatch.batchLabel} • {t('loads:bulk.independentNote')}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => navigate('/loads/drafts')}
                  className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-[10px] bg-primary px-4 text-[13px] font-bold text-on-accent hover:bg-primary-hover"
                >
                  <span>{t('loads:bulk.viewAllDrafts')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCreatedBatch(null);
                    setStep(1);
                  }}
                  className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-[10px] border border-line bg-surface px-4 text-[13px] font-bold text-ink hover:bg-surface-subtle"
                >
                  <span>{t('loads:bulk.createAnotherBatch')}</span>
                </button>
              </div>
            </div>

            <div className="overflow-x-auto rounded-[12px] border border-line-subtle">
              <table className="w-full min-w-[600px] border-collapse text-start text-[13px]">
                <thead>
                  <tr className="border-b border-line-subtle bg-surface-subtle text-[12px] font-bold text-ink-muted">
                    <th className="px-4 py-2.5 text-start">#</th>
                    <th className="px-4 py-2.5 text-start">{t('loads:table.loadNumber')}</th>
                    <th className="px-4 py-2.5 text-start">{t('loads:bulk.colWeight')}</th>
                    <th className="px-4 py-2.5 text-start">{t('loads:table.pricing')}</th>
                    <th className="px-4 py-2.5 text-end">{t('loads:table.actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line-subtle">
                  {createdBatch.createdLoads.map((item) => (
                    <tr key={item.loadId} className="hover:bg-surface-subtle/50">
                      <td dir="ltr" className="px-4 py-3 font-mono font-bold text-ink-muted tabular-nums">
                        #{item.batchSequenceNumber}
                      </td>
                      <td dir="ltr" className="px-4 py-3 font-mono font-bold text-ink tabular-nums">
                        {item.publicLoadNumber}
                      </td>
                      <td dir="ltr" className="px-4 py-3 font-semibold text-ink tabular-nums">
                        {item.estimatedTotalWeightKg
                          ? `${(item.estimatedTotalWeightKg / 1000).toFixed(1)} t`
                          : '—'}
                      </td>
                      <td dir="ltr" className="px-4 py-3 font-semibold text-ink tabular-nums">
                        {item.freightPriceAmount
                          ? `${item.freightPriceAmount.toLocaleString()} ${item.loadCurrency ?? ''}`
                          : t('loads:table.negotiable')}
                      </td>
                      <td className="px-4 py-3 text-end">
                        <Link
                          to={`/loads/drafts/${encodeURIComponent(item.loadId)}`}
                          className="inline-flex min-h-[34px] items-center gap-1.5 rounded-[8px] border border-primary-border bg-primary-soft px-3 text-[12px] font-bold text-primary-text hover:bg-primary/15"
                        >
                          <AppIcon name="edit" size="xs" />
                          <span>{t('loads:bulk.openAndPublish')}</span>
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ) : (
          <>
            {/* 4-Step Progress Bar */}
            <nav
              aria-label={t('loads:bulk.pageTitle')}
              className="grid grid-cols-2 gap-2 sm:grid-cols-4"
            >
              {([1, 2, 3, 4] as const).map((s) => {
                const isActive = step === s;
                const isDone = step > s;
                return (
                  <button
                    key={s}
                    type="button"
                    onClick={() => goToStep(s)}
                    className={`flex cursor-pointer items-center gap-2.5 rounded-[12px] border px-3.5 py-2.5 text-start transition ${
                      isActive
                        ? 'border-primary bg-primary-soft text-primary-text'
                        : isDone
                          ? 'border-success-border bg-success-soft text-success-strong'
                          : 'border-line-subtle bg-surface text-ink-muted hover:border-line'
                    }`}
                  >
                    <span
                      dir="ltr"
                      className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[12px] font-extrabold tabular-nums ${
                        isActive
                          ? 'bg-primary text-on-accent'
                          : isDone
                            ? 'bg-success text-white'
                            : 'bg-surface-subtle text-ink-muted'
                      }`}
                    >
                      {s}
                    </span>
                    <span className="truncate text-[12.5px] font-bold">
                      {t(`loads:bulk.steps.s${s}`)}
                    </span>
                  </button>
                );
              })}
            </nav>

            {validationError && (
              <div
                role="alert"
                className="flex items-center gap-2 rounded-[12px] border border-danger-border bg-danger-soft px-4 py-3 text-[13px] font-semibold text-danger-strong"
              >
                <AppIcon name="alertTriangle" size="sm" />
                <span>{validationError}</span>
              </div>
            )}

            {loadingCatalogs ? (
              <div className="h-64 animate-pulse rounded-[16px] border border-line-subtle bg-surface" />
            ) : (
              <section className="shipper-surface-card space-y-5 rounded-[16px] border border-line-subtle bg-surface p-5 sm:p-6">
                {/* STEP 1: Route & Cargo */}
                {step === 1 && (
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    {savedLocations.length > 0 && (
                      <div className="grid gap-3 rounded-[12px] border border-primary-border bg-primary-soft/50 p-3.5 md:col-span-2 md:grid-cols-2">
                        <div>
                          <label htmlFor="bulk-saved-origin" className="mb-1 block text-[12px] font-bold text-primary-text">
                            {t('savedLocations:picker.title')} ({t('savedLocations:roles.Pickup')})
                          </label>
                          <SearchableSelect
                            id="bulk-saved-origin"
                            value={selectedOriginSaved?.savedLocationId ?? ''}
                            onValueChange={(id) => {
                              const picked = savedLocations.find((s) => s.savedLocationId === id) ?? null;
                              setSelectedOriginSaved(picked);
                              if (picked?.cityId) setOriginCityId(picked.cityId);
                              if (picked) {
                                void savedLocationsApi.recordUse(picked.savedLocationId, actor).catch(() => undefined);
                              }
                            }}
                            className="shipper-input px-3 text-[12.5px]"
                          >
                            <option value="">{t('savedLocations:picker.placeholder')}</option>
                            {savedLocations
                              .filter((s) => s.locationRole === 'Pickup' || s.locationRole === 'Both')
                              .map((s) => (
                                <option key={s.savedLocationId} value={s.savedLocationId}>
                                  {s.isFavorite ? `★ ${s.label}` : s.label}
                                </option>
                              ))}
                          </SearchableSelect>
                        </div>
                        <div>
                          <label htmlFor="bulk-saved-dest" className="mb-1 block text-[12px] font-bold text-primary-text">
                            {t('savedLocations:picker.title')} ({t('savedLocations:roles.Dropoff')})
                          </label>
                          <SearchableSelect
                            id="bulk-saved-dest"
                            value={selectedDestSaved?.savedLocationId ?? ''}
                            onValueChange={(id) => {
                              const picked = savedLocations.find((s) => s.savedLocationId === id) ?? null;
                              setSelectedDestSaved(picked);
                              if (picked?.cityId) setDestinationCityId(picked.cityId);
                              if (picked) {
                                void savedLocationsApi.recordUse(picked.savedLocationId, actor).catch(() => undefined);
                              }
                            }}
                            className="shipper-input px-3 text-[12.5px]"
                          >
                            <option value="">{t('savedLocations:picker.placeholder')}</option>
                            {savedLocations
                              .filter((s) => s.locationRole === 'Dropoff' || s.locationRole === 'Both')
                              .map((s) => (
                                <option key={s.savedLocationId} value={s.savedLocationId}>
                                  {s.isFavorite ? `★ ${s.label}` : s.label}
                                </option>
                              ))}
                          </SearchableSelect>
                        </div>
                      </div>
                    )}

                    <div className="md:col-span-2">
                      <label htmlFor="bulk-label" className="mb-1.5 block text-[13px] font-bold text-ink">
                        {t('loads:bulk.fields.batchLabel')}
                      </label>
                      <input
                        id="bulk-label"
                        type="text"
                        value={batchLabel}
                        onChange={(e) => setBatchLabel(e.target.value)}
                        placeholder={t('loads:bulk.fields.batchLabelPlaceholder')}
                        className="shipper-input px-3.5"
                      />
                    </div>

                    <div>
                      <label htmlFor="bulk-origin" className="mb-1.5 block text-[13px] font-bold text-ink">
                        {t('loads:bulk.fields.originCity')}
                      </label>
                      <SearchableSelect
                        id="bulk-origin"
                        value={originCityId}
                        onValueChange={setOriginCityId}
                        className="shipper-input px-3"
                      >
                        {cities.map((c) => (
                          <option key={c.cityId} value={c.cityId}>
                            {lang === 'en' ? c.nameEn : c.nameAr}
                          </option>
                        ))}
                      </SearchableSelect>
                    </div>

                    <div>
                      <label htmlFor="bulk-dest" className="mb-1.5 block text-[13px] font-bold text-ink">
                        {t('loads:bulk.fields.destinationCity')}
                      </label>
                      <SearchableSelect
                        id="bulk-dest"
                        value={destinationCityId}
                        onValueChange={setDestinationCityId}
                        className="shipper-input px-3"
                      >
                        {cities.map((c) => (
                          <option key={c.cityId} value={c.cityId}>
                            {lang === 'en' ? c.nameEn : c.nameAr}
                          </option>
                        ))}
                      </SearchableSelect>
                    </div>

                    <div>
                      <label htmlFor="bulk-cargo" className="mb-1.5 block text-[13px] font-bold text-ink">
                        {t('loads:bulk.fields.cargoCategory')}
                      </label>
                      <SearchableSelect
                        id="bulk-cargo"
                        value={cargoCategoryId}
                        onValueChange={setCargoCategoryId}
                        className="shipper-input px-3"
                      >
                        {categories.map((c) => (
                          <option key={c.cargoCategoryId} value={c.cargoCategoryId}>
                            {lang === 'en' ? c.nameEn : c.nameAr}
                          </option>
                        ))}
                      </SearchableSelect>
                    </div>

                    <div>
                      <label htmlFor="bulk-truck" className="mb-1.5 block text-[13px] font-bold text-ink">
                        {t('loads:bulk.fields.truckType')}
                      </label>
                      <SearchableSelect
                        id="bulk-truck"
                        value={truckTypeId}
                        onValueChange={setTruckTypeId}
                        className="shipper-input px-3"
                      >
                        {trucks.map((tr) => (
                          <option key={tr.truckTypeId} value={tr.truckTypeId}>
                            {lang === 'en' ? tr.nameEn : tr.nameAr}
                          </option>
                        ))}
                      </SearchableSelect>
                    </div>

                    <div className="md:col-span-2">
                      <label htmlFor="bulk-notes" className="mb-1.5 block text-[13px] font-bold text-ink">
                        {t('loads:bulk.fields.handlingNotes')}
                      </label>
                      <input
                        id="bulk-notes"
                        type="text"
                        value={handlingNotes}
                        onChange={(e) => setHandlingNotes(e.target.value)}
                        placeholder={t('loads:bulk.fields.handlingNotesPlaceholder')}
                        className="shipper-input px-3.5"
                      />
                    </div>
                  </div>
                )}

                {/* STEP 2: Quantity Split */}
                {step === 2 && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                      {(['byTripWeight', 'byTripCount', 'manual'] as const).map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => {
                            setSplitMode(m);
                            if (m === 'manual' && manualWeights.length === 0) {
                              setManualWeights(['25', '25']);
                            }
                          }}
                          className={`min-h-[44px] cursor-pointer rounded-[12px] border px-3.5 py-2 text-[13px] font-bold transition ${
                            splitMode === m
                              ? 'border-primary bg-primary-soft text-primary-text'
                              : 'border-line-subtle bg-surface-subtle text-ink-secondary hover:border-line'
                          }`}
                        >
                          {t(`loads:bulk.splitModes.${m}`)}
                        </button>
                      ))}
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label htmlFor="bulk-total-tons" className="mb-1.5 block text-[13px] font-bold text-ink">
                          {t('loads:bulk.fields.totalWeightTons')}
                        </label>
                        <input
                          id="bulk-total-tons"
                          type="number"
                          min="0.5"
                          step="0.5"
                          dir="ltr"
                          value={totalWeightTons}
                          onChange={(e) => setTotalWeightTons(e.target.value)}
                          className="shipper-input px-3.5 font-mono font-bold tabular-nums"
                        />
                      </div>

                      {splitMode === 'byTripWeight' && (
                        <div>
                          <label htmlFor="bulk-per-trip" className="mb-1.5 block text-[13px] font-bold text-ink">
                            {t('loads:bulk.fields.maxWeightPerTripTons')}
                          </label>
                          <input
                            id="bulk-per-trip"
                            type="number"
                            min="0.5"
                            step="0.5"
                            dir="ltr"
                            value={perTripWeightTons}
                            onChange={(e) => setPerTripWeightTons(e.target.value)}
                            className="shipper-input px-3.5 font-mono font-bold tabular-nums"
                          />
                        </div>
                      )}

                      {splitMode === 'byTripCount' && (
                        <div>
                          <label htmlFor="bulk-trip-count" className="mb-1.5 block text-[13px] font-bold text-ink">
                            {t('loads:bulk.fields.tripCount', { max: maxPerBatch })}
                          </label>
                          <input
                            id="bulk-trip-count"
                            type="number"
                            min="1"
                            max={maxPerBatch}
                            step="1"
                            dir="ltr"
                            value={tripCountInput}
                            onChange={(e) => setTripCountInput(e.target.value)}
                            className="shipper-input px-3.5 font-mono font-bold tabular-nums"
                          />
                        </div>
                      )}
                    </div>

                    {splitMode === 'manual' && (
                      <div className="space-y-2.5 rounded-[12px] border border-line-subtle bg-surface-subtle p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[13px] font-bold text-ink">
                            {t('loads:bulk.manualTripsHeading', { count: manualWeights.length })}
                          </span>
                          <div className="flex items-center gap-2">
                            <StatusBadge
                              label={t('loads:bulk.remainderBadge', { rem: manualRemainderTons })}
                              tone={Math.abs(manualRemainderTons) <= 0.01 ? 'success' : 'warning'}
                            />
                            {manualWeights.length < maxPerBatch && (
                              <button
                                type="button"
                                onClick={() => setManualWeights((prev) => [...prev, '20'])}
                                className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-[8px] border border-primary bg-primary-soft px-2.5 text-[12px] font-bold text-primary-text"
                              >
                                <AppIcon name="plus" size="xs" />
                                <span>{t('loads:bulk.addTripBtn')}</span>
                              </button>
                            )}
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                          {manualWeights.map((val, idx) => (
                            <div key={idx} className="flex items-center gap-1.5">
                              <span dir="ltr" className="w-7 text-[12px] font-bold text-ink-muted tabular-nums">
                                #{idx + 1}
                              </span>
                              <input
                                type="number"
                                min="0.5"
                                step="0.5"
                                dir="ltr"
                                value={val}
                                onChange={(e) => {
                                  const next = [...manualWeights];
                                  next[idx] = e.target.value;
                                  setManualWeights(next);
                                }}
                                className="shipper-input h-9 px-2 font-mono text-[12.5px] tabular-nums"
                              />
                              {manualWeights.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setManualWeights((prev) => prev.filter((_, i) => i !== idx))
                                  }
                                  className="cursor-pointer rounded p-1 text-danger-strong hover:bg-danger-subtle"
                                  aria-label={t('common:actions.remove')}
                                >
                                  <AppIcon name="close" size="xs" />
                                </button>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] border border-info-border bg-info-soft px-4 py-3 text-[13px] font-bold text-info-strong">
                      <span>
                        {t('loads:bulk.liveSplitSummary', {
                          count: plannedTrips.length,
                          tons: plannedTotalTons,
                        })}
                      </span>
                    </div>
                  </div>
                )}

                {/* STEP 3: Schedule & Pricing */}
                {step === 3 && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label htmlFor="bulk-currency" className="mb-1.5 block text-[13px] font-bold text-ink">
                          {t('loads:bulk.fields.currency')}
                        </label>
                        <SearchableSelect
                          id="bulk-currency"
                          value={currencyCode}
                          onValueChange={setCurrencyCode}
                          className="shipper-input px-3"
                        >
                          {currencies.map((cur) => (
                            <option key={cur.currencyCode} value={cur.currencyCode}>
                              {cur.currencyCode} — {lang === 'en' ? cur.nameEn : cur.nameAr}
                            </option>
                          ))}
                        </SearchableSelect>
                      </div>

                      <div>
                        <label htmlFor="bulk-price" className="mb-1.5 block text-[13px] font-bold text-ink">
                          {isNegotiable
                            ? t('loads:bulk.fields.indicativePricePerTrip')
                            : t('loads:bulk.fields.fixedPricePerTrip')}
                        </label>
                        <input
                          id="bulk-price"
                          type="number"
                          min="0"
                          step="1000"
                          dir="ltr"
                          value={defaultTripPrice}
                          onChange={(e) => setDefaultTripPrice(e.target.value)}
                          className="shipper-input px-3.5 font-mono font-bold tabular-nums"
                        />
                      </div>

                      <div>
                        <label htmlFor="bulk-start-date" className="mb-1.5 block text-[13px] font-bold text-ink">
                          {t('loads:bulk.fields.firstPickupDate')}
                        </label>
                        <input
                          id="bulk-start-date"
                          type="date"
                          dir="ltr"
                          value={firstPickupDate}
                          onChange={(e) => setFirstPickupDate(e.target.value)}
                          className="shipper-input px-3.5 font-mono tabular-nums"
                        />
                      </div>

                      <div>
                        <span className="mb-1.5 block text-[13px] font-bold text-ink">
                          {t('loads:bulk.fields.schedulePattern')}
                        </span>
                        <div className="grid grid-cols-2 gap-2">
                          {(['dailyStagger', 'unified'] as const).map((sm) => (
                            <button
                              key={sm}
                              type="button"
                              onClick={() => setScheduleMode(sm)}
                              className={`min-h-[42px] cursor-pointer rounded-[10px] border px-3 text-[12.5px] font-bold ${
                                scheduleMode === sm
                                  ? 'border-primary bg-primary-soft text-primary-text'
                                  : 'border-line-subtle bg-surface-subtle text-ink-secondary'
                              }`}
                            >
                              {t(`loads:bulk.scheduleModes.${sm}`)}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <button
                        type="button"
                        onClick={() => setIsNegotiable(true)}
                        className={`min-h-[48px] cursor-pointer rounded-[12px] border px-4 py-2.5 text-start ${
                          isNegotiable
                            ? 'border-primary bg-primary-soft text-primary-text'
                            : 'border-line-subtle bg-surface-subtle text-ink-secondary'
                        }`}
                      >
                        <p className="text-[13px] font-bold">{t('loads:bulk.pricingModes.openBidding')}</p>
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsNegotiable(false)}
                        className={`min-h-[48px] cursor-pointer rounded-[12px] border px-4 py-2.5 text-start ${
                          !isNegotiable
                            ? 'border-primary bg-primary-soft text-primary-text'
                            : 'border-line-subtle bg-surface-subtle text-ink-secondary'
                        }`}
                      >
                        <p className="text-[13px] font-bold">{t('loads:bulk.pricingModes.instantBook')}</p>
                      </button>
                    </div>

                    {!isNegotiable && (
                      <div className="flex items-start gap-2.5 rounded-[12px] border border-warning-border bg-notice-soft px-4 py-3 text-[12.5px] font-semibold text-warning-strong">
                        <AppIcon name="shieldWarning" size="sm" className="mt-0.5 shrink-0" />
                        <span>{t('loads:bulk.preHoldNotice')}</span>
                      </div>
                    )}

                    <section className="rounded-[12px] border border-line-subtle bg-surface-subtle/50 px-4 py-3">
                      <label
                        htmlFor="bulk-publish-audience"
                        className="mb-1 block text-[12.5px] font-bold text-ink-secondary"
                      >
                        {t('loads:multiPublish.audienceLabel')}
                      </label>
                      {allowedAudiences.length === 0 ? (
                        <p role="alert" className="text-[12.5px] font-semibold text-warning-strong">
                          {t('loads:multiPublish.audienceUnavailable')}
                        </p>
                      ) : allowedAudiences.length === 1 ? (
                        <div role="status" className="rounded-[10px] border border-primary-border bg-primary-soft px-3 py-2 text-[12.5px] font-semibold text-primary-text">
                          {t('loads:multiPublish.audienceOnlyAllowed', {
                            audience: lang === 'en' ? allowedAudiences[0].nameEn : allowedAudiences[0].nameAr,
                          })}
                        </div>
                      ) : (
                        <SearchableSelect
                          id="bulk-publish-audience"
                          value={effectiveAudience ?? ''}
                          onValueChange={(value) =>
                            setAudience(
                              value as 'AllProviders' | 'IndependentDriversOnly' | 'TransportPartnersOnly',
                            )
                          }
                          className="shipper-input px-3 text-[13px]"
                        >
                          <option value="">{t('loads:multiPublish.audienceChoose')}</option>
                          {allowedAudiences.map((policy) => (
                            <option key={policy.code} value={policy.code}>
                              {lang === 'en' ? policy.nameEn : policy.nameAr}
                            </option>
                          ))}
                        </SearchableSelect>
                      )}
                      <p className="mt-1.5 text-[12px] leading-relaxed text-ink-muted">
                        {t('loads:multiPublish.audienceApplyCount', { count: plannedTrips.length })}
                      </p>
                      {effectiveAudience === null && allowedAudiences.length > 1 && (
                        <p className="mt-1 text-[12px] font-semibold text-warning-strong">
                          {t('loads:multiPublish.audienceChoose')}
                        </p>
                      )}
                    </section>
                  </div>
                )}

                {/* STEP 4: Review & Create */}
                {step === 4 && (() => {
                  const selectedTruck = trucks.find((tr) => tr.truckTypeId === truckTypeId) ?? null;
                  const maxPayload = selectedTruck?.defaultMaxPayloadTons ?? 0;
                  const overloadedTrips =
                    maxPayload > 0
                      ? plannedTrips.filter((tr) => Number(tr.weightTons) > maxPayload)
                      : [];
                  const routeArrow = lang === 'en' ? '→' : '←';
                  const audiencePolicy = allowedAudiences.find(
                    (policy) => policy.code === effectiveAudience,
                  );
                  return (
                  <div className="space-y-4">
                    {overloadedTrips.length > 0 && selectedTruck && (
                      <div
                        role="alert"
                        className="flex items-start gap-2.5 rounded-[12px] border border-warning-border bg-warning-soft/70 p-3 text-[13px] font-semibold text-warning-strong"
                      >
                        <AppIcon name="alertTriangle" size="sm" className="mt-0.5 shrink-0" />
                        <span>
                          {t('loads:bulk.payloadOverloadWarning', {
                            count: overloadedTrips.length,
                            truck: lang === 'en' ? selectedTruck.nameEn : selectedTruck.nameAr,
                            maxTons: maxPayload,
                          })}
                        </span>
                      </div>
                    )}
                    <div className="grid grid-cols-2 gap-3 rounded-[14px] border border-line-subtle bg-surface-subtle p-4 sm:grid-cols-4">
                      <div>
                        <p className="text-[11.5px] font-semibold text-ink-muted">{t('loads:table.route')}</p>
                        <p className="mt-0.5 text-[13.5px] font-bold text-ink">
                          {originCityObj ? (lang === 'en' ? originCityObj.nameEn : originCityObj.nameAr) : '—'}{' '}
                          {routeArrow}{' '}
                          {destCityObj ? (lang === 'en' ? destCityObj.nameEn : destCityObj.nameAr) : '—'}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11.5px] font-semibold text-ink-muted">{t('loads:bulk.summaryTrips')}</p>
                        <p dir="ltr" className="mt-0.5 text-[15px] font-extrabold text-primary-text tabular-nums">
                          {plannedTrips.length}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11.5px] font-semibold text-ink-muted">{t('loads:bulk.summaryTotalWeight')}</p>
                        <p dir="ltr" className="mt-0.5 text-[15px] font-extrabold text-ink tabular-nums">
                          {plannedTotalTons} {t('loads:table.tonUnit')}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11.5px] font-semibold text-ink-muted">{t('loads:table.pricing')}</p>
                        <p className="mt-0.5 text-[13px] font-bold text-ink">
                          {isNegotiable
                            ? t('loads:bulk.pricingModes.openBidding')
                            : t('loads:bulk.pricingModes.instantBook')}
                        </p>
                      </div>
                    </div>

                    <section className="rounded-[12px] border border-line-subtle bg-surface-subtle/50 px-4 py-3">
                      <p className="text-[12px] font-bold text-ink-muted">
                        {t('loads:multiPublish.audienceLabel')}
                      </p>
                      <p className="mt-1 text-[13px] font-bold text-ink">
                        {audiencePolicy
                          ? lang === 'en'
                            ? audiencePolicy.nameEn
                            : audiencePolicy.nameAr
                          : t('loads:multiPublish.audienceUnselected')}
                      </p>
                      <p className="mt-1 text-[12px] text-ink-muted">
                        {t('loads:multiPublish.audienceApplyCount', { count: plannedTrips.length })}
                      </p>
                    </section>

                    <section className="space-y-2 rounded-[12px] border border-primary-border bg-primary-soft/25 p-3.5">
                      <div className="grid gap-2 sm:grid-cols-3">
                        <div className="rounded-[10px] border border-line-subtle bg-surface px-3 py-2">
                          <p className="text-[11.5px] text-ink-muted">{t('loads:multiPublish.totalFreightLabel')}</p>
                          <p dir="ltr" className="mt-0.5 font-mono text-[13px] font-bold text-ink tabular-nums">
                            {financialPreview.totalFreight === null
                              ? '—'
                              : `${financialPreview.totalFreight.toLocaleString()} ${currencyCode}`}
                          </p>
                        </div>
                        <div className="rounded-[10px] border border-line-subtle bg-surface px-3 py-2">
                          <p className="text-[11.5px] text-ink-muted">
                            {t('loads:multiPublish.totalFeesLabel')}
                            {ownerCommissionRate !== null
                              ? ` (${Number((ownerCommissionRate * 100).toFixed(2))}%)`
                              : ''}
                          </p>
                          <p dir="ltr" className="mt-0.5 font-mono text-[13px] font-bold text-ink-secondary tabular-nums">
                            {financialPreview.totalServiceFees === null
                              ? '—'
                              : `${financialPreview.totalServiceFees.toLocaleString()} ${currencyCode}`}
                          </p>
                        </div>
                        <div className="rounded-[10px] border border-primary-border bg-surface px-3 py-2">
                          <p className="text-[11.5px] font-semibold text-primary-text">
                            {t('loads:multiPublish.totalHoldLabel')}
                          </p>
                          <p dir="ltr" className="mt-0.5 font-mono text-[13px] font-extrabold text-primary-text tabular-nums">
                            {financialPreview.totalRequiredHold === null
                              ? '—'
                              : `${financialPreview.totalRequiredHold.toLocaleString()} ${currencyCode}`}
                          </p>
                        </div>
                      </div>
                      {isNegotiable && ownerCommissionRate !== null && (
                        <p className="text-[12px] leading-relaxed text-info-strong">
                          {t('loads:editor.pricing.commissionOpenBiddingHint', {
                            rate: `${Number((ownerCommissionRate * 100).toFixed(2))}%`,
                          })}
                        </p>
                      )}
                      {ownerCommissionRate === null && (
                        <p role="alert" className="text-[12px] font-semibold text-warning-strong">
                          {t('loads:multiPublish.commissionUnavailable')}
                        </p>
                      )}
                    </section>

                    <div className="max-h-72 overflow-auto rounded-[12px] border border-line-subtle">
                      <table className="w-full min-w-[540px] border-collapse text-start text-[12.5px]">
                        <thead>
                          <tr className="border-b border-line-subtle bg-surface-subtle font-bold text-ink-muted">
                            <th className="px-3.5 py-2 text-start">#</th>
                            <th className="px-3.5 py-2 text-start">{t('loads:bulk.colWeight')}</th>
                            <th className="px-3.5 py-2 text-start">{t('loads:bulk.colPickupDate')}</th>
                            <th className="px-3.5 py-2 text-start">{t('loads:table.pricing')}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-line-subtle">
                          {plannedTrips.map((tr) => (
                            <tr key={tr.seq}>
                              <td dir="ltr" className="px-3.5 py-2 font-mono font-bold text-ink-muted tabular-nums">
                                #{tr.seq}
                              </td>
                              <td dir="ltr" className="px-3.5 py-2 font-bold text-ink tabular-nums">
                                {tr.weightTons} {t('loads:table.tonUnit')}
                              </td>
                              <td dir="ltr" className="px-3.5 py-2 font-mono text-ink-secondary tabular-nums">
                                {tr.pickupDate}
                              </td>
                              <td dir="ltr" className="px-3.5 py-2 font-semibold text-ink tabular-nums">
                                {Number(tr.priceAmount) > 0
                                  ? `${Number(tr.priceAmount).toLocaleString()} ${currencyCode}`
                                  : t('loads:table.negotiable')}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                  );
                })()}

                {/* Navigation Footer */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line-subtle pt-4">
                  <button
                    type="button"
                    disabled={step === 1 || submitting}
                    onClick={() => goToStep((step - 1) as WizardStep)}
                    className="inline-flex min-h-[42px] cursor-pointer items-center gap-1.5 rounded-[10px] border border-line bg-surface px-4 text-[13px] font-bold text-ink hover:bg-surface-subtle disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    <span>{t('common:actions.previous')}</span>
                  </button>

                  {step < 4 ? (
                    <button
                      type="button"
                      onClick={() => goToStep((step + 1) as WizardStep)}
                      className="shipper-btn-press inline-flex min-h-[42px] cursor-pointer items-center gap-1.5 rounded-[10px] bg-primary px-5 text-[13.5px] font-bold text-on-accent hover:bg-primary-hover"
                    >
                      <span>{t('common:actions.next')}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => void handleSubmitBatch()}
                      className="shipper-btn-press inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-[10px] bg-primary px-6 text-[14px] font-bold text-on-accent hover:bg-primary-hover disabled:opacity-60"
                    >
                      <AppIcon name="check" size="sm" />
                      <span>
                        {submitting
                          ? t('loads:bulk.creatingBtn')
                          : t('loads:bulk.submitBtn', { count: plannedTrips.length })}
                      </span>
                    </button>
                  )}
                </div>
              </section>
            )}
          </>
        )}
      </div>

      <ToastBanner
        toasts={toasts}
        dismissAriaLabel={t('common:actions.close')}
        onDismiss={dismissToast}
        onPause={pauseToast}
        onResume={resumeToast}
      />
    </ShipperShell>
  );
}
