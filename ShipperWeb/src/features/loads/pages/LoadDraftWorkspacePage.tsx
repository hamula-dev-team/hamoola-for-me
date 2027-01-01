import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  isOutsideOperatingHours,
  savedLocationsApi,
  type SavedLocationDto,
  useSavedLocations,
} from '../../saved-locations/index.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { ShipperShell } from '../../../shared/components/layout/ShipperShell.tsx';
import { ConfirmDialog } from '../../../shared/components/ui/ConfirmDialog.tsx';
import { EmptyState } from '../../../shared/components/ui/EmptyState.tsx';
import { StatusBadge } from '../../../shared/components/ui/StatusBadge.tsx';
import { ToastBanner } from '../../../shared/components/ui/ToastBanner.tsx';
import { useSaveShortcut } from '../../../shared/keyboard/usePortalShortcuts.ts';
import { useActiveWorkScope } from '../../../shared/session/sessionManager.ts';
import { CargoWeightStep } from '../components/CargoWeightStep.tsx';
import { LoadAttachmentsSection } from '../components/LoadAttachmentsSection.tsx';
import { DraftStopEditorCard } from '../components/DraftStopEditorCard.tsx';
import { SchedulePricingStep } from '../components/SchedulePricingStep.tsx';
import { VehicleHandlingStep } from '../components/VehicleHandlingStep.tsx';
import { useLoadDraftWorkspace } from '../hooks/useLoadDraftWorkspace.ts';
import { formatCompactDateTime } from '../utils/draftFormatting.ts';
import { createDefaultStop } from '../utils/draftMappers.ts';
import { evaluateDocumentSuggestions } from '../utils/documentRulesEvaluator.ts';
import { hasDuplicatePickupDropoff } from '../utils/savedLocationMatching.ts';

type EditorStepKey = 'locations' | 'cargo' | 'vehicle' | 'pricing' | 'attachments';
const STEP_KEYS: readonly EditorStepKey[] = [
  'locations',
  'cargo',
  'vehicle',
  'pricing',
  'attachments',
];

