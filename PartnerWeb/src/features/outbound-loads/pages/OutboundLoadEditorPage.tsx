import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
  bulkCreateOutboundDrafts,
  createOutboundDraft,
  deleteOutboundAttachment,
  getOutboundLoadById,
  listOutboundAttachments,
  listPartnerSavedLocations,
  publishOutboundLoad,
  recordPartnerSavedLocationUse,
  updateOutboundDraft,
  uploadOutboundAttachment,
} from '../api/outboundLoadsApi.ts';
import { OutboundStepAttachments } from '../components/OutboundStepAttachments.tsx';
import {
  type OutboundCargoItemDraft,
  OutboundStepCargoWeight,
} from '../components/OutboundStepCargoWeight.tsx';
import {
  OutboundStepClientAndLocations,
  type OutboundStopFormState,
} from '../components/OutboundStepClientAndLocations.tsx';
import { OutboundStepSchedulePricing } from '../components/OutboundStepSchedulePricing.tsx';
import { OutboundStepVehicleHandling } from '../components/OutboundStepVehicleHandling.tsx';
import type {
  OutboundAttachmentDto,
  PartnerSavedLocationDto,
  UpsertOutboundDraftRequest,
} from '../types/outboundLoads.types.ts';

type WizardStepKey = 'locations' | 'cargo' | 'vehicle' | 'pricing' | 'attachments';
const STEP_KEYS: readonly WizardStepKey[] = [
  'locations',
  'cargo',
  'vehicle',
  'pricing',
  'attachments',
];

function createEmptyStop(): OutboundStopFormState {
  return {
    regionId: '',
    cityId: '',
    districtId: '',
    logisticsHubId: '',
    latitude: null,
    longitude: null,
    facilityName: '',
    addressLine: '',
    landmarkNotes: '',
    contactName: '',
    contactPhone: '',
  };
}

