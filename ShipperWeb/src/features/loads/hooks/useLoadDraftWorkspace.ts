import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { ShipperApiError } from '../../../shared/api/httpClient.ts';
import { useShipperSession } from '../../../shared/auth/shipperSessionContext.ts';
import type { ToastItem } from '../../../shared/components/ui/ToastBanner.tsx';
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
import type { LoadDetailDto, ShipperCatalogBundle } from '../types/loads.types.ts';
import {
  createEmptyDraftPayload,
  payloadFromLoadDetail,
  payloadToUpsertRequest,
} from '../utils/draftMappers.ts';

export function useLoadDraftWorkspace(
  loadId: string | undefined,
  initialLocalId: string | null,
) {
  const isNewMode = !loadId;
  const { t } = useTranslation(['loads', 'common']);
  const navigate = useNavigate();
  const { isCommercial, actorUserId, ownerAccountId } = useShipperSession();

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
  const [unavailableError, setUnavailableError] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [pendingLocalPrompt, setPendingLocalPrompt] =
    useState<LocalDraftRecord | null>(null);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  const [pricingMode, setPricingMode] = useState<
    'OpenBidding' | 'FixedPriceInstantBook'
  >('OpenBidding');
  const [audience, setAudience] = useState<
    'AllProviders' | 'IndependentDriversOnly' | 'TransportPartnersOnly'
  >('AllProviders');

  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const autosaveTimerRef = useRef<number | null>(null);
  const localIdRef = useRef<string | undefined>(initialLocalId ?? undefined);
  const dirtyFlagRef = useRef<boolean>(false);

  const pushToast = useCallback((tone: ToastItem['tone'], message: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-2), { id, tone, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function initialize() {
      setUnavailableError(null);
      setValidationError(null);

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
          if (initialLocalId) {
            const local = await shipperIndexedDb.getByLocalDraftId(initialLocalId);
            if (local && local.ownerAccountId === ownerAccountId && !cancelled) {
              localIdRef.current = local.localDraftId;
              setLocalRecord(local);
              setPayload({
                ...local.payload,
                preferredWeightUnitId:
                  local.payload.preferredWeightUnitId ?? defaultUnitId,
              });
              setIsEditing(true);
              setHasUnsentLocal(true);
              dirtyFlagRef.current = true;
              return;
            }
          }

          if (!cancelled) {
            setPayload(createEmptyDraftPayload(defaultCurrency, defaultUnitId));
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
            { actorUserId, ownerAccountId },
            true,
          );
          if (cancelled) return;

          setOfficialDetail(official);
          setIsEditing(false);
          setPricingMode(
            official.isNegotiable ? 'OpenBidding' : 'FixedPriceInstantBook',
          );

          if (
            existingLocal &&
            (existingLocal.syncState === 'DirtyChanges' ||
              existingLocal.syncState === 'SaveFailed' ||
              existingLocal.syncState === 'ConflictDetected')
          ) {
            localIdRef.current = existingLocal.localDraftId;
            setLocalRecord(existingLocal);
            setPayload(payloadFromLoadDetail(official));
            setPendingLocalPrompt(existingLocal);
          } else {
            localIdRef.current = existingLocal?.localDraftId;
            setPayload(payloadFromLoadDetail(official));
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
  }, [actorUserId, initialLocalId, loadId, ownerAccountId, t]);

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
      setValidationError(null);
      setPayload((prev) => updater(prev));
    },
    [],
  );

  const readiness = useMemo(() => evaluatePublishReadiness(payload), [payload]);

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

  const vehiclePresets = useMemo(
    () =>
      (catalogs?.vehicles.presets ?? []).filter(
        (p) => isCommercial || p.visibleToIndividualShipper,
      ),
    [catalogs, isCommercial],
  );

  const selectedBody = useMemo(
    () =>
      catalogs?.vehicles.bodies.find((b) => b.bodyTypeId === payload.bodyTypeId) ??
      null,
    [catalogs, payload.bodyTypeId],
  );

  const handleSelectPreset = useCallback(
    (presetId: string) => {
      const preset = vehiclePresets.find((p) => p.presetId === presetId);
      if (!preset) return;
      updatePayload((prev) => ({
        ...prev,
        selectedPresetId: preset.presetId,
        truckTypeSelectionMode: 'Standard',
        truckTypeId: preset.truckTypeId,
        bodyTypeId: preset.bodyTypeId,
        trailerTypeId: preset.trailerTypeId,
      }));
    },
    [updatePayload, vehiclePresets],
  );

  const handleSaveOfficial = async (): Promise<LoadDetailDto | null> => {
    setValidationError(null);
    const err = validateDraftForSave(payload);
    if (err) {
      setValidationError(t(err.messageKey));
      setActiveStep(err.stepIndex);
      return null;
    }

    setSaving(true);
    const actor = { actorUserId, ownerAccountId };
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
      );

      const saved = officialDetail
        ? await shipperLoadsApi.updateDraft(officialDetail.loadId, requestBody, actor)
        : await shipperLoadsApi.createDraft(requestBody, actor);

      dirtyFlagRef.current = false;
      setHasUnsentLocal(false);
      setOfficialDetail(saved);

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
      setValidationError(msg);
      return null;
    } finally {
      setSaving(false);
    }
  };

  const handlePublish = async () => {
    setValidationError(null);
    const publishErr = validateDraftForPublish(payload);
    if (publishErr) {
      setValidationError(t(publishErr.messageKey));
      setActiveStep(publishErr.stepIndex);
      return;
    }

    const saved = await handleSaveOfficial();
    if (!saved) return;

    setSaving(true);
    try {
      const pubRes = await shipperLoadsApi.publish(
        saved.loadId,
        {
          pricingMode,
          audience,
          distributionScope: 'OpenMarketplaceOnly',
          biddingDeadlineUtc: null,
          idempotencyKey:
            typeof crypto !== 'undefined' && crypto.randomUUID
              ? crypto.randomUUID()
              : `pub-${Date.now()}`,
          rowVersion: saved.rowVersion,
        },
        { actorUserId, ownerAccountId },
      );

      await shipperIndexedDb.deleteByOfficialLoadId(ownerAccountId, saved.loadId);
      pushToast(
        'success',
        t('loads:editor.toasts.publishedLoad', { number: pubRes.publicLoadNumber }),
      );
      navigate('/loads/active');
    } catch (err) {
      const msg =
        err instanceof ShipperApiError
          ? err.message || t(`common:errors.${err.kind}`)
          : t('common:errors.serverError');
      setValidationError(msg);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteOfficial = async () => {
    if (!officialDetail) return;
    setSaving(true);
    try {
      await shipperLoadsApi.deleteDraft(
        officialDetail.loadId,
        officialDetail.rowVersion,
        { actorUserId, ownerAccountId },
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
      setPayload(pendingLocalPrompt.payload);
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
    unavailableError,
    validationError,
    setValidationError,
    pendingLocalPrompt,
    confirmDeleteOpen,
    setConfirmDeleteOpen,
    pricingMode,
    setPricingMode,
    audience,
    setAudience,
    toasts,
    dismissToast,
    readiness,
    weightUnits,
    cargoCategories,
    vehiclePresets,
    selectedBody,
    updatePayload,
    handleSelectPreset,
    handleSaveOfficial,
    handlePublish,
    handleDeleteOfficial,
    resumePendingLocal,
    discardPendingLocal,
  };
}
