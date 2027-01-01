import { SearchableSelect } from '../../../shared/components/ui/SearchableSelect.tsx';
import { type FormEvent, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { CenteredModal } from '../../../shared/components/ui/CenteredModal.tsx';
import { FormFieldShell } from '../../../shared/components/form/FormFieldShell.tsx';
import { StatusBadge } from '../../../shared/components/ui/StatusBadge.tsx';
import { geographyApi } from '../api/geographyApi.ts';
import { haversineDistanceKm } from '../services/geolocationService.ts';
import type {
  CityDto,
  CustomLocationSuggestionDto,
  DistrictDto,
  LogisticsHubDto,
  RegionDto,
} from '../types/geography.types.ts';

interface MergeCandidateOption {
  id: string;
  label: string;
  lat: number | null;
  lng: number | null;
}

export interface SuggestionResolutionModalProps {
  mode: 'merge' | 'archive' | null;
  suggestion: CustomLocationSuggestionDto | null;
  regionsById?: ReadonlyMap<string, RegionDto>;
  onClose: () => void;
  onResolved: (kind: 'merge' | 'archive') => Promise<void>;
  mapError: (err: unknown) => string;
}

/**
 * Slide-over action panel for Merging a suggestion into an existing verified entity
 * or Archiving a suggestion with an explicit mandatory supervisor reason.
 */
export function SuggestionResolutionModal({
  mode,
  suggestion,
  regionsById,
  onClose,
  onResolved,
  mapError,
}: SuggestionResolutionModalProps) {
  if (!mode || !suggestion) return null;
  return (
    <SuggestionResolutionBody
      key={`${mode}-${suggestion.suggestionId}-${suggestion.rowVersion ?? ''}`}
      mode={mode}
      suggestion={suggestion}
      regionsById={regionsById}
      onClose={onClose}
      onResolved={onResolved}
      mapError={mapError}
    />
  );
}

function SuggestionResolutionBody({
  mode,
  suggestion,
  regionsById,
  onClose,
  onResolved,
  mapError,
}: {
  mode: 'merge' | 'archive';
  suggestion: CustomLocationSuggestionDto;
  regionsById?: ReadonlyMap<string, RegionDto>;
  onClose: () => void;
  onResolved: (kind: 'merge' | 'archive') => Promise<void>;
  mapError: (err: unknown) => string;
}) {
  const { t, i18n } = useTranslation(['geography', 'common']);
  const isEn = i18n.language.startsWith('en');

  const [candidates, setCandidates] = useState<MergeCandidateOption[]>([]);
  const [loadingCandidates, setLoadingCandidates] = useState(mode === 'merge');
  const [scopeCities, setScopeCities] = useState<CityDto[]>([]);
  const [selectedMergeCityId, setSelectedMergeCityId] = useState<string>(suggestion.parentCityId ?? '');
  const [targetEntityId, setTargetEntityId] = useState('');
  const isOrphanDistrictMerge = mode === 'merge' && suggestion.targetLevel === 'District' && !suggestion.parentCityId;
  const [resolutionReason, setResolutionReason] = useState('');
  const [fieldError, setFieldError] = useState<{
    field: 'target' | 'reason';
    message: string;
  } | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (mode !== 'merge') return;
    let active = true;

    const directRegion = regionsById?.get(suggestion.parentRegionId);
    const parentL1Id =
      directRegion && directRegion.adminLevel === 2 && directRegion.parentRegionId
        ? directRegion.parentRegionId
        : null;
    const regionIdsToQuery = parentL1Id
      ? [suggestion.parentRegionId, parentL1Id]
      : [suggestion.parentRegionId];

    // Orphan District merge: fetch ONLY cities in scope first (no N+1 district fan-out).
    if (isOrphanDistrictMerge) {
      void Promise.all(regionIdsToQuery.map((rid) => geographyApi.listCities(rid).catch(() => [])))
        .then((cityLists) => {
          if (!active) return;
          const uniqueCities = new Map<string, CityDto>();
          for (const c of cityLists.flat()) {
            if (!c.isOtherOption && c.isActive && !uniqueCities.has(c.cityId)) {
              uniqueCities.set(c.cityId, c);
            }
          }
          setScopeCities(Array.from(uniqueCities.values()));
          setLoadingCandidates(false);
        });
      return () => { active = false; };
    }

    const load = async (): Promise<MergeCandidateOption[]> => {
      try {
        if (suggestion.targetLevel === 'City') {
          const lists = await Promise.all(
            regionIdsToQuery.map((rid) => geographyApi.listCities(rid).catch(() => [])),
          );
          const seen = new Set<string>();
          return lists
            .flat()
            .filter((c: CityDto) => {
              if (c.isOtherOption || !c.isActive || seen.has(c.cityId)) return false;
              seen.add(c.cityId);
              return true;
            })
            .map((c) => ({
              id: c.cityId,
              label: isEn ? c.nameEn : c.nameAr,
              lat: c.centerLatitude,
              lng: c.centerLongitude,
            }));
        }
        if (suggestion.targetLevel === 'District' && suggestion.parentCityId) {
          const list = await geographyApi.listDistricts(suggestion.parentCityId);
          return list
            .filter((d: DistrictDto) => !d.isOtherOption && d.isActive)
            .map((d) => ({
              id: d.districtId,
              label: isEn ? d.nameEn : d.nameAr,
              lat: d.centerLatitude,
              lng: d.centerLongitude,
            }));
        }
        const lists = await Promise.all(
          regionIdsToQuery.map((rid) => geographyApi.listLogisticsHubs(rid).catch(() => [])),
        );
        const seen = new Set<string>();
        return lists
          .flat()
          .filter((h: LogisticsHubDto) => {
            if (!h.isActive || seen.has(h.hubId)) return false;
            seen.add(h.hubId);
            return true;
          })
          .map((h) => ({
            id: h.hubId,
            label: isEn ? h.nameEn : h.nameAr,
            lat: h.centerLatitude,
            lng: h.centerLongitude,
          }));
      } catch {
        return [];
      }
    };

    void load().then((items) => {
      if (!active) return;
      setCandidates(items);
      setTargetEntityId('');
      setLoadingCandidates(false);
    });

    return () => {
      active = false;
    };
  }, [
    isEn,
    isOrphanDistrictMerge,
    mode,
    regionsById,
    suggestion.parentCityId,
    suggestion.parentRegionId,
    suggestion.targetLevel,
  ]);

  useEffect(() => {
    if (!isOrphanDistrictMerge) return;
    if (!selectedMergeCityId) {
      setCandidates([]);
      setTargetEntityId('');
      return;
    }
    let active = true;
    setLoadingCandidates(true);
    void geographyApi.listDistricts(selectedMergeCityId)
      .then((list) => {
        if (!active) return;
        const mapped = list
          .filter((d: DistrictDto) => !d.isOtherOption && d.isActive)
          .map((d) => ({
            id: d.districtId,
            label: isEn ? d.nameEn : d.nameAr,
            lat: d.centerLatitude,
            lng: d.centerLongitude,
          }));
        setCandidates(mapped);
        setTargetEntityId('');
        setLoadingCandidates(false);
      })
      .catch(() => {
        if (!active) return;
        setCandidates([]);
        setTargetEntityId('');
        setLoadingCandidates(false);
      });
    return () => { active = false; };
  }, [isEn, isOrphanDistrictMerge, selectedMergeCityId]);

  const selectedCandidate = useMemo(
    () => candidates.find((c) => c.id === targetEntityId) ?? null,
    [candidates, targetEntityId],
  );

  const hasSuggestionCoords =
    suggestion.coordBucket === 'GEO' &&
    suggestion.sampleLatitude !== null &&
    suggestion.sampleLatitude !== undefined &&
    suggestion.sampleLongitude !== null &&
    suggestion.sampleLongitude !== undefined;

  const mergeDistanceKm = useMemo(() => {
    if (
      !hasSuggestionCoords ||
      !selectedCandidate ||
      selectedCandidate.lat === null ||
      selectedCandidate.lng === null
    ) {
      return null;
    }
    return haversineDistanceKm(
      suggestion.sampleLatitude!,
      suggestion.sampleLongitude!,
      selectedCandidate.lat,
      selectedCandidate.lng,
    );
  }, [hasSuggestionCoords, selectedCandidate, suggestion.sampleLatitude, suggestion.sampleLongitude]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setServerError(null);
    if (mode === 'merge' && !targetEntityId) {
      setFieldError({
        field: 'target',
        message: t('geography:validation.mergeTargetRequired'),
      });
      return;
    }
    if (!resolutionReason.trim()) {
      setFieldError({
        field: 'reason',
        message: t('geography:validation.resolutionReasonRequired'),
      });
      return;
    }

    setFieldError(null);
    setSubmitting(true);
    try {
      if (mode === 'merge') {
        await geographyApi.mergeSuggestion(suggestion.suggestionId, {
          targetLevel: suggestion.targetLevel,
          targetEntityId,
          resolutionReason: resolutionReason.trim(),
          rowVersion: suggestion.rowVersion ?? null,
        });
      } else {
        await geographyApi.archiveSuggestion(suggestion.suggestionId, {
          resolutionReason: resolutionReason.trim(),
          rowVersion: suggestion.rowVersion ?? null,
        });
      }
      await onResolved(mode);
    } catch (err) {
      setServerError(mapError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <CenteredModal
      open={true}
      size="lg"
      title={
        mode === 'merge'
          ? t('geography:drawer.mergeSuggestionTitle', {
              name: suggestion.enteredName,
            })
          : t('geography:drawer.archiveSuggestionTitle', {
              name: suggestion.enteredName,
            })
      }
      closeAriaLabel={t('geography:drawer.closeAria')}
      onClose={onClose}
      footer={
        <div className="flex items-center justify-end gap-2.5">
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="inline-flex min-h-[42px] cursor-pointer items-center justify-center rounded-[12px] border border-line bg-surface px-4 text-[14px] font-semibold text-ink hover:border-ink-faint"
          >
            {t('common:actions.cancel')}
          </button>
          <button
            type="submit"
            form="suggestion-resolution-form"
            disabled={submitting || (mode === 'merge' && loadingCandidates)}
            className="inline-flex min-h-[42px] cursor-pointer items-center justify-center rounded-[12px] bg-primary px-5 text-[14px] font-bold text-on-accent hover:bg-primary-hover disabled:opacity-60"
          >
            {mode === 'merge'
              ? t('geography:actions.confirmMerge')
              : t('geography:actions.confirmArchive')}
          </button>
        </div>
      }
    >
      <form
        id="suggestion-resolution-form"
        noValidate
        onSubmit={(e) => void handleSubmit(e)}
        className="space-y-4"
      >
        {serverError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-[12px] border border-danger-border bg-danger-soft p-3 text-[13px] font-semibold text-danger-strong"
          >
            <AppIcon name="alertTriangle" size="sm" className="mt-0.5 shrink-0" />
            <span>{serverError}</span>
          </div>
        )}

        <div className="rounded-[12px] border border-line-subtle bg-surface-subtle p-3.5 text-[13px] font-medium text-ink-body">
          {mode === 'merge'
            ? t('geography:drawer.mergeHint')
            : t('geography:drawer.archiveHint')}
        </div>

        {mode === 'merge' && (
          <>
            {isOrphanDistrictMerge && (
              <FormFieldShell
                id="sugg-merge-parent-city"
                label={t('geography:fields.parentCityRequiredForDistrict')}
              >
                <SearchableSelect
                  id="sugg-merge-parent-city"
                  name="mergeParentCityId"
                  value={selectedMergeCityId}
                  onValueChange={(value) => {
                    setFieldError(null);
                    setSelectedMergeCityId(value);
                  }}
                  className="admin-input px-3 text-[14px]"
                >
                  <option value="">{t('geography:fields.selectCityFirst')}</option>
                  {scopeCities.map((c) => (
                    <option key={c.cityId} value={c.cityId}>
                      {isEn ? c.nameEn : c.nameAr}
                    </option>
                  ))}
                </SearchableSelect>
              </FormFieldShell>
            )}

            <FormFieldShell
              id="sugg-merge-target"
              label={t('geography:fields.mergeTarget')}
              error={fieldError?.field === 'target' ? fieldError.message : null}
            >
              <SearchableSelect
                id="sugg-merge-target"
                name="mergeTargetId"
                emptyPrompt={t('geography:fields.selectMergeTarget')}
                disabled={loadingCandidates || (isOrphanDistrictMerge && !selectedMergeCityId)}
                value={targetEntityId}
                onFocus={() => setFieldError(null)}
                onValueChange={(value) => {
                  setFieldError(null);
                  setTargetEntityId(value);
                }}
                className="admin-input px-3 text-[14px]"
              >
                {candidates.length === 0
                  ? [
                      <option key="__empty" value="">
                        {isOrphanDistrictMerge && !selectedMergeCityId
                          ? t('geography:fields.selectCityFirst')
                          : t('geography:fields.noMergeCandidates')}
                      </option>,
                    ]
                  : [
                      <option key="__prompt" value="">
                        {t('geography:fields.selectMergeTarget')}
                      </option>,
                      ...candidates.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.label}
                        </option>
                      )),
                    ]}
              </SearchableSelect>
            </FormFieldShell>

            {(hasSuggestionCoords || selectedCandidate) && (
              <div className="space-y-2 rounded-[12px] border border-line-subtle bg-surface-subtle p-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
                  <span className="font-semibold text-ink-secondary">
                    {t('geography:drawer.suggestionCoordsLabel')}:
                  </span>
                  <span dir="ltr" className="font-mono text-ink tabular-nums">
                    {hasSuggestionCoords
                      ? `${suggestion.sampleLatitude!.toFixed(4)}, ${suggestion.sampleLongitude!.toFixed(4)}`
                      : t('geography:badges.noCoords')}
                  </span>
                </div>

                {selectedCandidate && (
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
                    <span className="font-semibold text-ink-secondary">
                      {t('geography:drawer.mergeTargetCoordsLabel')}:
                    </span>
                    <span dir="ltr" className="font-mono text-ink tabular-nums">
                      {selectedCandidate.lat !== null && selectedCandidate.lng !== null
                        ? `${selectedCandidate.lat.toFixed(4)}, ${selectedCandidate.lng.toFixed(4)}`
                        : t('geography:badges.noCoords')}
                    </span>
                  </div>
                )}

                {mergeDistanceKm !== null && (
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <StatusBadge
                      label={t('geography:drawer.mergeDistanceKm', {
                        km: mergeDistanceKm < 1 ? mergeDistanceKm.toFixed(2) : Math.round(mergeDistanceKm),
                      })}
                      tone={mergeDistanceKm > 25 ? 'warning' : 'success'}
                    />
                    {mergeDistanceKm > 25 && (
                      <span className="text-[11.5px] font-semibold text-notice-strong">
                        {t('geography:drawer.mergeDistanceWarning')}
                      </span>
                    )}
                  </div>
                )}
              </div>
            )}
          </>
        )}

        <FormFieldShell
          id="sugg-resolution-reason"
          label={t('geography:fields.resolutionReason')}
          error={fieldError?.field === 'reason' ? fieldError.message : null}
        >
          <textarea
            id="sugg-resolution-reason"
            name="resolutionReason"
            rows={3}
            value={resolutionReason}
            placeholder={t('geography:drawer.reasonPlaceholder')}
            onFocus={() => setFieldError(null)}
            onChange={(e) => {
              setFieldError(null);
              setResolutionReason(e.target.value);
            }}
            className="admin-input min-h-[88px] px-3 py-2 text-[14px]"
          />
        </FormFieldShell>
      </form>
    </CenteredModal>
  );
}