function toLocalDateTimeInput(iso: string | null | undefined, fallbackOffsetHours: number): string {
  const dt = iso ? new Date(iso) : new Date(Date.now() + fallbackOffsetHours * 3600_000);
  if (Number.isNaN(dt.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}T${pad(dt.getHours())}:${pad(dt.getMinutes())}`;
}

export function OutboundLoadEditorPage() {
  const { loadId } = useParams<{ loadId: string }>();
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

  const [activeStep, setActiveStep] = useState<WizardStepKey>('locations');
  const [catalogs, setCatalogs] = useState<PartnerCatalogBundle | null>(null);
  const [savedLocations, setSavedLocations] = useState<PartnerSavedLocationDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  const [savedLoadId, setSavedLoadId] = useState<string | null>(loadId ?? null);
  const [rowVersion, setRowVersion] = useState<string | null>(null);
  const [attachments, setAttachments] = useState<OutboundAttachmentDto[]>([]);
  const bulkIdemKeyRef = useRef<string>(
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? `out-bulk-${crypto.randomUUID()}`
      : `out-bulk-${Date.now()}`,
  );

  // Step 1: Private Client & Route
  const [clientName, setClientName] = useState('');
  const [clientRef, setClientRef] = useState('');
  const [pickup, setPickup] = useState<OutboundStopFormState>(createEmptyStop);
  const [dropoff, setDropoff] = useState<OutboundStopFormState>(createEmptyStop);

  // Step 2: Cargo & Weight (ZERO pre-filled fake values!)
  const [cargoCategoryId, setCargoCategoryId] = useState('');
  const [weightTons, setWeightTons] = useState('');
  const [cargoItems, setCargoItems] = useState<OutboundCargoItemDraft[]>([]);

  // Step 3: Truck & Handling
  const [selectedPresetId, setSelectedPresetId] = useState('');
  const [truckTypeId, setTruckTypeId] = useState('');
  const [bodyTypeId, setBodyTypeId] = useState('');
  const [trailerTypeId, setTrailerTypeId] = useState('');
  const [truckCount, setTruckCount] = useState(1);
  const [selectedHandlingIds, setSelectedHandlingIds] = useState<string[]>([]);
  const [requiresSpecialPermit, setRequiresSpecialPermit] = useState(false);

  // Step 4: Schedule & Pricing (ZERO pre-filled fake rate!)
  const [isNegotiable, setIsNegotiable] = useState(true);
  const [freightPrice, setFreightPrice] = useState('');
  const [currency, setCurrency] = useState('YER');
  const [pickupStart, setPickupStart] = useState(() => toLocalDateTimeInput(null, 24));
  const [deliveryDeadline, setDeliveryDeadline] = useState(() => toLocalDateTimeInput(null, 72));
  const [biddingDeadline, setBiddingDeadline] = useState(() => toLocalDateTimeInput(null, 48));
  const [handlingNotes, setHandlingNotes] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    setLoading(true);
    void (async () => {
      try {
        const [bundle, savedLocs] = await Promise.all([
          fetchPartnerCatalogBundle(actor, controller.signal),
          listPartnerSavedLocations(actor, controller.signal),
        ]);
        if (!active) return;
        setCatalogs(bundle);
        setSavedLocations(savedLocs);

        if (loadId) {
          const [detail, attList] = await Promise.all([
            getOutboundLoadById(loadId, actor, controller.signal),
            listOutboundAttachments(loadId, actor, controller.signal).catch(() => []),
          ]);
          if (!active) return;
          setSavedLoadId(detail.loadId);
          setRowVersion(detail.rowVersion);
          setAttachments(attList);
          setClientName(detail.externalClientName ?? '');
          setClientRef(detail.externalClientReference ?? '');

          const p = detail.locations.find((l) => l.locationType === 'Pickup');
          const d = detail.locations.find((l) => l.locationType === 'Dropoff');
          if (p) {
            setPickup({
              regionId: p.regionId ?? '',
              cityId: p.cityId ?? '',
              districtId: p.districtId ?? '',
              logisticsHubId: p.logisticsHubId ?? '',
              latitude: p.latitude,
              longitude: p.longitude,
              facilityName: p.facilityName ?? '',
              addressLine: p.addressLine ?? '',
              landmarkNotes: p.locationLandmarkNotes ?? '',
              contactName: p.contactName ?? '',
              contactPhone: p.contactPhone ?? '',
            });
          }
          if (d) {
            setDropoff({
              regionId: d.regionId ?? '',
              cityId: d.cityId ?? '',
              districtId: d.districtId ?? '',
              logisticsHubId: d.logisticsHubId ?? '',
              latitude: d.latitude,
              longitude: d.longitude,
              facilityName: d.facilityName ?? '',
              addressLine: d.addressLine ?? '',
              landmarkNotes: d.locationLandmarkNotes ?? '',
              contactName: d.contactName ?? '',
              contactPhone: d.contactPhone ?? '',
            });
          }

          setCargoCategoryId(detail.primaryCargoCategoryId ?? '');
          setWeightTons(
            detail.estimatedTotalWeightKg ? String(detail.estimatedTotalWeightKg / 1000) : '',
          );
          if (detail.items && detail.items.length > 0) {
            setCargoItems(
              detail.items.map((it) => ({
                itemDescription: it.itemDescription ?? '',
                packagingUnitId: it.packagingUnitId ?? '',
                quantity: it.quantity != null ? String(it.quantity) : '1',
                unitWeightKg: it.unitWeightKg != null ? String(it.unitWeightKg) : '',
                isStackable: it.isStackable,
              })),
            );
          }

          setSelectedPresetId(detail.selectedPresetId ?? '');
          setTruckTypeId(detail.truckTypeId ?? '');
          setBodyTypeId(detail.bodyTypeId ?? '');
          setTrailerTypeId(detail.trailerTypeId ?? '');
          setRequiresSpecialPermit(detail.requiresSpecialPermit);
          setSelectedHandlingIds(
            (detail.handlingRequirements ?? []).map((h) => h.requirementId),
          );

          setIsNegotiable(detail.isNegotiable);
          setFreightPrice(detail.freightPriceAmount != null ? String(detail.freightPriceAmount) : '');
          setCurrency(detail.loadCurrency ?? 'YER');
          setPickupStart(toLocalDateTimeInput(detail.pickupWindowStartUtc, 24));
          setDeliveryDeadline(toLocalDateTimeInput(detail.deliveryDeadlineUtc, 72));
          setHandlingNotes(detail.handlingInstructions ?? '');
        } else if (bundle.currencies[0]?.currencyCode) {
          setCurrency(bundle.currencies[0].currencyCode);
        }
      } catch (err) {
        if (!active || (err as Error)?.name === 'AbortError') return;
        showToast(
          err instanceof PartnerApiError ? err.message : t('common:errors.apiUnavailable'),
          'error',
        );
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
      controller.abort();
    };
  }, [actor, loadId, showToast, t]);

  const handleApplySavedLocation = useCallback(
    (side: 'pickup' | 'dropoff', loc: PartnerSavedLocationDto) => {
      const next: OutboundStopFormState = {
        regionId: loc.regionId ?? '',
        cityId: loc.cityId ?? '',
        districtId: loc.districtId ?? '',
        logisticsHubId: loc.logisticsHubId ?? '',
        latitude: loc.latitude,
        longitude: loc.longitude,
        facilityName: loc.facilityName ?? loc.label,
        addressLine: loc.addressLine ?? '',
        landmarkNotes: [loc.locationLandmarkNotes, loc.gateInstructions].filter(Boolean).join(' • '),
        contactName: loc.contactName ?? '',
        contactPhone: loc.contactPhone ?? '',
      };
      if (side === 'pickup') setPickup(next);
      else setDropoff(next);
      void recordPartnerSavedLocationUse(loc.savedLocationId, actor);
    },
    [actor],
  );

  const handleSelectPreset = (presetId: string) => {
    setSelectedPresetId(presetId);
    const preset = catalogs?.presets?.find((p) => p.presetId === presetId);
    if (!preset) return;
    setTruckTypeId(preset.truckTypeId);
    setBodyTypeId(preset.bodyTypeId ?? '');
    setTrailerTypeId(preset.trailerTypeId ?? '');
  };

  const handleToggleHandling = (reqId: string) => {
    setSelectedHandlingIds((prev) =>
      prev.includes(reqId) ? prev.filter((id) => id !== reqId) : [...prev, reqId],
    );
  };

  const validateForSave = (requirePriceIfFixed: boolean): string | null => {
    if (!clientName.trim()) {
      setActiveStep('locations');
      return t('outboundLoads:editor.validationClient');
    }
    if (!pickup.cityId || !dropoff.cityId) {
      setActiveStep('locations');
      return t('outboundLoads:editor.validationCities');
    }
    const tons = Number(weightTons);
    if (!cargoCategoryId || !Number.isFinite(tons) || tons <= 0) {
      setActiveStep('cargo');
      return t('outboundLoads:editor.validationCargo');
    }
    if (!truckTypeId) {
      setActiveStep('vehicle');
      return t('outboundLoads:editor.validationTruck');
    }
    if (
      requirePriceIfFixed &&
      !catalogs?.audiencePolicies?.some(
        (policy) =>
          policy.code === 'IndependentDriversOnly' &&
          policy.isActive &&
          policy.allowedForOutboundPartner,
      )
    ) {
      setActiveStep('pricing');
      return t('outboundLoads:editor.publishAudienceUnavailable');
    }
    const priceNum = Number(freightPrice);
    if (requirePriceIfFixed && !isNegotiable && (!Number.isFinite(priceNum) || priceNum <= 0)) {
      setActiveStep('pricing');
      return t('outboundLoads:editor.validationPrice');
    }
    return null;
  };

  const buildPayload = (): UpsertOutboundDraftRequest => {
    const originCityObj = catalogs?.cities.find((c) => c.cityId === pickup.cityId);
    const destCityObj = catalogs?.cities.find((c) => c.cityId === dropoff.cityId);
    const startIso = pickupStart ? new Date(pickupStart).toISOString() : null;
    const endIso = pickupStart
      ? new Date(new Date(pickupStart).getTime() + 4 * 3600_000).toISOString()
      : null;
    const deadlineIso = deliveryDeadline ? new Date(deliveryDeadline).toISOString() : null;
    const weightKg = Number(weightTons) > 0 ? Math.round(Number(weightTons) * 1000) : null;
    const priceAmount = Number(freightPrice) > 0 ? Number(freightPrice) : null;

    return {
      loadSource: 'Outbound',
      bookingModel: 'Spot',
      externalClientName: clientName.trim(),
      externalClientReference: clientRef.trim() || null,
      primaryCargoCategoryId: cargoCategoryId || null,
      weightInputMode: 'EstimatedTotalWeightAllowed',
      estimatedTotalWeightKg: weightKg,
      pickupWindowStartUtc: startIso,
      pickupWindowEndUtc: endIso,
      deliveryDeadlineUtc: deadlineIso,
      truckTypeSelectionMode: 'Standard',
      selectedPresetId: selectedPresetId || null,
      truckTypeId: truckTypeId || null,
      bodyTypeId: bodyTypeId || null,
      trailerTypeId: trailerTypeId || null,
      requiresSpecialPermit,
      handlingInstructions: handlingNotes.trim() || null,
      isNegotiable,
      freightPriceAmount: priceAmount,
      loadCurrency: currency,
      draftAudience: 'IndependentDriversOnly',
      locations: [
        {
          locationType: 'Pickup',
          sequenceOrder: 1,
          regionId: pickup.regionId || originCityObj?.regionId || null,
          cityId: pickup.cityId || null,
          districtId: pickup.districtId || null,
          logisticsHubId: pickup.logisticsHubId || null,
          latitude: pickup.latitude,
          longitude: pickup.longitude,
          coordinatePrecision: pickup.latitude != null ? 'ExactPin' : null,
          facilityName: pickup.facilityName.trim() || null,
          addressLine: pickup.addressLine.trim() || null,
          locationLandmarkNotes: pickup.landmarkNotes.trim() || null,
          contactName: pickup.contactName.trim() || null,
          contactPhone: pickup.contactPhone.trim() || null,
        },
        {
          locationType: 'Dropoff',
          sequenceOrder: 2,
          regionId: dropoff.regionId || destCityObj?.regionId || null,
          cityId: dropoff.cityId || null,
          districtId: dropoff.districtId || null,
          logisticsHubId: dropoff.logisticsHubId || null,
          latitude: dropoff.latitude,
          longitude: dropoff.longitude,
          coordinatePrecision: dropoff.latitude != null ? 'ExactPin' : null,
          facilityName: dropoff.facilityName.trim() || null,
          addressLine: dropoff.addressLine.trim() || null,
          locationLandmarkNotes: dropoff.landmarkNotes.trim() || null,
          contactName: dropoff.contactName.trim() || null,
          contactPhone: dropoff.contactPhone.trim() || null,
        },
      ],
      items:
        cargoItems.length > 0
          ? cargoItems
              .filter((it) => it.itemDescription.trim())
              .map((it, idx) => ({
                itemOrder: idx + 1,
                itemDescription: it.itemDescription.trim(),
                packagingUnitId: it.packagingUnitId || null,
                quantity: Number(it.quantity) > 0 ? Number(it.quantity) : 1,
                unitWeightKg: Number(it.unitWeightKg) > 0 ? Number(it.unitWeightKg) : null,
                isStackable: it.isStackable,
              }))
          : null,
      handlingRequirements:
        selectedHandlingIds.length > 0
          ? selectedHandlingIds.map((requirementId) => ({ requirementId, isMandatory: true }))
          : null,
      rowVersion,
    };
  };

  const handleSave = async (andPublish: boolean) => {
    const errText = validateForSave(andPublish);
    if (errText) {
      setValidationError(errText);
      return;
    }
    setValidationError(null);
    setSubmitting(true);
    try {
      const payload = buildPayload();

      // Multi-truck atomic creation (never silently ignores truckCount > 1 on Save & Publish)
      if (!isEdit && !savedLoadId && truckCount > 1) {
        const perTruckWeightKg = payload.estimatedTotalWeightKg ?? 0;
        const perTruckItems = payload.items ?? null;
        const batchResult = await bulkCreateOutboundDrafts(
          {
            trips: Array.from({ length: truckCount }, () => ({
              estimatedTotalWeightKg: perTruckWeightKg,
              enteredWeightValue: perTruckWeightKg,
              pickupWindowStartUtc: payload.pickupWindowStartUtc,
              pickupWindowEndUtc: payload.pickupWindowEndUtc,
              deliveryDeadlineUtc: payload.deliveryDeadlineUtc,
              freightPriceAmount: payload.freightPriceAmount,
              handlingInstructions: payload.handlingInstructions,
              items: perTruckItems,
            })),
            idempotencyKey: bulkIdemKeyRef.current,
            batchLabel: payload.externalClientName
              ? `${payload.externalClientName} (${truckCount})`
              : null,
            loadSource: 'Outbound',
            bookingModel: 'Spot',
            externalClientName: payload.externalClientName,
            externalClientReference: payload.externalClientReference,
            primaryCargoCategoryId: payload.primaryCargoCategoryId,
            weightInputMode: 'EstimatedTotalWeightAllowed',
            pickupWindowStartUtc: payload.pickupWindowStartUtc,
            pickupWindowEndUtc: payload.pickupWindowEndUtc,
            deliveryDeadlineUtc: payload.deliveryDeadlineUtc,
            truckTypeSelectionMode: 'Standard',
            selectedPresetId: payload.selectedPresetId,
            truckTypeId: payload.truckTypeId,
            bodyTypeId: payload.bodyTypeId,
            trailerTypeId: payload.trailerTypeId,
            requiresSpecialPermit: payload.requiresSpecialPermit,
            handlingInstructions: payload.handlingInstructions,
            isNegotiable: payload.isNegotiable,
            freightPriceAmount: payload.freightPriceAmount,
            loadCurrency: payload.loadCurrency,
            draftAudience: 'IndependentDriversOnly',
            locations: payload.locations,
            handlingRequirements: payload.handlingRequirements,
          },
          bulkIdemKeyRef.current,
          actor,
        );
        bulkIdemKeyRef.current =
          typeof crypto !== 'undefined' && 'randomUUID' in crypto
            ? `out-bulk-${crypto.randomUUID()}`
            : `out-bulk-${Date.now()}`;
        showToast(
          t(
            andPublish
              ? 'outboundLoads:editor.savedMultiPublishToast'
              : 'outboundLoads:editor.savedMultiToast',
            { count: batchResult.createdCount },
          ),
          'success',
        );
        navigate('/outbound-loads?tab=drafts');
        return;
      }

      const saved = savedLoadId
        ? await updateOutboundDraft(savedLoadId, payload, actor)
        : await createOutboundDraft(payload, actor);

      setSavedLoadId(saved.loadId);
      setRowVersion(saved.rowVersion);

      if (andPublish) {
        const deadlineIso = isNegotiable && biddingDeadline
          ? new Date(biddingDeadline).toISOString()
          : isNegotiable
            ? new Date(Date.now() + 48 * 3600_000).toISOString()
            : null;
        await publishOutboundLoad(
          saved.loadId,
          {
            pricingMode: isNegotiable ? 'OpenBidding' : 'FixedPriceInstantBook',
            audience: 'IndependentDriversOnly',
            distributionScope: 'OpenMarketplaceOnly',
            biddingDeadlineUtc: deadlineIso,
            idempotencyKey: `out-pub-${saved.loadId}-${Date.now()}`,
            rowVersion: saved.rowVersion,
          },
          actor,
        );
        showToast(t('outboundLoads:editor.publishedToast'), 'success');
        navigate(`/outbound-loads/${saved.loadId}`);
      } else {
        showToast(t('outboundLoads:editor.savedToast'), 'success');
        if (!isEdit) {
          navigate(`/outbound-loads/${saved.loadId}/edit`, { replace: true });
        }
      }
    } catch (err) {
      showToast(
        err instanceof PartnerApiError ? err.message : t('common:errors.apiUnavailable'),
        'error',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleUploadAttachment = async (
    file: File,
    category: 'CargoPhoto' | 'SupportingDocument',
    documentTypeId: string | null,
    customDocumentTypeName?: string | null,
  ): Promise<boolean> => {
    if (!savedLoadId) return false;
    setUploading(true);
    try {
      const created = await uploadOutboundAttachment(
        savedLoadId,
        file,
        category,
        documentTypeId,
        actor,
        customDocumentTypeName,
      );
      setAttachments((prev) => [...prev, created]);
      if (created.loadRowVersion) setRowVersion(created.loadRowVersion);
      showToast(t('outboundLoads:editor.uploadedToast'), 'success');
      return true;
    } catch (err) {
      showToast(
        err instanceof PartnerApiError ? err.message : t('common:errors.apiUnavailable'),
        'error',
      );
      return false;
    } finally {
      setUploading(false);
    }
  };

  const handleDeleteAttachment = async (attachmentId: string) => {
    if (!savedLoadId) return;
    try {
      const res = await deleteOutboundAttachment(savedLoadId, attachmentId, actor);
      setAttachments((prev) => prev.filter((a) => a.attachmentId !== attachmentId));
      if (res.loadRowVersion) setRowVersion(res.loadRowVersion);
      showToast(t('outboundLoads:editor.deletedAttachmentToast'), 'success');
    } catch (err) {
      showToast(
        err instanceof PartnerApiError ? err.message : t('common:errors.apiUnavailable'),
        'error',
      );
    }
  };

  const stepIndex = STEP_KEYS.indexOf(activeStep);
  const breadcrumb = t(
    isEdit ? 'outboundLoads:breadcrumbEdit' : 'outboundLoads:breadcrumbNew',
    { returnObjects: true },
  ) as string[];

  return (
    <PartnerShell breadcrumb={breadcrumb}>
      <div className="mx-auto max-w-6xl space-y-5 pb-20">
        {/* Header */}
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <Link
              to="/outbound-loads?tab=drafts"
              className="inline-flex items-center gap-1 text-[12.5px] font-bold text-primary-text hover:underline"
            >
              <AppIcon name="arrow-back" size="xs" />
              <span>{t('outboundLoads:actions.backToList')}</span>
            </Link>
            <h1 className="mt-1 text-[21px] font-extrabold text-ink">
              {isEdit ? t('outboundLoads:editor.titleEdit') : t('outboundLoads:editor.titleNew')}
            </h1>
          </div>
        </header>

        {/* 5-Step Progress Navigation */}
        <nav aria-label={t('outboundLoads:pageTitle')} className="partner-surface-card rounded-[14px] p-2">
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-5">
            {STEP_KEYS.map((key) => {
              const active = activeStep === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    setValidationError(null);
                    setActiveStep(key);
                  }}
                  className={`min-h-[40px] cursor-pointer rounded-[10px] px-3 text-[12.5px] font-bold transition-colors ${
                    active
                      ? 'bg-primary text-on-accent shadow-xs'
                      : 'text-ink-secondary hover:bg-surface-subtle hover:text-ink'
                  }`}
                >
                  {t(`outboundLoads:steps.${key}`)}
                </button>
              );
            })}
          </div>
        </nav>

        {/* Sequential Inline Error (Rule 09) */}
        {validationError && (
          <div
            role="alert"
            className="rounded-[12px] border border-danger-border bg-danger-bg px-4 py-3 text-[13px] font-bold text-danger-strong"
          >
            {validationError}
          </div>
        )}

        {/* Active Step Content */}
        {loading || !catalogs ? (
          <div className="partner-surface-card h-80 animate-pulse rounded-[16px]" />
        ) : (
          <div>
            {activeStep === 'locations' && (
              <OutboundStepClientAndLocations
                lang={lang}
                catalogs={catalogs}
                savedLocations={savedLocations}
                clientName={clientName}
                clientRef={clientRef}
                pickup={pickup}
                dropoff={dropoff}
                onChangeClientName={(v) => {
                  setValidationError(null);
                  setClientName(v);
                }}
                onChangeClientRef={setClientRef}
                onChangePickup={(fn) => {
                  setValidationError(null);
                  setPickup(fn);
                }}
                onChangeDropoff={(fn) => {
                  setValidationError(null);
                  setDropoff(fn);
                }}
                onApplySavedLocation={handleApplySavedLocation}
              />
            )}

            {activeStep === 'cargo' && (
              <OutboundStepCargoWeight
                lang={lang}
                catalogs={catalogs}
                cargoCategoryId={cargoCategoryId}
                weightTons={weightTons}
                items={cargoItems}
                onChangeCargoCategory={(v) => {
                  setValidationError(null);
                  setCargoCategoryId(v);
                }}
                onChangeWeightTons={(v) => {
                  setValidationError(null);
                  setWeightTons(v);
                }}
                onChangeItems={setCargoItems}
              />
            )}

            {activeStep === 'vehicle' && (
              <OutboundStepVehicleHandling
                lang={lang}
                isEditMode={isEdit}
                catalogs={catalogs}
                selectedPresetId={selectedPresetId}
                truckTypeId={truckTypeId}
                bodyTypeId={bodyTypeId}
                trailerTypeId={trailerTypeId}
                truckCount={truckCount}
                selectedHandlingIds={selectedHandlingIds}
                requiresSpecialPermit={requiresSpecialPermit}
                onSelectPreset={handleSelectPreset}
                onChangeTruckType={(v) => {
                  setValidationError(null);
                  setSelectedPresetId('');
                  setTruckTypeId(v);
                }}
                onChangeBodyType={(v) => {
                  setSelectedPresetId('');
                  setBodyTypeId(v);
                }}
                onChangeTrailerType={(v) => {
                  setSelectedPresetId('');
                  setTrailerTypeId(v);
                }}
                onChangeTruckCount={setTruckCount}
                onToggleHandling={handleToggleHandling}
                onChangeSpecialPermit={setRequiresSpecialPermit}
              />
            )}

            {activeStep === 'pricing' && (
              <OutboundStepSchedulePricing
                lang={lang}
                catalogs={catalogs}
                isNegotiable={isNegotiable}
                freightPrice={freightPrice}
                currency={currency}
                pickupStart={pickupStart}
                deliveryDeadline={deliveryDeadline}
                biddingDeadline={biddingDeadline}
                handlingNotes={handlingNotes}
                onChangeNegotiable={setIsNegotiable}
                onChangeFreightPrice={(v) => {
                  setValidationError(null);
                  setFreightPrice(v);
                }}
                onChangeCurrency={setCurrency}
                onChangePickupStart={setPickupStart}
                onChangeDeliveryDeadline={setDeliveryDeadline}
                onChangeBiddingDeadline={setBiddingDeadline}
                onChangeHandlingNotes={setHandlingNotes}
              />
            )}

            {activeStep === 'attachments' && (
              <OutboundStepAttachments
                lang={lang}
                loadId={savedLoadId}
                actor={actor}
                documentTypes={catalogs.documentTypes ?? []}
                attachments={attachments}
                uploading={uploading}
                limits={catalogs.attachmentLimits}
                onUpload={handleUploadAttachment}
                onDelete={handleDeleteAttachment}
              />
            )}
          </div>
        )}

        {/* Sticky Footer Action Bar */}
        <footer className="static flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-line bg-surface/95 px-4 py-3 shadow-md backdrop-blur-sm sm:sticky sm:bottom-3 sm:z-20">
          <div className="flex items-center gap-2">
            {stepIndex > 0 && (
              <button
                type="button"
                onClick={() => setActiveStep(STEP_KEYS[stepIndex - 1])}
                className="min-h-[40px] cursor-pointer rounded-[10px] border border-line bg-surface px-4 text-[13px] font-bold text-ink hover:border-primary"
              >
                {t('outboundLoads:steps.prev')}
              </button>
            )}
            {stepIndex < STEP_KEYS.length - 1 && (
              <button
                type="button"
                onClick={() => setActiveStep(STEP_KEYS[stepIndex + 1])}
                className="min-h-[40px] cursor-pointer rounded-[10px] border border-primary-border bg-primary-soft px-4 text-[13px] font-bold text-primary-text hover:bg-primary hover:text-on-accent"
              >
                {t('outboundLoads:steps.next')}
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={submitting || loading}
              onClick={() => void handleSave(false)}
              className="min-h-[40px] cursor-pointer rounded-[10px] border border-line bg-surface px-4 text-[13px] font-bold text-ink hover:border-primary disabled:opacity-50"
            >
              {t('outboundLoads:editor.saveDraft')}
            </button>
            <button
              type="button"
              disabled={submitting || loading}
              onClick={() => void handleSave(true)}
              className="min-h-[40px] cursor-pointer rounded-[10px] bg-primary px-5 text-[13px] font-bold text-on-accent hover:bg-primary-hover disabled:opacity-50"
            >
              {t('outboundLoads:editor.saveAndPublish')}
            </button>
          </div>
        </footer>
      </div>
    </PartnerShell>
  );
}
