import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { ShipperApiError } from '../../../shared/api/httpClient.ts';
import { useShipperSession } from '../../../shared/auth/shipperSessionContext.ts';
import { useToastNotifications } from '../../../shared/hooks/useToastNotifications.ts';
import {
  shipperIndexedDb,
  type LocalDraftPayload,
  type LocalDraftRecord,
} from '../../../shared/storage/shipperIndexedDb.ts';
import { loadShipperCatalogBundle } from '../api/publicCatalogsApi.ts';
import { shipperLoadsApi } from '../api/shipperLoadsApi.ts';
import {
  evaluatePublishReadiness,
  validateDraftForPublish,
  validateDraftForSave,
} from '../schemas/loadValidation.ts';
import type {
  LoadAttachmentDto,
  LoadDetailDto,
  PublicGovernancePolicyItem,
  ShipperCatalogBundle,
} from '../types/loads.types.ts';
import {
  createEmptyDraftPayload,
  payloadFromLoadDetail,
  payloadToUpsertRequest,
} from '../utils/draftMappers.ts';
import { useDraftAttachments } from './useDraftAttachments.ts';

export function useLoadDraftWorkspace(
  loadId: string | undefined,
  initialLocalId: string | null,
) {
  const isNewMode = !loadId;
  const { t } = useTranslation(['loads', 'common']);
  const navigate = useNavigate();
  const { profileType, isCommercial, actorUserId, ownerAccountId } = useShipperSession();

  const [catalogs, setCatalogs] = useState<ShipperCatalogBundle | null>(null);
  const [officialDetail, setOfficialDetail] = useState<LoadDetailDto | null>(null);
  const [localRecord, setLocalRecord] = useState<LocalDraftRecord | null>(null);
  const [payload, setPayload] = useState<LocalDraftPayload>(() =>
    createEmptyDraftPayload('YER', null),
  );

  const [isEditing, setIsEditing] = useState<boolean>(isNewMode);
  const [hasUnsentLocal, setHasUnsentLocal] = useState<boolean>(false);
  const [activeStep, setActiveStep] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [attachments, setAttachments] = useState<LoadAttachmentDto[]>([]);
  const [unavailableError, setUnavailableError] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [validationField, setValidationField] = useState<string | null>(null);
  const [pendingLocalPrompt, setPendingLocalPrompt] =
    useState<LocalDraftRecord | null>(null);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  const [pricingMode, setPricingMode] = useState<
    'OpenBidding' | 'FixedPriceInstantBook' | null
  >(null);
  const [audience, setAudience] = useState<
    'AllProviders' | 'IndependentDriversOnly' | 'TransportPartnersOnly' | null
  >(null);
  const [retryingCommission, setRetryingCommission] = useState(false);

  const persistUiPrefsKey = useMemo(
    () =>
      `hamoola_draft_ui_prefs:${ownerAccountId}:${loadId ?? initialLocalId ?? 'new'}`,
    [initialLocalId, loadId, ownerAccountId],
  );

  const readPersistedUiPrefs = useCallback((): {
    pricingMode?: 'OpenBidding' | 'FixedPriceInstantBook' | null;
    audience?: 'AllProviders' | 'IndependentDriversOnly' | 'TransportPartnersOnly' | null;
    selectedPickupFacilitySummary?: LocalDraftPayload['selectedPickupFacilitySummary'];
  } | null => {
    try {
      const raw = window.sessionStorage.getItem(persistUiPrefsKey);
      if (!raw) return null;
      return JSON.parse(raw) as {
        pricingMode?: 'OpenBidding' | 'FixedPriceInstantBook' | null;
        audience?: 'AllProviders' | 'IndependentDriversOnly' | 'TransportPartnersOnly' | null;
        selectedPickupFacilitySummary?: LocalDraftPayload['selectedPickupFacilitySummary'];
      };
    } catch {
      return null;
    }
  }, [persistUiPrefsKey]);

  const writePersistedUiPrefs = useCallback(
    (patch: {
      pricingMode?: 'OpenBidding' | 'FixedPriceInstantBook' | null;
      audience?: 'AllProviders' | 'IndependentDriversOnly' | 'TransportPartnersOnly' | null;
      selectedPickupFacilitySummary?: LocalDraftPayload['selectedPickupFacilitySummary'];
    }) => {
      try {
        const current = readPersistedUiPrefs() ?? {};
        window.sessionStorage.setItem(
          persistUiPrefsKey,
          JSON.stringify({ ...current, ...patch }),
        );
      } catch {
        // Ignore storage quota / privacy mode errors.
      }
    },
    [persistUiPrefsKey, readPersistedUiPrefs],
  );

  const { toasts, pushToast, dismissToast, pauseToast, resumeToast } =
    useToastNotifications();
  const autosaveTimerRef = useRef<number | null>(null);
  const localIdRef = useRef<string | undefined>(initialLocalId ?? undefined);
  const dirtyFlagRef = useRef<boolean>(false);
  const preserveEditingLoadIdRef = useRef<string | null>(null);

  const setErrorWithField = useCallback((message: string | null, field: string | null = null) => {
    setValidationError(message);
    setValidationField(message ? field : null);
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function initialize() {
      setErrorWithField(null, null);
      setUnavailableError(null);

      if (loadId && preserveEditingLoadIdRef.current === loadId) {
        preserveEditingLoadIdRef.current = null;
        setIsEditing(true);
        setLoading(false);
        return;
      }

      try {
        await shipperIndexedDb.pruneExpiredLocalDrafts();
        const bundle = await loadShipperCatalogBundle().catch(() => null);
        if (cancelled) return;
        setCatalogs(bundle);

        const defaultUnitId =
          bundle?.cargo.measurementUnits.find(
            (u) => u.unitCategory === 'Weight' && u.conversionFactorToBase === 1,
          )?.unitId ??
          bundle?.cargo.measurementUnits[0]?.unitId ??
          null;
        const defaultCurrency =
          bundle?.currencies.find((c) => c.isAllowedForFreight)?.currencyCode ??
          'YER';

        if (!loadId) {
          const prefs = readPersistedUiPrefs();
          if (initialLocalId) {
            const local = await shipperIndexedDb.getByLocalDraftId(initialLocalId);
            if (local && local.ownerAccountId === ownerAccountId && !cancelled) {
              localIdRef.current = local.localDraftId;
              setLocalRecord(local);
              setPayload({
                ...local.payload,
                items: local.payload.items ?? [],
                preferredWeightUnitId:
                  local.payload.preferredWeightUnitId ?? defaultUnitId,
                selectedPickupFacilitySummary:
                  local.payload.selectedPickupFacilitySummary ??
                  prefs?.selectedPickupFacilitySummary ??
                  null,
              });
              const restoredMode = local.payload.draftPricingMode ?? prefs?.pricingMode ?? null;
              const restoredAudience = local.payload.draftAudience ?? prefs?.audience ?? null;
              if (restoredMode) setPricingMode(restoredMode);
              if (restoredAudience) setAudience(restoredAudience);
              setIsEditing(true);
              setHasUnsentLocal(true);
              dirtyFlagRef.current = true;
              return;
            }
          }

          if (!cancelled) {
            setPayload({
              ...createEmptyDraftPayload(defaultCurrency, defaultUnitId),
              selectedPickupFacilitySummary: prefs?.selectedPickupFacilitySummary ?? null,
            });
            if (prefs?.pricingMode) setPricingMode(prefs.pricingMode);
            if (prefs?.audience) setAudience(prefs.audience);
            setIsEditing(true);
          }
          return;
        }

        const existingLocal = await shipperIndexedDb.findByOfficialLoadId(
          ownerAccountId,
          loadId,
        );

        try {
          const official = await shipperLoadsApi.getById(
            loadId,
            { actorUserId, ownerAccountId, profileType },
            true,
          );
          if (cancelled) return;

          const prefs = readPersistedUiPrefs();
          setOfficialDetail(official);
          setAttachments(official.attachments ?? []);
          setIsEditing(false);
          setPricingMode(
            existingLocal?.payload.draftPricingMode ??
              prefs?.pricingMode ??
              (official.isNegotiable ? 'OpenBidding' : 'FixedPriceInstantBook'),
          );
          const restoredAudience =
            existingLocal?.payload.draftAudience ??
            official.draftAudience ??
            prefs?.audience ??
            null;
          if (restoredAudience) {
            setAudience(restoredAudience);
          }

          const facilitySummary =
            existingLocal?.payload.selectedPickupFacilitySummary ??
            prefs?.selectedPickupFacilitySummary ??
            null;

          if (
            existingLocal &&
            (existingLocal.syncState === 'DirtyChanges' ||
              existingLocal.syncState === 'SaveFailed' ||
              existingLocal.syncState === 'ConflictDetected')
          ) {
            localIdRef.current = existingLocal.localDraftId;
            setLocalRecord(existingLocal);
            setPayload({
              ...payloadFromLoadDetail(official),
              selectedPickupFacilitySummary: facilitySummary,
            });
            setPendingLocalPrompt(existingLocal);
          } else {
            localIdRef.current = existingLocal?.localDraftId;
            setPayload({
              ...payloadFromLoadDetail(official),
              selectedPickupFacilitySummary: facilitySummary,
            });
          }
        } catch (err) {
          if (cancelled) return;
          if (
            err instanceof ShipperApiError &&
            (err.kind === 'draftUnavailable' || err.kind === 'notFound')
          ) {
            if (existingLocal) {
              await shipperIndexedDb.upsertLocalDraft({
                localDraftId: existingLocal.localDraftId,
                ownerAccountId,
                officialLoadId: loadId,
                publicLoadNumber: existingLocal.publicLoadNumber,
                baseDraftVersion: existingLocal.baseDraftVersion,
                baseRowVersion: existingLocal.baseRowVersion,
                pendingIdempotencyKey: existingLocal.pendingIdempotencyKey,
                syncState: 'OfficialUnavailable',
                lastErrorMessage: t('common:errors.draftUnavailable'),
                payload: existingLocal.payload,
                lastLocalEditAtUtc: existingLocal.lastLocalEditAtUtc,
              });
            }
            setUnavailableError(t('common:errors.draftUnavailable'));
          } else if (err instanceof ShipperApiError) {
            setUnavailableError(err.message || t(`common:errors.${err.kind}`));
          } else {
            setUnavailableError(t('common:errors.serverError'));
          }
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void initialize();
    return () => {
      cancelled = true;
    };
  }, [actorUserId, initialLocalId, loadId, ownerAccountId, profileType, readPersistedUiPrefs, setErrorWithField, t]);

  useEffect(() => {
    if (!isEditing || !dirtyFlagRef.current) return;

    if (autosaveTimerRef.current) {
      window.clearTimeout(autosaveTimerRef.current);
    }

    autosaveTimerRef.current = window.setTimeout(() => {
      void shipperIndexedDb
        .upsertLocalDraft({
          localDraftId: localIdRef.current,
          ownerAccountId,
          officialLoadId: officialDetail?.loadId ?? null,
          publicLoadNumber: officialDetail?.publicLoadNumber ?? null,
          baseDraftVersion: officialDetail?.draftVersion ?? null,
          baseRowVersion: officialDetail?.rowVersion ?? null,
          pendingIdempotencyKey: localRecord?.pendingIdempotencyKey ?? null,
          syncState: officialDetail ? 'DirtyChanges' : 'LocalOnly',
          lastErrorMessage: null,
          payload,
        })
        .then((saved) => {
          localIdRef.current = saved.localDraftId;
          setLocalRecord(saved);
          setHasUnsentLocal(true);
        });
    }, 800);

    return () => {
      if (autosaveTimerRef.current) {
        window.clearTimeout(autosaveTimerRef.current);
      }
    };
  }, [isEditing, localRecord?.pendingIdempotencyKey, officialDetail, ownerAccountId, payload]);

  const updatePayload = useCallback(
    (updater: (prev: LocalDraftPayload) => LocalDraftPayload) => {
      dirtyFlagRef.current = true;
      setHasUnsentLocal(true);
      setErrorWithField(null, null);
      setPayload((prev) => updater(prev));
    },
    [setErrorWithField],
  );

  const weightUnits = useMemo(
    () =>
      (catalogs?.cargo.measurementUnits ?? []).filter(
        (u) =>
          u.unitCategory === 'Weight' &&
          (isCommercial || u.visibleToIndividualShipper),
      ),
    [catalogs, isCommercial],
  );

  const cargoCategories = useMemo(
    () =>
      (catalogs?.cargo.cargoCategories ?? []).filter(
        (c) => isCommercial || c.visibleToIndividualShipper,
      ),
    [catalogs, isCommercial],
  );

  const packagingUnits = useMemo(
    () =>
      (catalogs?.cargo.packagingUnits ?? []).filter(
        (p) => p.isActive && (isCommercial || p.visibleToIndividualShipper),
      ),
    [catalogs, isCommercial],
  );

  const documentTypes = useMemo(
    () =>
      (catalogs?.cargo.documentTypes ?? []).filter(
        (d) => d.isActive && (isCommercial || d.visibleToIndividualShipper),
      ),
    [catalogs, isCommercial],
  );

  const selectedCategoryPhotoRequired = useMemo(
    () =>
      cargoCategories.find((c) => c.cargoCategoryId === payload.primaryCargoCategoryId)
        ?.isPhotoRequired ?? false,
    [cargoCategories, payload.primaryCargoCategoryId],
  );

  const cargoPhotosCount = useMemo(
    () =>
      attachments.filter(
        (a) =>
          a.attachmentCategory === 'CargoPhoto' &&
          a.uploadStatus === 'Uploaded' &&
          a.scanStatus === 'Clean',
      ).length,
    [attachments],
  );

  const readiness = useMemo(
    () =>
      evaluatePublishReadiness(payload, {
        cargoPhotoRequired: selectedCategoryPhotoRequired,
        cargoPhotosCount,
      }),
    [cargoPhotosCount, payload, selectedCategoryPhotoRequired],
  );

  const attachmentLimits = useMemo(
    () => ({
      maxPhotos: catalogs?.governance?.limits.maxCargoPhotosPerLoad ?? 6,
      maxDocs: catalogs?.governance?.limits.maxSupportingDocsPerLoad ?? 5,
      maxPhotoSizeMb: catalogs?.governance?.limits.maxCargoPhotoSizeMb ?? 10,
      maxDocSizeMb: catalogs?.governance?.limits.maxSupportingDocSizeMb ?? 25,
    }),
    [catalogs],
  );

  const vehiclePresets = useMemo(
    () =>
      (catalogs?.vehicles.presets ?? []).filter(
        (p) => isCommercial || p.visibleToIndividualShipper,
      ),
    [catalogs, isCommercial],
  );

  const allowedPricingModes = useMemo((): PublicGovernancePolicyItem[] => {
    const list = catalogs?.governance?.pricingModePolicies ?? [];
    return list.filter((p) =>
      p.isActive &&
      (isCommercial ? p.allowedForCommercialShipper : p.allowedForIndividualShipper),
    );
  }, [catalogs, isCommercial]);

  const allowedAudiences = useMemo((): PublicGovernancePolicyItem[] => {
    const list = catalogs?.governance?.audiencePolicies ?? [];
    return list.filter((p) =>
      p.isActive &&
      (isCommercial ? p.allowedForCommercialShipper : p.allowedForIndividualShipper),
    );
  }, [catalogs, isCommercial]);

  const effectivePricingMode = useMemo<'OpenBidding' | 'FixedPriceInstantBook'>(() => {
    if (
      pricingMode &&
      (allowedPricingModes.length === 0 ||
        allowedPricingModes.some((p) => p.code === pricingMode))
    ) {
      return pricingMode;
    }
    const serverDefault = allowedPricingModes.find((p) =>
      isCommercial ? p.isDefaultForCommercialShipper : p.isDefaultForIndividualShipper,
    );
    const chosen = serverDefault?.code ?? allowedPricingModes[0]?.code;
    if (chosen === 'FixedPriceInstantBook' || chosen === 'OpenBidding') {
      return chosen;
    }
    return isCommercial ? 'OpenBidding' : 'FixedPriceInstantBook';
  }, [allowedPricingModes, isCommercial, pricingMode]);

  const effectiveAudience = useMemo<
    'AllProviders' | 'IndependentDriversOnly' | 'TransportPartnersOnly' | null
  >(() => {
    if (
      audience &&
      allowedAudiences.some((p) => p.code === audience)
    ) {
      return audience;
    }
    const serverDefault = allowedAudiences.find((p) =>
      isCommercial ? p.isDefaultForCommercialShipper : p.isDefaultForIndividualShipper,
    );
    const chosen = serverDefault?.code ?? (allowedAudiences.length === 1 ? allowedAudiences[0]?.code : null);
    if (
      chosen === 'AllProviders' ||
      chosen === 'IndependentDriversOnly' ||
      chosen === 'TransportPartnersOnly'
    ) {
      return chosen;
    }
    return null;
  }, [allowedAudiences, audience, isCommercial]);

  const canAddStops =
    isCommercial || (catalogs?.governance?.limits.allowMultistopForIndividual ?? false);
  const maxStopsLimit = catalogs?.governance?.limits.maxStopsPerLoad ?? 10;
  const maxItemsLimit = catalogs?.governance?.limits.maxItemsPerLoad ?? 30;

  const selectedBody = useMemo(
    () =>
      catalogs?.vehicles.bodies.find((b) => b.bodyTypeId === payload.bodyTypeId) ??
      null,
    [catalogs, payload.bodyTypeId],
  );

  const selectedTrailer = useMemo(
    () =>
      catalogs?.vehicles.trailers.find(
        (tr) => tr.trailerTypeId === payload.trailerTypeId,
      ) ?? null,
    [catalogs, payload.trailerTypeId],
  );

  const handleSelectPreset = useCallback(
    (presetId: string) => {
      const preset = vehiclePresets.find((p) => p.presetId === presetId);
      if (!preset) return;
      const handlingCatalog = catalogs?.vehicles.handling ?? [];
      updatePayload((prev) => {
        const nextBodyId = preset.bodyTypeId;
        const nextTrailerId = preset.trailerTypeId;
        const retained = (prev.handlingRequirements ?? []).filter((sel) => {
          const def = handlingCatalog.find((h) => h.requirementId === sel.requirementId);
          if (!def) return false;
          if (def.appliesToAllVehicles) return true;
          return Boolean(
            (nextBodyId && def.compatibleBodyTypeIds.includes(nextBodyId)) ||
              (nextTrailerId && (def.compatibleTrailerTypeIds ?? []).includes(nextTrailerId)),
          );
        });
        const existingIds = new Set(retained.map((x) => x.requirementId));
        for (const def of handlingCatalog) {
          const isMand = Boolean(
            (nextBodyId && (def.mandatoryBodyTypeIds ?? []).includes(nextBodyId)) ||
              (nextTrailerId && (def.mandatoryTrailerTypeIds ?? []).includes(nextTrailerId)),
          );
          if (isMand && !existingIds.has(def.requirementId)) {
            retained.push({
              requirementId: def.requirementId,
              isMandatory: true,
              customDescription: null,
            });
          }
        }
        return {
          ...prev,
          selectedPresetId: preset.presetId,
          truckTypeSelectionMode: 'Standard',
          truckTypeId: preset.truckTypeId,
          bodyTypeId: nextBodyId,
          trailerTypeId: nextTrailerId,
          handlingRequirements: retained,
        };
      });
    },
    [catalogs?.vehicles.handling, updatePayload, vehiclePresets],
  );

  const ownerCommissionRate = useMemo<number | null>(() => {
    const matched = catalogs?.governance?.commissionRates?.find(
      (r) =>
        r.actorRoleCode ===
        (isCommercial ? 'CommercialShipper' : 'IndividualShipper'),
    );
    return typeof matched?.ownerCommissionRate === 'number' &&
      Number.isFinite(matched.ownerCommissionRate)
      ? matched.ownerCommissionRate
      : null;
  }, [catalogs, isCommercial]);

  const commissionStatus: 'loading' | 'ready' | 'unavailable' =
    loading || retryingCommission
      ? 'loading'
      : ownerCommissionRate !== null
        ? 'ready'
        : 'unavailable';

  const audienceStatus: 'loading' | 'ready' | 'unavailable' =
    loading || retryingCommission
      ? 'loading'
      : allowedAudiences.length > 0 && effectiveAudience !== null
        ? 'ready'
        : 'unavailable';

  const handleRetryCommission = useCallback(async () => {
    setRetryingCommission(true);
    try {
      const refreshed = await loadShipperCatalogBundle(true);
      setCatalogs(refreshed);
    } catch {
      // Keep unavailable state visible; never fall back to 0%.
    } finally {
      setRetryingCommission(false);
    }
  }, []);

  const handleChangePricingMode = useCallback(
    (nextMode: 'OpenBidding' | 'FixedPriceInstantBook') => {
      setPricingMode(nextMode);
      writePersistedUiPrefs({ pricingMode: nextMode });
      updatePayload((prev) => ({
        ...prev,
        draftPricingMode: nextMode,
        isNegotiable: nextMode === 'OpenBidding',
      }));
    },
    [updatePayload, writePersistedUiPrefs],
  );

  const handleChangeAudience = useCallback(
    (nextAudience: 'AllProviders' | 'IndependentDriversOnly' | 'TransportPartnersOnly') => {
      setAudience(nextAudience);
      writePersistedUiPrefs({ audience: nextAudience });
      updatePayload((prev) => ({
        ...prev,
        draftAudience: nextAudience,
      }));
    },
    [updatePayload, writePersistedUiPrefs],
  );

  const handlePersistPickupFacility = useCallback(
    (summary: LocalDraftPayload['selectedPickupFacilitySummary']) => {
      writePersistedUiPrefs({ selectedPickupFacilitySummary: summary ?? null });
      updatePayload((prev) => ({
        ...prev,
        selectedPickupFacilitySummary: summary ?? null,
      }));
    },
    [updatePayload, writePersistedUiPrefs],
  );

  const handleSaveOfficial = async (options?: {
    preserveEditing?: boolean;
  }): Promise<LoadDetailDto | null> => {
    setErrorWithField(null, null);
    const err = validateDraftForSave(payload);
    if (err) {
      setErrorWithField(t(err.messageKey), err.field);
      setActiveStep(err.stepIndex);
      return null;
    }

    setSaving(true);
    const actor = { actorUserId, ownerAccountId, profileType };
    const idempKey =
      localRecord?.pendingIdempotencyKey ??
      (typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `idemp-${Date.now()}`);

    try {
      const requestBody = payloadToUpsertRequest(
        payload,
        idempKey,
        officialDetail?.rowVersion ?? null,
        effectiveAudience,
      );

      const saved = officialDetail
        ? await shipperLoadsApi.updateDraft(officialDetail.loadId, requestBody, actor)
        : await shipperLoadsApi.createDraft(requestBody, actor);

      dirtyFlagRef.current = false;
      setHasUnsentLocal(false);
      setOfficialDetail(saved);
      setAttachments(saved.attachments ?? []);
      setPayload((prev) => ({
        ...payloadFromLoadDetail(saved),
        draftPricingMode: prev.draftPricingMode ?? pricingMode,
        draftAudience: saved.draftAudience ?? effectiveAudience ?? prev.draftAudience ?? null,
        selectedPickupFacilitySummary: prev.selectedPickupFacilitySummary ?? null,
      }));
      try {
        window.sessionStorage.setItem(
          `hamoola_draft_ui_prefs:${ownerAccountId}:${saved.loadId}`,
          JSON.stringify({
            pricingMode: effectivePricingMode,
            audience: effectiveAudience,
            selectedPickupFacilitySummary: payload.selectedPickupFacilitySummary ?? null,
          }),
        );
      } catch {
        // Ignore storage errors.
      }

      if (localIdRef.current) {
        await shipperIndexedDb.deleteLocalDraft(localIdRef.current);
        localIdRef.current = undefined;
      }
      await shipperIndexedDb.deleteByOfficialLoadId(ownerAccountId, saved.loadId);
      setLocalRecord(null);

      pushToast(
        'success',
        t('loads:editor.toasts.savedOfficial', { version: saved.draftVersion }),
      );

      if (!loadId) {
        if (options?.preserveEditing ?? true) {
          preserveEditingLoadIdRef.current = saved.loadId;
        }
        navigate(`/loads/drafts/${saved.loadId}`, { replace: true });
      }
      return saved;
    } catch (apiErr) {
      const isConflict =
        apiErr instanceof ShipperApiError && apiErr.kind === 'conflict';
      const msg =
        apiErr instanceof ShipperApiError
          ? apiErr.message || t(`common:errors.${apiErr.kind}`)
          : t('common:errors.apiUnavailable');

      const buffered = await shipperIndexedDb.upsertLocalDraft({
        localDraftId: localIdRef.current,
        ownerAccountId,
        officialLoadId: officialDetail?.loadId ?? null,
        publicLoadNumber: officialDetail?.publicLoadNumber ?? null,
        baseDraftVersion: officialDetail?.draftVersion ?? null,
        baseRowVersion: officialDetail?.rowVersion ?? null,
        pendingIdempotencyKey: idempKey,
        syncState: isConflict ? 'ConflictDetected' : 'SaveFailed',
        lastErrorMessage: msg,
        payload,
      });
      localIdRef.current = buffered.localDraftId;
      setLocalRecord(buffered);
      setHasUnsentLocal(true);
      setErrorWithField(msg, null);
      return null;
    } finally {
      setSaving(false);
    }
  };

  const handlePublish = async () => {
    setErrorWithField(null, null);
    if (commissionStatus !== 'ready' || ownerCommissionRate === null) {
      setErrorWithField(t('loads:editor.pricing.commissionUnavailable'), null);
      setActiveStep(3);
      return;
    }
    if (audienceStatus !== 'ready' || effectiveAudience === null) {
      setErrorWithField(t('loads:editor.pricing.audienceUnavailable'), null);
      setActiveStep(3);
      return;
    }
    const publishErr = validateDraftForPublish(payload, {
      cargoPhotoRequired: selectedCategoryPhotoRequired,
      cargoPhotosCount,
    });
    if (publishErr) {
      setErrorWithField(t(publishErr.messageKey), publishErr.field);
      setActiveStep(publishErr.stepIndex);
      return;
    }

    const saved = await handleSaveOfficial({ preserveEditing: true });
    if (!saved) return;

    setSaving(true);
    try {
      const pubRes = await shipperLoadsApi.publish(
        saved.loadId,
        {
          pricingMode: effectivePricingMode,
          audience: effectiveAudience,
          distributionScope: 'OpenMarketplaceOnly',
          biddingDeadlineUtc: null,
          idempotencyKey:
            typeof crypto !== 'undefined' && crypto.randomUUID
              ? crypto.randomUUID()
              : `pub-${Date.now()}`,
          rowVersion: saved.rowVersion,
        },
        { actorUserId, ownerAccountId, profileType },
      );

      await shipperIndexedDb.deleteByOfficialLoadId(ownerAccountId, saved.loadId);
      navigate('/loads/active', {
        state: {
          toast: {
            tone: 'success',
            message: t('loads:editor.toasts.publishedLoad', {
              number: pubRes.publicLoadNumber,
            }),
          },
        },
      });
    } catch (err) {
      const msg =
        err instanceof ShipperApiError
          ? err.message || t(`common:errors.${err.kind}`)
          : t('common:errors.serverError');
      setErrorWithField(msg, null);
    } finally {
      setSaving(false);
    }
  };

  const {
    uploadingAttachment,
    handleUploadAttachment,
    handleUpdateAttachmentCustomName,
    handleDeleteAttachment,
    handlePreviewAttachment,
  } = useDraftAttachments({
    actorUserId,
    ownerAccountId,
    profileType,
    officialDetail,
    setOfficialDetail,
    setAttachments,
    onError: (msg, field) => setErrorWithField(msg, field ?? null),
    clearError: () => setErrorWithField(null, null),
    pushToast,
    ensureSavedOfficial: () => handleSaveOfficial({ preserveEditing: true }),
  });

  const handleDeleteOfficial = async () => {
    if (!officialDetail) return;
    setSaving(true);
    try {
      await shipperLoadsApi.deleteDraft(
        officialDetail.loadId,
        officialDetail.rowVersion,
        { actorUserId, ownerAccountId, profileType },
      );
      await shipperIndexedDb.deleteByOfficialLoadId(
        ownerAccountId,
        officialDetail.loadId,
      );
      pushToast('success', t('loads:editor.toasts.deletedDraft'));
      setConfirmDeleteOpen(false);
      navigate('/loads/drafts');
    } catch (err) {
      const msg =
        err instanceof ShipperApiError
          ? err.message || t(`common:errors.${err.kind}`)
          : t('common:errors.serverError');
      setValidationError(msg);
      setConfirmDeleteOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const resumePendingLocal = () => {
    if (pendingLocalPrompt) {
      setPayload({
        ...pendingLocalPrompt.payload,
        items: pendingLocalPrompt.payload.items ?? [],
      });
      setIsEditing(true);
      setHasUnsentLocal(true);
      dirtyFlagRef.current = true;
    }
    setPendingLocalPrompt(null);
  };

  const discardPendingLocal = () => {
    const toDiscard = pendingLocalPrompt;
    setPendingLocalPrompt(null);
    if (toDiscard) {
      void shipperIndexedDb
        .deleteLocalDraft(toDiscard.localDraftId)
        .then(() => {
          localIdRef.current = undefined;
          setLocalRecord(null);
          setHasUnsentLocal(false);
        });
    }
  };

  return {
    isNewMode,
    isCommercial,
    catalogs,
    officialDetail,
    payload,
    isEditing,
    setIsEditing,
    hasUnsentLocal,
    activeStep,
    setActiveStep,
    loading,
    saving,
    uploadingAttachment,
    attachments,
    documentTypes,
    selectedCategoryPhotoRequired,
    attachmentLimits,
    unavailableError,
    validationError,
    validationField,
    setValidationError: (msg: string | null) => setErrorWithField(msg, null),
    pendingLocalPrompt,
    confirmDeleteOpen,
    setConfirmDeleteOpen,
    pricingMode: effectivePricingMode,
    setPricingMode: handleChangePricingMode,
    audience: effectiveAudience,
    audienceStatus,
    setAudience: handleChangeAudience,
    ownerCommissionRate,
    commissionStatus,
    handleRetryCommission,
    handlePersistPickupFacility,
    allowedPricingModes,
    allowedAudiences,
    canAddStops,
    maxStopsLimit,
    maxItemsLimit,
    toasts,
    dismissToast,
    pauseToast,
    resumeToast,
    readiness,
    weightUnits,
    cargoCategories,
    packagingUnits,
    vehiclePresets,
    selectedBody,
    selectedTrailer,
    updatePayload,
    handleSelectPreset,
    handleSaveOfficial,
    handlePublish,
    handleDeleteOfficial,
    handleUploadAttachment,
    handleUpdateAttachmentCustomName,
    handleDeleteAttachment,
    handlePreviewAttachment,
    resumePendingLocal,
    discardPendingLocal,
  };
}
