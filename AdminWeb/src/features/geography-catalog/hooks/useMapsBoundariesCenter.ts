import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { geographyApi } from '../api/geographyApi.ts';
import type {
  BoundaryDraftBatchSummaryDto,
  BoundaryDraftDetailDto,
  BoundaryDraftRevisionItemDto,
  BoundaryRevisionHistoryDto,
  CountryDto,
  GeoImportBatchSummaryDto,
  GeoPreferenceRole,
  GeoSourceCoverageRuleDto,
  GeoSourcesOverviewDto,
  GeoTargetScope,
  RegionDto,
  RevisionCompareGeoJsonDto,
} from '../types/geography.types.ts';

export type CenterSubView = 'drafts' | 'revisions' | 'sources';

export type MapsCenterModalState =
  | { kind: 'approve'; unit?: BoundaryDraftRevisionItemDto }
  | { kind: 'reject' }
  | { kind: 'restore'; rev: BoundaryRevisionHistoryDto }
  | null;

interface UseMapsBoundariesCenterParams {
  countries: CountryDto[];
  mapError: (err: unknown) => string;
  onToast: (kind: 'success' | 'error' | 'info', message: string) => void;
  onCatalogMutated: () => Promise<void>;
}

export function useMapsBoundariesCenter({
  countries,
  mapError,
  onToast,
  onCatalogMutated,
}: UseMapsBoundariesCenterParams) {
  const { t } = useTranslation(['geography']);
  const [subView, setSubView] = useState<CenterSubView>('drafts');
  const [countryId, setCountryId] = useState<string>('');
  const [scope, setScope] = useState<GeoTargetScope>('Region_L1');
  const [selectedSourceId, setSelectedSourceId] = useState<string>('');
  const [compareSourceId, setCompareSourceId] = useState<string>('');

  const [overview, setOverview] = useState<GeoSourcesOverviewDto | null>(null);
  const [recentBatches, setRecentBatches] = useState<GeoImportBatchSummaryDto[]>([]);
  const [drafts, setDrafts] = useState<BoundaryDraftBatchSummaryDto[]>([]);
  const [showAllBatches, setShowAllBatches] = useState(false);
  const [regions, setRegions] = useState<RegionDto[]>([]);
  const [selectedDraftId, setSelectedDraftId] = useState<string | null>(null);
  const [detailState, setDetailState] = useState<{ batchId: string; data: BoundaryDraftDetailDto } | null>(null);
  const [selectedRevisionId, setSelectedRevisionId] = useState<string | null>(null);
  const [compareState, setCompareState] = useState<{ revId: string; data: RevisionCompareGeoJsonDto } | null>(null);

  const [fetching, setFetching] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);
  const [actionErr, setActionErr] = useState<string | null>(null);
  const [refreshNonce, setRefreshNonce] = useState(0);
  const [modalState, setModalState] = useState<MapsCenterModalState>(null);

  const activeCountry = useMemo(
    () => countries.find((c) => c.countryId === countryId) ?? countries[0] ?? null,
    [countries, countryId],
  );
  const activeCountryId = activeCountry?.countryId;

  useEffect(() => {
    if (!activeCountryId) return;
    let cancelled = false;
    void Promise.all([
      geographyApi.getSourcesOverview(),
      geographyApi.listBoundaryDrafts({ countryId: activeCountryId }),
      geographyApi.listRegions(activeCountryId),
      geographyApi.getCoverageSummary().catch(() => null),
    ])
      .then(([ov, df, rgs, cov]) => {
        if (cancelled) return;
        setOverview(ov);
        setDrafts(df);
        setRegions(rgs);
        setRecentBatches(cov?.recentBatches ?? []);
        const preferred =
          df.find((b) => b.status === 'ReadyForReview' || b.status === 'PartiallyApproved') ??
          df[0] ??
          null;
        setSelectedDraftId((prev) =>
          prev && df.some((b) => b.batchId === prev) ? prev : (preferred?.batchId ?? null),
        );
      })
      .catch((e) => {
        if (!cancelled) onToast('error', mapError(e));
      });
    return () => { cancelled = true; };
  }, [activeCountryId, refreshNonce, mapError, onToast]);

  const scopeRules = useMemo(
    () => (overview?.coverageRules ?? []).filter((r) => r.countryId === activeCountryId && r.targetScope === scope && r.isActive),
    [overview, activeCountryId, scope],
  );

  const countryBoundarySource = scope === 'Country' && scopeRules.length === 0
    ? overview?.sources.find((item) => item.isActive && item.adapterKey === 'GEOBOUNDARIES_V6' && item.allowsCommercialUse) ?? null
    : null;

  const sourceId = useMemo(() => {
    if (scopeRules.length === 0) return countryBoundarySource?.sourceId ?? '';
    if (scopeRules.some((r) => r.sourceId === selectedSourceId)) return selectedSourceId;
    const preferred =
      scopeRules.find((r) => r.preferenceRole === 'Primary') ??
      scopeRules.find((r) => r.preferenceRole !== 'Blocked') ??
      scopeRules[0];
    return preferred?.sourceId ?? '';
  }, [countryBoundarySource, scopeRules, selectedSourceId]);

  const selectedRule = scopeRules.find((r) => r.sourceId === sourceId) ?? null;
  const canFetchDraft = selectedRule
    ? selectedRule.effectiveAllowsCommercial && selectedRule.preferenceRole !== 'Blocked'
      && selectedRule.preferenceRole !== 'SecondaryCompare'
    : Boolean(countryBoundarySource && countryBoundarySource.sourceId === sourceId);

  useEffect(() => {
    if (!selectedDraftId) return;
    let cancelled = false;
    void geographyApi
      .getBoundaryDraftDetail(selectedDraftId)
      .then((data) => {
        if (cancelled) return;
        setDetailState({ batchId: selectedDraftId, data });
        setSelectedRevisionId(data.revisions[0]?.revisionId ?? null);
      })
      .catch(() => {
        if (!cancelled) setDetailState(null);
      });
    return () => { cancelled = true; };
  }, [selectedDraftId, refreshNonce]);

  const detail = selectedDraftId && detailState?.batchId === selectedDraftId ? detailState.data : null;
  const loadingDetail = Boolean(selectedDraftId && !detail);

  useEffect(() => {
    if (!selectedRevisionId) return;
    const ctrl = new AbortController();
    void geographyApi
      .getRevisionCompareGeoJson(selectedRevisionId, ctrl.signal)
      .then((data) => setCompareState({ revId: selectedRevisionId, data }))
      .catch(() => undefined);
    return () => ctrl.abort();
  }, [selectedRevisionId]);

  const compareData = selectedRevisionId && compareState?.revId === selectedRevisionId ? compareState.data : null;
  const loadingCompare = Boolean(selectedRevisionId && !compareData);

  const handleFetchDraft = async () => {
    if (!activeCountry || !canFetchDraft || !sourceId) return;
    setFetching(true);
    try {
      const res = !selectedRule && countryBoundarySource
        ? await geographyApi.fetchCountryBoundaryDraft({ countryId: activeCountry.countryId, sourceId })
        : await geographyApi.fetchBoundaryDraft({
            countryId: activeCountry.countryId,
            targetScope: scope,
            sourceId,
            compareSourceId: compareSourceId || null,
          });
      onToast('success', t('geography:mapsCenter.fetchSuccess', { count: res.stagedCount }));
      setSelectedDraftId(res.batchId);
      setSubView('drafts');
      setRefreshNonce((n) => n + 1);
    } catch (e) {
      onToast('error', mapError(e));
    } finally {
      setFetching(false);
    }
  };

  const handleConfirmModal = async (reason: string, confirmLegalException: boolean) => {
    if (!modalState) return;
    setActionBusy(true);
    setActionErr(null);
    try {
      if (modalState.kind === 'approve' && selectedDraftId) {
        const count = await geographyApi.approveBoundaryDraft(selectedDraftId, {
          revisionIds: modalState.unit ? [modalState.unit.revisionId] : undefined,
          expectedTargetRowVersion: modalState.unit?.targetRowVersion ?? undefined,
          confirmLegalException,
          reason,
        });
        onToast('success', t('geography:mapsCenter.approveSuccess', { count }));
      } else if (modalState.kind === 'reject' && selectedDraftId) {
        await geographyApi.rejectBoundaryDraft(selectedDraftId, reason);
        onToast('success', t('geography:mapsCenter.rejectSuccess'));
      } else if (modalState.kind === 'restore') {
        await geographyApi.restoreBoundaryRevision(modalState.rev.targetLevel, modalState.rev.targetId, modalState.rev.revisionId, {
          expectedTargetRowVersion: modalState.rev.targetRowVersion,
          reason,
        });
        onToast('success', t('geography:mapsCenter.restoreSuccess'));
      }
      setModalState(null);
      setRefreshNonce((n) => n + 1);
      await onCatalogMutated();
    } catch (e) {
      setActionErr(mapError(e));
    } finally {
      setActionBusy(false);
    }
  };

  const handleChangeRuleRole = async (rule: GeoSourceCoverageRuleDto, role: GeoPreferenceRole) => {
    try {
      await geographyApi.updateCoverageRule(rule.sourceId, rule.ruleId, {
        preferenceRole: role,
        attributionOverride: rule.effectiveAttribution,
        notes: rule.notes,
        isActive: rule.isActive,
      });
      onToast('success', t('geography:mapsCenter.ruleUpdatedSuccess'));
      setRefreshNonce((n) => n + 1);
    } catch (e) {
      onToast('error', mapError(e));
    }
  };

  const actionableDrafts = useMemo(
    () => drafts.filter((d) => d.status === 'ReadyForReview' || d.status === 'PartiallyApproved'),
    [drafts],
  );
  const visibleDrafts = showAllBatches ? drafts : actionableDrafts;

  const formatScopeLabel = (targetScope?: string | null, isEn = false): string => {
    if (targetScope === 'Country') return t('geography:mapsCenter.scopeCountry');
    if (targetScope === 'Region_L1') {
      return isEn
        ? (activeCountry?.primaryRegionLabelEn ?? 'Level 1')
        : (activeCountry?.primaryRegionLabelAr ?? 'المستوى الأول');
    }
    if (targetScope === 'Region_L2') {
      return isEn
        ? (activeCountry?.secondaryRegionLabelEn ?? 'Level 2')
        : (activeCountry?.secondaryRegionLabelAr ?? 'المستوى الثاني');
    }
    return targetScope ?? '—';
  };

  return {
    subView, setSubView, activeCountry, setCountryId, scope, setScope,
    sourceId, setSourceId: setSelectedSourceId, compareSourceId, setCompareSourceId,
    scopeRules, selectedRule, countryBoundarySource, canFetchDraft, overview, recentBatches, drafts, actionableDrafts, visibleDrafts,
    showAllBatches, setShowAllBatches, formatScopeLabel, regions,
    selectedDraftId, setSelectedDraftId, detail, selectedRevisionId, setSelectedRevisionId,
    compareData, fetching, loadingDetail, loadingCompare,
    actionBusy, actionErr, setActionErr, refreshNonce, modalState, setModalState,
    handleFetchDraft, handleConfirmModal, handleChangeRuleRole,
  };
}