export function LoadDraftWorkspacePage() {
  const { loadId } = useParams<{ loadId: string }>();
  const [searchParams] = useSearchParams();
  const initialLocalId = searchParams.get('localId');

  const { i18n, t } = useTranslation(['loads', 'savedLocations', 'common']);
  const lang = i18n.language === 'en' ? 'en' : 'ar';
  const navigate = useNavigate();

  const ws = useLoadDraftWorkspace(loadId, initialLocalId);
  const { actor: savedActor, items: savedLocations, reload: reloadSaved } = useSavedLocations();
  const [selectedPickupFacility, setSelectedPickupFacility] = useState<SavedLocationDto | null>(null);
  const [savedQuickNotice, setSavedQuickNotice] = useState<string | null>(null);
  useActiveWorkScope(ws.isEditing && ws.hasUnsentLocal, 'shipper-load-draft', {
    warnOnUnload: true,
  });
  const programmaticFocusRef = useRef(false);

  const defaultPair = useMemo(() => {
    const pickup = savedLocations.find((l) => l.isDefaultPickup) ?? null;
    const dropoff =
      savedLocations.find(
        (l) => l.isDefaultDropoff && l.savedLocationId !== pickup?.savedLocationId,
      ) ?? null;
    return pickup && dropoff ? { pickup, dropoff } : null;
  }, [savedLocations]);

  const applySavedPair = () => {
    if (!defaultPair) return;
    const mapToStop = (
      saved: SavedLocationDto,
      locationType: 'Pickup' | 'Dropoff',
      sequenceOrder: number,
    ) => ({
      ...createDefaultStop(locationType, sequenceOrder),
      regionId: saved.regionId ?? '',
      cityId: saved.cityId,
      logisticsHubId: saved.logisticsHubId,
      logisticsHubAccessPointId: saved.logisticsHubAccessPointId,
      districtId: saved.districtId,
      customCityName: saved.customCityName,
      customDistrictName: saved.customDistrictName,
      latitude: saved.latitude,
      longitude: saved.longitude,
      coordinatePrecision: (saved.coordinatePrecision === 'CityCenterApprox' ||
      saved.coordinatePrecision === 'HubCenter'
        ? saved.coordinatePrecision
        : saved.latitude !== null
          ? 'ExactPin'
          : null) as 'CityCenterApprox' | 'HubCenter' | 'ExactPin' | null,
      facilityName: saved.facilityName ?? saved.label,
      addressLine: saved.addressLine,
      locationLandmarkNotes:
        [saved.locationLandmarkNotes, saved.gateInstructions].filter(Boolean).join(' • ') || null,
      contactName: saved.contactName,
      contactPhone: saved.contactPhone,
    });
    setSelectedPickupFacility(defaultPair.pickup);
    ws.handlePersistPickupFacility({
      savedLocationId: defaultPair.pickup.savedLocationId,
      label: defaultPair.pickup.label,
      operatingHoursSummary: defaultPair.pickup.operatingHoursSummary ?? null,
      is24Hours: defaultPair.pickup.is24Hours,
    });
    ws.updatePayload((prev) => {
      const nextPickup = mapToStop(defaultPair.pickup, 'Pickup', 1);
      if (prev.locations.length <= 2) {
        return {
          ...prev,
          locations: [
            nextPickup,
            mapToStop(defaultPair.dropoff, 'Dropoff', 2),
          ],
        };
      }
      const lastIdx = prev.locations.length - 1;
      return {
        ...prev,
        locations: prev.locations.map((existing, idx) => {
          if (idx === 0) return nextPickup;
          if (idx === lastIdx) return mapToStop(defaultPair.dropoff, 'Dropoff', idx + 1);
          return existing;
        }),
      };
    });
    void savedLocationsApi.recordUse(defaultPair.pickup.savedLocationId, savedActor).catch(() => undefined);
    void savedLocationsApi.recordUse(defaultPair.dropoff.savedLocationId, savedActor).catch(() => undefined);
  };

  const duplicatePickupDropoff = useMemo(
    () => hasDuplicatePickupDropoff(ws.payload.locations, savedLocations),
    [savedLocations, ws.payload.locations],
  );

  const activePickupFacilitySummary =
    selectedPickupFacility ?? ws.payload.selectedPickupFacilitySummary ?? null;

  const pickupOffHours = useMemo(
    () =>
      activePickupFacilitySummary
        ? isOutsideOperatingHours(
            ws.payload.pickupWindowStartUtc,
            activePickupFacilitySummary.operatingHoursSummary,
            activePickupFacilitySummary.is24Hours,
          )
        : false,
    [activePickupFacilitySummary, ws.payload.pickupWindowStartUtc],
  );

  const suggestedDocs = useMemo(() => {
    const attachedIds = new Set(
      ws.attachments
        .filter(
          (a) =>
            a.attachmentCategory === 'SupportingDocument' &&
            a.uploadStatus === 'Uploaded' &&
            a.scanStatus === 'Clean' &&
            Boolean(a.documentTypeId),
        )
        .map((a) => a.documentTypeId!),
    );
    return evaluateDocumentSuggestions({
      rules: ws.catalogs?.cargo.documentRequirementRules ?? [],
      documentTypes: ws.documentTypes,
      payload: ws.payload,
      cargoCategories: ws.cargoCategories,
      cargoItemTypes: ws.catalogs?.cargo.itemTypes ?? [],
      logisticsHubs: ws.catalogs?.geography.logisticsHubs ?? [],
      selectedBody: ws.selectedBody,
      selectedTrailer: ws.selectedTrailer,
      attachedDocumentTypeIds: attachedIds,
      isCommercial: ws.isCommercial,
    });
  }, [
    ws.attachments,
    ws.cargoCategories,
    ws.catalogs,
    ws.documentTypes,
    ws.isCommercial,
    ws.payload,
    ws.selectedBody,
    ws.selectedTrailer,
  ]);

  const missingDispatchDocNames = useMemo(
    () =>
      suggestedDocs
        .filter((d) => d.requirementStage === 'RequiredBeforeDispatch' && !d.isAttached)
        .map((d) => (lang === 'en' ? d.nameEn : d.nameAr)),
    [suggestedDocs, lang],
  );

  const missingPublishDocsCount = useMemo(
    () =>
      suggestedDocs.filter(
        (d) => d.requirementStage === 'RequiredBeforePublish' && !d.isAttached,
      ).length,
    [suggestedDocs],
  );

  const itemAdvisoryNotes = useMemo(() => {
    const selectedIds = new Set(
      (ws.payload.items ?? [])
        .map((i) => i.cargoItemTypeId)
        .filter((id): id is string => Boolean(id)),
    );
    const notes = new Set<string>();
    for (const it of ws.catalogs?.cargo.itemTypes ?? []) {
      if (!selectedIds.has(it.cargoItemTypeId)) continue;
      const n = lang === 'en' ? it.advisoryNotesEn : it.advisoryNotesAr;
      if (n && n.trim()) notes.add(n.trim());
    }
    return Array.from(notes);
  }, [ws.catalogs?.cargo.itemTypes, ws.payload.items, lang]);

  const stepStatus = (idx: number): 'ok' | 'warn' | 'idle' => {
    if (idx === 0) return ws.readiness.stopsOk ? 'ok' : 'idle';
    if (idx === 1) return ws.readiness.cargoOk ? 'ok' : 'idle';
    if (idx === 2) {
      if (ws.pricingMode === 'FixedPriceInstantBook' && !ws.readiness.fixedPricingOk) {
        return ws.payload.truckTypeId ? 'idle' : 'warn';
      }
      return ws.payload.truckTypeId ? 'ok' : 'idle';
    }
    if (idx === 3) {
      return ws.readiness.windowsOk && ws.readiness.fixedPricingOk ? 'ok' : 'idle';
    }
    if (idx === 4) {
      if (!ws.readiness.photosOk || missingPublishDocsCount > 0) return 'warn';
      if (ws.attachments.length > 0) return 'ok';
      return 'idle';
    }
    return 'idle';
  };

  // Rule 09: Scroll & focus first offending control whenever sequential validation fires.
  useEffect(() => {
    if (!ws.validationError) return;
    const raf = window.requestAnimationFrame(() => {
      const fieldTarget = ws.validationField
        ? document.querySelector<HTMLElement>(
            `[data-validation-field="${ws.validationField}"]`,
          )
        : null;
      const scrollTarget =
        fieldTarget ?? document.querySelector<HTMLElement>('[role="alert"]');
      if (scrollTarget) {
        scrollTarget.scrollIntoView({ behavior: 'smooth', block: 'center' });
        if (fieldTarget && typeof fieldTarget.focus === 'function') {
          programmaticFocusRef.current = true;
          fieldTarget.focus({ preventScroll: true });
          window.setTimeout(() => {
            programmaticFocusRef.current = false;
          }, 0);
        }
      }
    });
    return () => window.cancelAnimationFrame(raf);
  }, [ws.validationError, ws.validationField, ws.activeStep]);

  // Rule 13 Safety Boundary: Ctrl/Cmd+S strictly saves Draft in Edit Mode (NEVER publishes load!).
  useSaveShortcut(ws.isEditing && !ws.saving && !ws.loading, () => {
    void ws.handleSaveOfficial();
  });

  if (ws.unavailableError) {
    return (
      <ShipperShell
        breadcrumb={[t('common:nav.items.drafts'), t('loads:page.viewLoadTitle')]}
      >
        <EmptyState
          icon="alertTriangle"
          title={t('common:errors.draftUnavailable')}
          description={ws.unavailableError}
          actionLabel={t('common:shell.backToDrafts')}
          onAction={() => navigate('/loads/drafts')}
        />
      </ShipperShell>
    );
  }

  const pageTitle = `${
    ws.officialDetail?.publicLoadNumber ? `${ws.officialDetail.publicLoadNumber} — ` : ''
  }${
    ws.isNewMode
      ? t('loads:page.newLoadTitle')
      : ws.isEditing
        ? t('loads:page.editLoadTitle')
        : t('loads:page.viewLoadTitle')
  }`;

  const singleSyncLabel = ws.hasUnsentLocal
    ? t('loads:editor.localSavedTag')
    : ws.officialDetail
      ? t('loads:editor.officialSyncedTag', {
          version: ws.officialDetail.draftVersion,
        })
      : null;

  return (
    <ShipperShell
      breadcrumb={[
        t('common:nav.items.drafts'),
        ws.officialDetail?.publicLoadNumber ||
          (ws.isNewMode ? t('loads:page.newLoadTitle') : t('loads:page.editLoadTitle')),
      ]}
    >
      <div
        data-shortcut-save={ws.isEditing ? 'true' : undefined}
        className="mx-auto max-w-6xl space-y-5 pb-20"
      >
        {/* Clean Light Workspace Header (matching PartnerWeb calm rhythm) */}
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <button
              type="button"
              onClick={() => navigate('/loads/drafts')}
              className="inline-flex cursor-pointer items-center gap-1 text-[12.5px] font-bold text-primary-text hover:underline"
            >
              <AppIcon name="chevronRight" size="xs" className="ltr:rotate-180" />
              <span>{t('common:shell.backToDrafts')}</span>
            </button>
            <div className="mt-1 flex flex-wrap items-center gap-2.5">
              <h1 className="text-[21px] font-extrabold text-ink">{pageTitle}</h1>
              <StatusBadge
                label={
                  ws.isEditing
                    ? t('loads:editor.modeEdit')
                    : t('loads:editor.modeReadOnly')
                }
                tone={ws.isEditing ? 'warning' : 'info'}
                showDot
              />
              {singleSyncLabel && (
                <StatusBadge
                  label={singleSyncLabel}
                  tone={ws.hasUnsentLocal ? 'warning' : 'success'}
                />
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!ws.isEditing && ws.officialDetail && (
              <button
                type="button"
                onClick={() => ws.setIsEditing(true)}
                className="shipper-btn-press inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-[10px] bg-primary px-4 text-[13px] font-bold text-on-accent hover:bg-primary-hover"
              >
                <AppIcon name="edit" size="xs" />
                <span>{t('loads:editor.enterEditBtn')}</span>
              </button>
            )}
            {ws.officialDetail && (
              <button
                type="button"
                disabled={ws.saving}
                onClick={() => ws.setConfirmDeleteOpen(true)}
                className="shipper-btn-press inline-flex min-h-[40px] cursor-pointer items-center rounded-[10px] border border-danger-border bg-surface px-3.5 text-[12.5px] font-bold text-danger-strong hover:bg-danger-subtle"
              >
                {t('common:actions.delete')}
              </button>
            )}
          </div>
        </header>

        {/* Sequential Validation Alert */}
        {ws.validationError && (
          <div
            role="alert"
            className="flex items-center justify-between gap-3 rounded-[12px] border border-danger-border bg-danger-subtle px-4 py-3 text-[13px] font-bold text-danger-strong"
          >
            <div className="flex items-center gap-2.5">
              <AppIcon name="alertTriangle" size="sm" />
              <span>{ws.validationError}</span>
            </div>
            <button
              type="button"
              onClick={() => ws.setValidationError(null)}
              aria-label={t('common:actions.close')}
              className="cursor-pointer rounded-[8px] p-1 hover:bg-danger-soft"
            >
              <AppIcon name="close" size="xs" />
            </button>
          </div>
        )}

        {/* Full-Width Equal 5-Step Progress Bar (matching PartnerWeb) */}
        <nav
          role="tablist"
          aria-label={pageTitle}
          className="shipper-surface-card rounded-[14px] p-2"
        >
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-5">
            {STEP_KEYS.map((key, idx) => {
              const status = stepStatus(idx);
              const isActive = ws.activeStep === idx;
              return (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => ws.setActiveStep(idx)}
                  className={`inline-flex min-h-[40px] cursor-pointer items-center justify-center gap-1.5 rounded-[10px] px-3 text-[12.5px] font-bold transition-colors ${
                    isActive
                      ? 'bg-primary text-on-accent shadow-xs'
                      : 'text-ink-secondary hover:bg-surface-subtle hover:text-ink'
                  }`}
                >
                  <span>{idx + 1}. {t(`loads:editor.steps.${key}`)}</span>
                  {status === 'ok' && (
                    <span
                      aria-hidden="true"
                      className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full ${
                        isActive ? 'bg-white/25 text-on-accent' : 'bg-success-soft text-success-strong'
                      }`}
                    >
                      <AppIcon name="check" size="xs" />
                    </span>
                  )}
                  {status === 'warn' && (
                    <span
                      aria-hidden="true"
                      className={`inline-block h-2 w-2 shrink-0 rounded-full ${
                        isActive ? 'bg-warning-soft' : 'bg-warning'
                      }`}
                    />
                  )}
                </button>
              );
            })}
          </div>
        </nav>

        {/* STEP 1: Route & Map */}
        <div
          onFocusCapture={() => {
            if (programmaticFocusRef.current) {
              programmaticFocusRef.current = false;
              return;
            }
            if (ws.validationError) ws.setValidationError(null);
          }}
        >
        {ws.activeStep === 0 && (
          <div className="space-y-4 pb-24">
            {savedQuickNotice && (
              <div
                role="status"
                className="flex items-center justify-between gap-2 rounded-[12px] border border-success-border bg-success-soft px-4 py-2.5 text-[12.5px] font-bold text-success-strong"
              >
                <span>{savedQuickNotice}</span>
                <button
                  type="button"
                  onClick={() => setSavedQuickNotice(null)}
                  className="cursor-pointer text-[12px] underline"
                >
                  {t('common:actions.close')}
                </button>
              </div>
            )}
            {ws.isEditing && defaultPair && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-primary-border bg-primary-soft px-4 py-3">
                <div className="min-w-0 space-y-1">
                  <p className="text-[12.5px] font-extrabold text-primary-text">
                    {t('savedLocations:picker.defaultRouteTitle')}
                  </p>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px]">
                    <span className="inline-flex min-w-0 items-center gap-1.5">
                      <span className="shrink-0 font-bold text-ink">
                        {t('savedLocations:picker.defaultRoutePickupLabel')}
                      </span>
                      <span className="truncate font-medium text-ink-secondary">
                        {defaultPair.pickup.label}
                      </span>
                    </span>
                    <span className="inline-flex min-w-0 items-center gap-1.5">
                      <span className="shrink-0 font-bold text-ink">
                        {t('savedLocations:picker.defaultRouteDropoffLabel')}
                      </span>
                      <span className="truncate font-medium text-ink-secondary">
                        {defaultPair.dropoff.label}
                      </span>
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={applySavedPair}
                  className="shipper-btn-press inline-flex min-h-[38px] shrink-0 cursor-pointer items-center gap-1.5 rounded-[10px] bg-primary px-3.5 text-[12px] font-bold text-on-accent hover:bg-primary-hover"
                >
                  <AppIcon name="mapPin" size="xs" />
                  <span>{t('savedLocations:picker.defaultRouteFillBtn')}</span>
                </button>
              </div>
            )}

            {ws.isEditing && duplicatePickupDropoff && (
              <div
                role="alert"
                className="flex items-center gap-2 rounded-[12px] border border-warning-border bg-notice-soft px-4 py-2.5 text-[12.5px] font-bold text-notice-strong"
              >
                <AppIcon name="alertTriangle" size="xs" className="shrink-0" />
                <span>{t('savedLocations:picker.sameLocationWarning')}</span>
              </div>
            )}

            <div
              className={
                ws.payload.locations.length === 2
                  ? 'grid gap-5 xl:grid-cols-2'
                  : 'space-y-4'
              }
            >
            {ws.payload.locations.map((stop, idx) => (
              <DraftStopEditorCard
                key={`${stop.sequenceOrder}-${idx}`}
                index={idx}
                stop={stop}
                catalogs={ws.catalogs}
                savedLocations={savedLocations}
                readOnly={!ws.isEditing}
                canRemove={ws.canAddStops && ws.payload.locations.length > 2}
                onPickSavedLocation={(picked) => {
                  if (stop.locationType === 'Pickup') {
                    setSelectedPickupFacility(picked);
                    ws.handlePersistPickupFacility({
                      savedLocationId: picked.savedLocationId,
                      label: picked.label,
                      operatingHoursSummary: picked.operatingHoursSummary ?? null,
                      is24Hours: picked.is24Hours,
                    });
                  }
                  void savedLocationsApi.recordUse(picked.savedLocationId, savedActor).catch(() => undefined);
                }}
                onQuickSaveLocation={async (label, currentStop) => {
                  await savedLocationsApi.create(
                    {
                      label,
                      facilityName: currentStop.facilityName,
                      locationRole: currentStop.locationType === 'Pickup' ? 'Pickup' : 'Dropoff',
                      regionId: currentStop.regionId,
                      cityId: currentStop.cityId,
                      logisticsHubId: currentStop.logisticsHubId,
                      logisticsHubAccessPointId: currentStop.logisticsHubAccessPointId,
                      districtId: currentStop.districtId,
                      customCityName: currentStop.customCityName,
                      customDistrictName: currentStop.customDistrictName,
                      latitude: currentStop.latitude,
                      longitude: currentStop.longitude,
                      coordinatePrecision:
                        currentStop.coordinatePrecision ??
                        (currentStop.latitude !== null ? 'ExactPin' : null),
                      addressLine: currentStop.addressLine,
                      locationLandmarkNotes: currentStop.locationLandmarkNotes,
                      contactName: currentStop.contactName,
                      contactPhone: currentStop.contactPhone,
                    },
                    savedActor,
                  );
                  setSavedQuickNotice(t('savedLocations:picker.savedToast'));
                  await reloadSaved();
                }}
                onChange={(nextStop) =>
                  ws.updatePayload((prev) => ({
                    ...prev,
                    locations: prev.locations.map((s, sIdx) =>
                      sIdx === idx ? nextStop : s,
                    ),
                  }))
                }
                onRemove={() =>
                  ws.updatePayload((prev) => ({
                    ...prev,
                    locations: prev.locations
                      .filter((_, sIdx) => sIdx !== idx)
                      .map((s, orderIdx) => ({
                        ...s,
                        sequenceOrder: orderIdx + 1,
                      })),
                  }))
                }
              />
            ))}
            </div>

            {ws.isEditing &&
              ws.canAddStops &&
              ws.payload.locations.length < ws.maxStopsLimit && (
              <button
                type="button"
                onClick={() =>
                  ws.updatePayload((prev) => ({
                    ...prev,
                    locations: [
                      ...prev.locations,
                      createDefaultStop('Dropoff', prev.locations.length + 1),
                    ],
                  }))
                }
                className="shipper-btn-press inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-[12px] border border-dashed border-primary bg-primary-soft px-4 text-[13.5px] font-bold text-primary-text hover:bg-primary/15"
              >
                <AppIcon name="plus" size="sm" />
                <span>{t('loads:editor.locations.addStop')}</span>
              </button>
            )}
          </div>
        )}

        {/* STEP 2: Cargo & Weight */}
        {ws.activeStep === 1 && (
          <CargoWeightStep
            payload={ws.payload}
            lang={lang}
            isEditing={ws.isEditing}
            isCommercial={ws.isCommercial}
            cargoCategories={ws.cargoCategories}
            cargoItemTypes={ws.catalogs?.cargo.itemTypes ?? []}
            weightUnits={ws.weightUnits}
            packagingUnits={ws.packagingUnits}
            maxItemsLimit={ws.maxItemsLimit}
            onUpdatePayload={ws.updatePayload}
          />
        )}

        {/* STEP 3: Vehicle & Handling */}
        {ws.activeStep === 2 && (
          <VehicleHandlingStep
            payload={ws.payload}
            lang={lang}
            isEditing={ws.isEditing}
            isCommercial={ws.isCommercial}
            vehiclePresets={ws.vehiclePresets}
            trucks={ws.catalogs?.vehicles.trucks ?? []}
            bodies={ws.catalogs?.vehicles.bodies ?? []}
            trailers={ws.catalogs?.vehicles.trailers ?? []}
            handlingRequirements={ws.catalogs?.vehicles.handling ?? []}
            selectedBody={ws.selectedBody}
            selectedTrailer={ws.selectedTrailer}
            onSelectPreset={ws.handleSelectPreset}
            onUpdatePayload={ws.updatePayload}
          />
        )}

        {/* STEP 4: Schedule & Pricing */}
        {ws.activeStep === 3 && (
          <div className="space-y-3">
            {pickupOffHours && activePickupFacilitySummary?.operatingHoursSummary && (
              <div
                role="status"
                className="flex items-center gap-2 rounded-[12px] border border-warning-border bg-warning-soft px-4 py-2.5 text-[12.5px] font-bold text-warning-strong"
              >
                <AppIcon name="clock" size="sm" className="shrink-0" />
                <span>
                  {t('savedLocations:picker.offHoursWarning', {
                    hours: activePickupFacilitySummary.operatingHoursSummary,
                  })}
                </span>
              </div>
            )}
            <SchedulePricingStep
            payload={ws.payload}
            lang={lang}
            isEditing={ws.isEditing}
            currencies={ws.catalogs?.currencies ?? []}
            pricingMode={ws.pricingMode}
            audience={ws.audience}
            allowedPricingModes={ws.allowedPricingModes}
            allowedAudiences={ws.allowedAudiences}
            readiness={ws.readiness}
            cargoPhotoRequired={ws.selectedCategoryPhotoRequired}
            missingDispatchDocNames={missingDispatchDocNames}
            onJumpToAttachments={() => ws.setActiveStep(4)}
            ownerCommissionRate={ws.ownerCommissionRate}
            commissionStatus={ws.commissionStatus}
            audienceStatus={ws.audienceStatus}
            onRetryCommission={() => void ws.handleRetryCommission()}
            onChangePricingMode={ws.setPricingMode}
            onChangeAudience={ws.setAudience}
            onUpdatePayload={ws.updatePayload}
          />
          </div>
        )}

        {/* STEP 5: Cargo Photos & Documents */}
        {ws.activeStep === 4 && (
          <section className="shipper-surface-card rounded-[16px] border border-line-subtle bg-surface p-5 sm:p-6">
            <div className="mb-5 border-b border-line-subtle pb-4">
              <h2 className="text-[18px] font-extrabold text-ink">
                {t('loads:editor.attachments.stepTitle')}
              </h2>
              <p className="mt-1 text-[13px] text-ink-muted">
                {t('loads:editor.attachments.stepDescription')}
              </p>
            </div>
            <LoadAttachmentsSection
              attachments={ws.attachments}
              documentTypes={ws.documentTypes}
              lang={lang}
              isEditing={ws.isEditing}
              uploading={ws.uploadingAttachment}
              cargoPhotoRequired={ws.selectedCategoryPhotoRequired}
              suggestedDocs={suggestedDocs}
              advisoryNotes={itemAdvisoryNotes}
              limits={ws.attachmentLimits}
              onUpload={ws.handleUploadAttachment}
              onUpdateCustomDocName={ws.handleUpdateAttachmentCustomName}
              onDelete={ws.handleDeleteAttachment}
            />
          </section>
        )}
        </div>

        {/* Sticky Footer Action Bar (matching PartnerWeb clean ergonomic flow) */}
        <footer className="sticky bottom-2 z-20 flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-line bg-surface px-4 py-3 shadow-md">
          <div className="flex items-center gap-2">
            {ws.activeStep > 0 && (
              <button
                type="button"
                onClick={() => ws.setActiveStep(ws.activeStep - 1)}
                className="min-h-[40px] cursor-pointer rounded-[10px] border border-line bg-surface px-4 text-[13px] font-bold text-ink hover:border-primary"
              >
                {lang === 'en' ? 'Previous' : 'الخطوة السابقة'}
              </button>
            )}
            {ws.activeStep < STEP_KEYS.length - 1 && (
              <button
                type="button"
                onClick={() => ws.setActiveStep(ws.activeStep + 1)}
                className="min-h-[40px] cursor-pointer rounded-[10px] border border-primary-border bg-primary-soft px-4 text-[13px] font-bold text-primary-text hover:bg-primary hover:text-on-accent"
              >
                {lang === 'en' ? 'Next' : 'الخطوة التالية'}
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {ws.isEditing && (
              <button
                type="button"
                disabled={ws.saving || ws.loading}
                onClick={() => void ws.handleSaveOfficial()}
                className="shipper-btn-press inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-[10px] border border-line bg-surface px-4 text-[13px] font-bold text-ink hover:border-primary disabled:opacity-50"
              >
                <AppIcon name="check" size="xs" />
                <span>{t('common:actions.saveOfficial')}</span>
              </button>
            )}
            <button
              type="button"
              disabled={ws.saving || ws.loading}
              onClick={() => void ws.handlePublish()}
              className="shipper-btn-press inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-[10px] bg-primary px-5 text-[13px] font-bold text-on-accent hover:bg-primary-hover disabled:opacity-50"
            >
              <AppIcon name="truck" size="xs" />
              <span>{t('common:actions.publish')}</span>
            </button>
          </div>
        </footer>
      </div>

      <ConfirmDialog
        open={ws.pendingLocalPrompt !== null}
        tone="warning"
        dismissible={false}
        title={t('loads:dialogs.resumeLocalTitle')}
        description={t('loads:dialogs.resumeLocalDesc', {
          time: ws.pendingLocalPrompt
            ? formatCompactDateTime(ws.pendingLocalPrompt.lastLocalEditAtUtc, lang)
            : '',
        })}
        confirmLabel={t('loads:dialogs.resumeLocalBtn')}
        cancelLabel={t('loads:dialogs.discardLocalBtn')}
        onConfirm={ws.resumePendingLocal}
        onCancel={ws.discardPendingLocal}
      />

      <ConfirmDialog
        open={ws.confirmDeleteOpen}
        tone="danger"
        title={t('loads:dialogs.deleteTitle')}
        description={t('loads:dialogs.deleteDesc', {
          number: ws.officialDetail?.publicLoadNumber ?? '',
        })}
        confirmLabel={t('common:actions.delete')}
        cancelLabel={t('common:actions.cancel')}
        busy={ws.saving}
        onConfirm={() => void ws.handleDeleteOfficial()}
        onCancel={() => ws.setConfirmDeleteOpen(false)}
      />

      <ToastBanner
        toasts={ws.toasts}
        dismissAriaLabel={t('common:actions.close')}
        onDismiss={ws.dismissToast}
        onPause={ws.pauseToast}
        onResume={ws.resumeToast}
      />
    </ShipperShell>
  );
}
