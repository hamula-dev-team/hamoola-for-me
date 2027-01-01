import {
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { AdminShell } from '../../../shared/components/layout/AdminShell.tsx';
import { ConfirmDialog } from '../../../shared/components/ui/ConfirmDialog.tsx';
import {
  FilterChips,
  type FilterChipOption,
} from '../../../shared/components/ui/FilterChips.tsx';
import { KpiCard } from '../../../shared/components/ui/KpiCard.tsx';
import { ToastBanner } from '../../../shared/components/ui/ToastBanner.tsx';
import { useToastNotifications } from '../../../shared/hooks/useToastNotifications.ts';
import { useAdminQueueLiveSync } from '../../../shared/hooks/useAdminQueueLiveSync.ts';
import { CatalogApiError } from '../../../shared/api/httpClient.ts';
import {
  cargoCatalogsApi,
} from '../api/cargoCatalogsApi.ts';
import { CargoCategoryDrawer } from '../components/CargoCategoryDrawer.tsx';
import { CargoCatalogsTable } from '../components/CargoCatalogsTable.tsx';
import { CargoItemSuggestionsPanel } from '../components/CargoItemSuggestionsPanel.tsx';
import { CargoItemTypeDrawer } from '../components/CargoItemTypeDrawer.tsx';
import { CargoItemTypesTable } from '../components/CargoItemTypesTable.tsx';
import { DocumentRequirementRulesPanel } from '../components/DocumentRequirementRulesPanel.tsx';
import { MeasurementUnitDrawer } from '../components/MeasurementUnitDrawer.tsx';
import { PackagingDocumentDrawer } from '../components/PackagingDocumentDrawer.tsx';
import {
  type AnyCatalogRow,
  type CargoCategoryDto,
  type CargoCategoryFormInput,
  type CargoItemSuggestionDto,
  type CargoItemTypeDto,
  type CargoItemTypeFormInput,
  type CargoSuggestionReviewAction,
  type CargoTabKey,
  type CatalogVersionsMap,
  type DocumentTypeDto,
  type MeasurementUnitDto,
  type MeasurementUnitFormInput,
  type PackagingOrDocumentFormInput,
  type PackagingUnitDto,
  getCatalogRowId,
  isRowProtected,
} from '../types/cargoCatalogs.types.ts';

import {
  filterAndSortSuggestions,
  type SuggestionStatusFilter,
} from '../utils/cargoSuggestionsFilter.ts';

type FilterKind =
  | 'all'
  | 'individual'
  | 'commercialOnly'
  | 'active'
  | 'inactive'
  | 'weight'
  | 'volume'
  | 'photoRequired'
  | 'hazardous'
  | 'specialHandling'
  | SuggestionStatusFilter;

const TAB_ORDER: CargoTabKey[] = [
  'cargo',
  'itemTypes',
  'suggestions',
  'units',
  'packaging',
  'documents',
];

const VERSION_KEY_FOR_TAB: Record<CargoTabKey, keyof CatalogVersionsMap> = {
  cargo: 'cargoCategories',
  itemTypes: 'cargoItemTypes',
  suggestions: 'cargoItemTypes',
  units: 'measurementUnits',
  packaging: 'packagingUnits',
  documents: 'documentTypes',
};

/**
 * Screen 1.2: Cargo, Units & Documents Catalog Management.
 * Implements all 5 required screen states (Default, Create, Edit/Toggle/Protected,
 * Filtering/Tabs/Drag-Drop, Edge/Feedback) with zero hardcoded fake data.
 */
export function CargoCatalogsPage() {
  const { t, i18n } = useTranslation(['catalogs', 'common']);
  const isEn = i18n.language.startsWith('en');

  const [searchParams, setSearchParams] = useSearchParams();
  const initialTabParam = searchParams.get('tab') as CargoTabKey | null;
  const resolvedInitialTab: CargoTabKey =
    initialTabParam && TAB_ORDER.includes(initialTabParam) ? initialTabParam : 'cargo';
  const [activeTab, setActiveTabState] = useState<CargoTabKey>(resolvedInitialTab);
  const setActiveTab = useCallback(
    (tab: CargoTabKey) => {
      setActiveTabState(tab);
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          next.set('tab', tab);
          return next;
        },
        { replace: true },
      );
    },
    [setSearchParams],
  );
  useEffect(() => {
    const param = searchParams.get('tab') as CargoTabKey | null;
    if (param && TAB_ORDER.includes(param) && param !== activeTab) {
      setActiveTabState(param);
    }
  }, [activeTab, searchParams]);
  const [filter, setFilter] = useState<FilterKind>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const deferredSearch = useDeferredValue(searchQuery);

  const [versions, setVersions] = useState<CatalogVersionsMap>({});
  const [cargoItems, setCargoItems] = useState<CargoCategoryDto[]>([]);
  const [itemTypes, setItemTypes] = useState<CargoItemTypeDto[]>([]);
  const [suggestions, setSuggestions] = useState<CargoItemSuggestionDto[]>([]);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('all');
  const [itemTypeModalOpen, setItemTypeModalOpen] = useState(false);
  const [editingItemType, setEditingItemType] = useState<CargoItemTypeDto | null>(null);
  const [approvingSuggestion, setApprovingSuggestion] = useState<CargoItemSuggestionDto | null>(null);
  const [unitItems, setUnitItems] = useState<MeasurementUnitDto[]>([]);
  const [packagingItems, setPackagingItems] = useState<PackagingUnitDto[]>([]);
  const [documentItems, setDocumentItems] = useState<DocumentTypeDto[]>([]);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [apiUnavailable, setApiUnavailable] = useState(false);
  const [docRulesCount, setDocRulesCount] = useState({ active: 0, total: 0 });

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<AnyCatalogRow | null>(null);
  const [drawerDirty, setDrawerDirty] = useState(false);
  const [suggestionEditing, setSuggestionEditing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [drawerServerError, setDrawerServerError] = useState<string | null>(
    null,
  );

  const [pendingTabSwitch, setPendingTabSwitch] = useState<CargoTabKey | null>(
    null,
  );
  const [pendingCloseDrawer, setPendingCloseDrawer] = useState(false);
  const [confirmToggleRow, setConfirmToggleRow] =
    useState<AnyCatalogRow | null>(null);

  const { toasts, pushToast, dismissToast, pauseToast, resumeToast } =
    useToastNotifications();

  const mapApiErrorMessage = useCallback(
    (err: unknown): string => {
      if (err instanceof CatalogApiError) {
        if (err.kind === 'apiUnavailable') {
          return t('common:errors.network.apiUnavailable');
        }
        if (err.kind === 'conflict') {
          return t('common:errors.http.conflict');
        }
        if (err.kind === 'forbidden') {
          return t('common:errors.http.forbidden');
        }
        if (err.kind === 'unauthorized') {
          return t('common:errors.http.unauthorized');
        }
        if (err.kind === 'validation' && err.message) {
          return err.message;
        }
        return t('common:errors.http.serverError');
      }
      return t('common:errors.unknown');
    },
    [t],
  );

  const fetchAllCatalogs = useCallback(async () => {
    try {
      const [ver, cargo, items, suggs, units, packaging, docs] = await Promise.all([
        cargoCatalogsApi.getVersions(),
        cargoCatalogsApi.listCargoCategories(),
        cargoCatalogsApi.listCargoItemTypes(),
        cargoCatalogsApi.listCargoItemSuggestions(),
        cargoCatalogsApi.listMeasurementUnits(),
        cargoCatalogsApi.listPackagingUnits(),
        cargoCatalogsApi.listDocumentTypes(),
      ]);
      setVersions(ver);
      setCargoItems(cargo);
      setItemTypes(items);
      setSuggestions(suggs);
      setUnitItems(units);
      setPackagingItems(packaging);
      setDocumentItems(docs);
      setApiUnavailable(false);
    } catch (err) {
      if (err instanceof CatalogApiError && err.kind === 'apiUnavailable') {
        setApiUnavailable(true);
      } else {
        pushToast('error', mapApiErrorMessage(err));
      }
    } finally {
      setLoading(false);
    }
  }, [mapApiErrorMessage, pushToast]);

  const loadAllCatalogs = useCallback(async () => {
    setRefreshing(true);
    try {
      await fetchAllCatalogs();
    } finally {
      setRefreshing(false);
    }
  }, [fetchAllCatalogs]);

  const refreshSuggestionsOnly = useCallback(async (opts?: { silent?: boolean }) => {
    const silent = opts?.silent ?? false;
    if (!silent) setRefreshing(true);
    try {
      const suggs = await cargoCatalogsApi.listCargoItemSuggestions();
      setSuggestions(suggs);
    } catch (err) {
      if (!silent) pushToast('error', mapApiErrorMessage(err));
    } finally {
      if (!silent) setRefreshing(false);
    }
  }, [mapApiErrorMessage, pushToast]);

  const refreshSuggestionsSilent = useCallback(async () => {
    await refreshSuggestionsOnly({ silent: true });
  }, [refreshSuggestionsOnly]);

  const {
    hasPendingUpdate: hasPendingSuggestionUpdate,
    applyPendingUpdate: applyPendingSuggestionUpdate,
  } = useAdminQueueLiveSync({
    topics: ['cargo_suggestions'],
    onRefresh: refreshSuggestionsSilent,
    isEditing: suggestionEditing || itemTypeModalOpen || drawerOpen,
    language: i18n.language,
  });

  const handleRulesCountChange = useCallback((active: number, total: number) => {
    setDocRulesCount({ active, total });
  }, []);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const [ver, cargo, items, suggs, units, packaging, docs] = await Promise.all([
          cargoCatalogsApi.getVersions(),
          cargoCatalogsApi.listCargoCategories(),
          cargoCatalogsApi.listCargoItemTypes(),
          cargoCatalogsApi.listCargoItemSuggestions(),
          cargoCatalogsApi.listMeasurementUnits(),
          cargoCatalogsApi.listPackagingUnits(),
          cargoCatalogsApi.listDocumentTypes(),
        ]);
        if (!active) return;
        setVersions(ver);
        setCargoItems(cargo);
        setItemTypes(items);
        setSuggestions(suggs);
        setUnitItems(units);
        setPackagingItems(packaging);
        setDocumentItems(docs);
        setApiUnavailable(false);
      } catch (err) {
        if (!active) return;
        if (err instanceof CatalogApiError && err.kind === 'apiUnavailable') {
          setApiUnavailable(true);
        } else {
          pushToast('error', mapApiErrorMessage(err));
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [mapApiErrorMessage, pushToast]);

  const activeRows: AnyCatalogRow[] = useMemo(() => {
    switch (activeTab) {
      case 'cargo':
        return cargoItems;
      case 'units':
        return unitItems;
      case 'packaging':
        return packagingItems;
      case 'documents':
        return documentItems;
      case 'itemTypes':
      case 'suggestions':
        return [];
    }
  }, [activeTab, cargoItems, unitItems, packagingItems, documentItems]);

  const filteredItemTypes = useMemo(() => {
    const q = deferredSearch.trim().toLowerCase();
    return itemTypes.filter((item) => {
      if (selectedCategoryId !== 'all' && item.cargoCategoryId !== selectedCategoryId) {
        return false;
      }
      if (q) {
        const hay = `${item.nameAr} ${item.nameEn} ${item.code} ${item.hsCodePrefix ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (filter === 'individual') return item.visibleToIndividualShipper;
      if (filter === 'commercialOnly') return !item.visibleToIndividualShipper && item.visibleToCommercialShipper;
      if (filter === 'active') return item.isActive;
      if (filter === 'inactive') return !item.isActive;
      if (filter === 'hazardous') return item.isRestrictedOrHazardous;
      if (filter === 'specialHandling') return item.requiresSpecialHandlingNotice;
      return true;
    });
  }, [deferredSearch, filter, itemTypes, selectedCategoryId]);

  const filteredSuggestions = useMemo(() => {
    const statusFilter: SuggestionStatusFilter =
      filter === 'Pending' ||
      filter === 'NeedsClarification' ||
      filter === 'ReferredToSafety' ||
      filter === 'Approved' ||
      filter === 'MatchedExisting' ||
      filter === 'Rejected' ||
      filter === 'Withdrawn' ||
      filter === 'activeQueue'
        ? filter
        : 'activeQueue';
    return filterAndSortSuggestions(
      suggestions,
      cargoItems,
      statusFilter,
      deferredSearch,
    );
  }, [cargoItems, deferredSearch, filter, suggestions]);

  const pendingSuggestionsCount = useMemo(
    () =>
      suggestions.filter(
        (s) =>
          s.status === 'Pending' ||
          s.status === 'NeedsClarification' ||
          s.status === 'ReferredToSafety',
      ).length,
    [suggestions],
  );

  const filteredRows = useMemo(() => {
    const q = deferredSearch.trim().toLowerCase();
    return activeRows.filter((row) => {
      if (q) {
        const hay = `${row.nameAr} ${row.nameEn} ${row.code}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }

      if (filter === 'individual') return row.visibleToIndividualShipper;
      if (filter === 'commercialOnly') return !row.visibleToIndividualShipper;
      if (filter === 'active') return row.isActive;
      if (filter === 'inactive') return !row.isActive;
      if (filter === 'weight' && activeTab === 'units') {
        return (row as MeasurementUnitDto).unitCategory === 'Weight';
      }
      if (filter === 'volume' && activeTab === 'units') {
        return (row as MeasurementUnitDto).unitCategory === 'Volume';
      }
      if (filter === 'photoRequired' && activeTab === 'cargo') {
        return (row as CargoCategoryDto).isPhotoRequired;
      }
      if (filter === 'hazardous' && activeTab === 'cargo') {
        return (row as CargoCategoryDto).isRestrictedOrHazardous;
      }
      return true;
    });
  }, [activeRows, activeTab, deferredSearch, filter]);

  const filterOptions: Array<FilterChipOption<FilterKind>> = useMemo(() => {
    const common: Array<FilterChipOption<FilterKind>> = [
      { value: 'all', label: t('catalogs:filters.all'), count: activeRows.length },
      {
        value: 'individual',
        label: t('catalogs:filters.individual'),
        count: activeRows.filter((r) => r.visibleToIndividualShipper).length,
      },
      {
        value: 'commercialOnly',
        label: t('catalogs:filters.commercialOnly'),
        count: activeRows.filter((r) => !r.visibleToIndividualShipper).length,
      },
      {
        value: 'active',
        label: t('catalogs:filters.active'),
        count: activeRows.filter((r) => r.isActive).length,
      },
      {
        value: 'inactive',
        label: t('catalogs:filters.inactive'),
        count: activeRows.filter((r) => !r.isActive).length,
      },
    ];

    if (activeTab === 'units') {
      return [
        common[0],
        {
          value: 'weight',
          label: t('catalogs:filters.weight'),
          count: unitItems.filter((u) => u.unitCategory === 'Weight').length,
        },
        {
          value: 'volume',
          label: t('catalogs:filters.volume'),
          count: unitItems.filter((u) => u.unitCategory === 'Volume').length,
        },
        common[1],
        common[3],
      ];
    }

    if (activeTab === 'cargo') {
      return [
        ...common,
        {
          value: 'photoRequired',
          label: t('catalogs:filters.photoRequired'),
          count: cargoItems.filter((c) => c.isPhotoRequired).length,
        },
        {
          value: 'hazardous',
          label: t('catalogs:filters.hazardous'),
          count: cargoItems.filter((c) => c.isRestrictedOrHazardous).length,
        },
      ];
    }

    if (activeTab === 'itemTypes') {
      return [
        { value: 'all', label: t('catalogs:filters.all'), count: itemTypes.length },
        {
          value: 'individual',
          label: t('catalogs:filters.individual'),
          count: itemTypes.filter((i) => i.visibleToIndividualShipper).length,
        },
        {
          value: 'commercialOnly',
          label: t('catalogs:filters.commercialOnly'),
          count: itemTypes.filter((i) => !i.visibleToIndividualShipper && i.visibleToCommercialShipper).length,
        },
        {
          value: 'active',
          label: t('catalogs:filters.active'),
          count: itemTypes.filter((i) => i.isActive).length,
        },
        {
          value: 'inactive',
          label: t('catalogs:filters.inactive'),
          count: itemTypes.filter((i) => !i.isActive).length,
        },
        {
          value: 'specialHandling',
          label: t('catalogs:filters.specialHandling'),
          count: itemTypes.filter((i) => i.requiresSpecialHandlingNotice).length,
        },
        {
          value: 'hazardous',
          label: t('catalogs:filters.hazardous'),
          count: itemTypes.filter((i) => i.isRestrictedOrHazardous).length,
        },
      ];
    }

    if (activeTab === 'suggestions') {
      return [
        {
          value: 'activeQueue',
          label: t('catalogs:suggestions.activeQueueFilter'),
          count: suggestions.filter(
            (s) => s.status !== 'Rejected' && s.status !== 'Withdrawn',
          ).length,
        },
        {
          value: 'Pending',
          label: t('catalogs:suggestions.status.Pending'),
          count: suggestions.filter((s) => s.status === 'Pending').length,
        },
        {
          value: 'NeedsClarification',
          label: t('catalogs:suggestions.status.NeedsClarification'),
          count: suggestions.filter((s) => s.status === 'NeedsClarification').length,
        },
        {
          value: 'ReferredToSafety',
          label: t('catalogs:suggestions.status.ReferredToSafety'),
          count: suggestions.filter((s) => s.status === 'ReferredToSafety').length,
        },
        {
          value: 'Approved',
          label: t('catalogs:suggestions.status.Approved'),
          count: suggestions.filter((s) => s.status === 'Approved').length,
        },
        {
          value: 'MatchedExisting',
          label: t('catalogs:suggestions.status.MatchedExisting'),
          count: suggestions.filter((s) => s.status === 'MatchedExisting').length,
        },
        {
          value: 'Rejected',
          label: t('catalogs:suggestions.status.Rejected'),
          count: suggestions.filter((s) => s.status === 'Rejected').length,
        },
        {
          value: 'Withdrawn',
          label: t('catalogs:suggestions.status.Withdrawn'),
          count: suggestions.filter((s) => s.status === 'Withdrawn').length,
        },
      ];
    }

    return common;
  }, [activeRows, activeTab, cargoItems, itemTypes, suggestions, t, unitItems]);

  const nextSortOrder = useMemo(() => {
    if (activeRows.length === 0) return 1;
    return Math.max(...activeRows.map((r) => r.sortOrder)) + 1;
  }, [activeRows]);

  const syncVersionForTab = versions[VERSION_KEY_FOR_TAB[activeTab]];
  const syncVersionLabel =
    typeof syncVersionForTab === 'number'
      ? `${t('catalogs:syncLabel')}: v${syncVersionForTab}`
      : undefined;

  const toggleKpiFilter = (target: FilterKind) => {
    setFilter((prev) => (prev === target ? 'all' : target));
  };

  const applyTabChange = (nextTab: CargoTabKey) => {
    setDrawerOpen(false);
    setEditingItem(null);
    setDrawerDirty(false);
    setDrawerServerError(null);
    setFilter('all');
    setSearchQuery('');
    setActiveTab(nextTab);
    if (nextTab === 'suggestions') {
      void refreshSuggestionsOnly();
    }
  };

  const handleTabClick = (nextTab: CargoTabKey) => {
    if (nextTab === activeTab) return;
    if (drawerOpen && drawerDirty) {
      setPendingTabSwitch(nextTab);
      return;
    }
    applyTabChange(nextTab);
  };

  const handleRequestCloseDrawer = () => {
    if (drawerDirty) {
      setPendingCloseDrawer(true);
      return;
    }
    setDrawerOpen(false);
    setEditingItem(null);
    setDrawerServerError(null);
  };

  const handleOpenCreate = () => {
    if (activeTab === 'itemTypes') {
      setEditingItemType(null);
      setApprovingSuggestion(null);
      setDrawerServerError(null);
      setItemTypeModalOpen(true);
      return;
    }
    if (activeTab === 'suggestions') {
      return;
    }
    setEditingItem(null);
    setDrawerServerError(null);
    setDrawerOpen(true);
  };

  const handleItemTypeSubmit = async (payload: CargoItemTypeFormInput) => {
    setSubmitting(true);
    setDrawerServerError(null);
    try {
      const label = isEn ? payload.nameEn : payload.nameAr;
      if (approvingSuggestion) {
        await cargoCatalogsApi.reviewCargoItemSuggestion(
          approvingSuggestion.suggestionId,
          {
            action: 'Approve',
            newItemType: {
              ...payload,
              hsCodePrefix: payload.hsCodePrefix.trim() || null,
              advisoryNotesAr: payload.advisoryNotesAr.trim() || null,
              advisoryNotesEn: payload.advisoryNotesEn.trim() || null,
              rowVersion: null,
            },
            rowVersion: approvingSuggestion.rowVersion,
          },
        );
        pushToast('success', t('catalogs:toasts.created', { name: label }));
      } else if (editingItemType) {
        await cargoCatalogsApi.updateCargoItemType(
          editingItemType.cargoItemTypeId,
          payload,
          editingItemType.rowVersion,
        );
        pushToast('success', t('catalogs:toasts.updated', { name: label }));
      } else {
        await cargoCatalogsApi.createCargoItemType(payload);
        pushToast('success', t('catalogs:toasts.created', { name: label }));
      }
      setDrawerDirty(false);
      setItemTypeModalOpen(false);
      setEditingItemType(null);
      setApprovingSuggestion(null);
      await loadAllCatalogs();
    } catch (err) {
      setDrawerServerError(mapApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleItemTypeActive = async (item: CargoItemTypeDto) => {
    try {
      await cargoCatalogsApi.toggleActive(
        'itemTypes',
        item.cargoItemTypeId,
        !item.isActive,
        item.rowVersion,
      );
      pushToast(
        'success',
        t(
          !item.isActive
            ? 'catalogs:toasts.toggledActive'
            : 'catalogs:toasts.toggledInactive',
          { name: isEn ? item.nameEn : item.nameAr },
        ),
      );
      await loadAllCatalogs();
    } catch (err) {
      pushToast('error', mapApiErrorMessage(err));
    }
  };

  const handleSuggestionReviewAction = async (
    suggestion: CargoItemSuggestionDto,
    action: Exclude<CargoSuggestionReviewAction, 'Approve'>,
    options?: {
      matchedItemTypeId?: string;
      adminNote?: string;
      internalNote?: string;
      newCargoCategoryId?: string;
    },
  ) => {
    try {
      await cargoCatalogsApi.reviewCargoItemSuggestion(suggestion.suggestionId, {
        action,
        matchedItemTypeId: options?.matchedItemTypeId ?? null,
        adminNote: options?.adminNote ?? null,
        internalNote: options?.internalNote ?? null,
        newCargoCategoryId: options?.newCargoCategoryId ?? null,
        rowVersion: suggestion.rowVersion,
      });
      pushToast('success', t('catalogs:toasts.updated', { name: suggestion.proposedName }));
      await loadAllCatalogs();
    } catch (err) {
      pushToast('error', mapApiErrorMessage(err));
    }
  };

  const handleOpenEdit = (row: AnyCatalogRow) => {
    setEditingItem(row);
    setDrawerServerError(null);
    setDrawerOpen(true);
  };

  const getRowDisplayName = (row: AnyCatalogRow) =>
    isEn ? row.nameEn : row.nameAr;

  const canDeactivateRow = (row: AnyCatalogRow): string | null => {
    if (isRowProtected(activeTab, row)) {
      return t('catalogs:validation.protectedRowLocked');
    }
    if (row.visibleToIndividualShipper && row.isActive) {
      const remainingIndividual = activeRows.filter(
        (r) =>
          getCatalogRowId(activeTab, r) !== getCatalogRowId(activeTab, row) &&
          r.isActive &&
          r.visibleToIndividualShipper,
      );
      if (remainingIndividual.length === 0) {
        return t('catalogs:validation.lastIndividualProtected');
      }
    }
    return null;
  };

  const executeToggleActive = async (row: AnyCatalogRow) => {
    if (activeTab === 'suggestions') return;
    const id = getCatalogRowId(activeTab, row);
    const nextActive = !row.isActive;
    try {
      await cargoCatalogsApi.toggleActive(activeTab, id, nextActive, row.rowVersion);
      pushToast(
        'success',
        t(
          nextActive
            ? 'catalogs:toasts.toggledActive'
            : 'catalogs:toasts.toggledInactive',
          { name: getRowDisplayName(row) },
        ),
      );
      setConfirmToggleRow(null);
      await loadAllCatalogs();
    } catch (err) {
      setConfirmToggleRow(null);
      pushToast('error', mapApiErrorMessage(err));
    }
  };

  const [docTypeImpactWarning, setDocTypeImpactWarning] = useState<string | null>(null);
  const [docTypeImpactLoading, setDocTypeImpactLoading] = useState(false);
  const docImpactReqRef = useRef<{ id: number; controller: AbortController | null }>({
    id: 0,
    controller: null,
  });

  const resetDocTypeImpactCheck = useCallback(() => {
    docImpactReqRef.current.id += 1;
    docImpactReqRef.current.controller?.abort();
    docImpactReqRef.current.controller = null;
    setDocTypeImpactLoading(false);
    setDocTypeImpactWarning(null);
  }, []);

  useEffect(() => {
    return () => {
      docImpactReqRef.current.id += 1;
      docImpactReqRef.current.controller?.abort();
      docImpactReqRef.current.controller = null;
    };
  }, []);

  const handleRequestToggle = (row: AnyCatalogRow) => {
    if (row.isActive) {
      const blockMessage = canDeactivateRow(row);
      if (blockMessage) {
        pushToast('error', blockMessage);
        return;
      }
      resetDocTypeImpactCheck();
      setConfirmToggleRow(row);
      if (activeTab === 'documents') {
        const docRow = row as DocumentTypeDto;
        const controller = new AbortController();
        const requestId = docImpactReqRef.current.id + 1;
        docImpactReqRef.current = { id: requestId, controller };
        setDocTypeImpactLoading(true);
        void cargoCatalogsApi
          .getDocumentTypeRuleImpact(docRow.documentTypeId, controller.signal)
          .then((impact) => {
            if (docImpactReqRef.current.id !== requestId || controller.signal.aborted) {
              return;
            }
            if (impact.activeRulesCount > 0) {
              const details = impact.rules
                .map((r) => `${t(`catalogs:docRules.triggers.${r.triggerKind}`)} / ${t(`catalogs:docRules.stages.${r.requirementStage}`)}`)
                .join(' • ');
              setDocTypeImpactWarning(
                t('catalogs:docRules.deactivateDocWithRulesWarning', {
                  count: impact.activeRulesCount,
                  details,
                }),
              );
            }
          })
          .catch(() => {
            if (docImpactReqRef.current.id !== requestId || controller.signal.aborted) {
              return;
            }
            if ((docRow.activeRulesCount ?? 0) > 0) {
              setDocTypeImpactWarning(
                t('catalogs:docRules.deactivateDocWithRulesWarning', {
                  count: docRow.activeRulesCount,
                  details: docRow.code,
                }),
              );
            }
          })
          .finally(() => {
            if (docImpactReqRef.current.id === requestId && !controller.signal.aborted) {
              docImpactReqRef.current.controller = null;
              setDocTypeImpactLoading(false);
            }
          });
      }
      return;
    }
    void executeToggleActive(row);
  };

  const handleReorderIds = async (orderedIds: string[]) => {
    if (activeTab === 'suggestions') return;
    try {
      await cargoCatalogsApi.reorder(activeTab, orderedIds);
      pushToast('success', t('catalogs:toasts.reordered'));
      await loadAllCatalogs();
    } catch (err) {
      pushToast('error', mapApiErrorMessage(err));
    }
  };

  const handleCargoSubmit = async (payload: CargoCategoryFormInput) => {
    setSubmitting(true);
    setDrawerServerError(null);
    try {
      const label = isEn ? payload.nameEn : payload.nameAr;
      if (editingItem) {
        await cargoCatalogsApi.updateCargoCategory(
          (editingItem as CargoCategoryDto).cargoCategoryId,
          payload,
          editingItem.rowVersion,
        );
        pushToast('success', t('catalogs:toasts.updated', { name: label }));
      } else {
        await cargoCatalogsApi.createCargoCategory(payload);
        pushToast('success', t('catalogs:toasts.created', { name: label }));
      }
      setDrawerDirty(false);
      setDrawerOpen(false);
      setEditingItem(null);
      await loadAllCatalogs();
    } catch (err) {
      setDrawerServerError(mapApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleUnitSubmit = async (payload: MeasurementUnitFormInput) => {
    setSubmitting(true);
    setDrawerServerError(null);
    try {
      const label = isEn ? payload.nameEn : payload.nameAr;
      if (editingItem) {
        await cargoCatalogsApi.updateMeasurementUnit(
          (editingItem as MeasurementUnitDto).unitId,
          payload,
          editingItem.rowVersion,
        );
        pushToast('success', t('catalogs:toasts.updated', { name: label }));
      } else {
        await cargoCatalogsApi.createMeasurementUnit(payload);
        pushToast('success', t('catalogs:toasts.created', { name: label }));
      }
      setDrawerDirty(false);
      setDrawerOpen(false);
      setEditingItem(null);
      await loadAllCatalogs();
    } catch (err) {
      setDrawerServerError(mapApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handlePackagingOrDocSubmit = async (
    payload: PackagingOrDocumentFormInput,
  ) => {
    setSubmitting(true);
    setDrawerServerError(null);
    try {
      const label = isEn ? payload.nameEn : payload.nameAr;
      if (activeTab === 'packaging') {
        if (editingItem) {
          await cargoCatalogsApi.updatePackagingUnit(
            (editingItem as PackagingUnitDto).packagingUnitId,
            payload,
            editingItem.rowVersion,
          );
          pushToast('success', t('catalogs:toasts.updated', { name: label }));
        } else {
          await cargoCatalogsApi.createPackagingUnit(payload);
          pushToast('success', t('catalogs:toasts.created', { name: label }));
        }
      } else {
        if (editingItem) {
          await cargoCatalogsApi.updateDocumentType(
            (editingItem as DocumentTypeDto).documentTypeId,
            payload,
            editingItem.rowVersion,
          );
          pushToast('success', t('catalogs:toasts.updated', { name: label }));
        } else {
          await cargoCatalogsApi.createDocumentType(payload);
          pushToast('success', t('catalogs:toasts.created', { name: label }));
        }
      }
      setDrawerDirty(false);
      setDrawerOpen(false);
      setEditingItem(null);
      await loadAllCatalogs();
    } catch (err) {
      setDrawerServerError(mapApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  // KPI computations from real arrays
  const activeCargoCount = cargoItems.filter((c) => c.isActive).length;
  const photoRequiredCount = cargoItems.filter((c) => c.isPhotoRequired).length;
  const hazardousCount = cargoItems.filter(
    (c) => c.isRestrictedOrHazardous,
  ).length;
  const activeUnitsCount = unitItems.filter((u) => u.isActive).length;
  const weightCount = unitItems.filter((u) => u.unitCategory === 'Weight').length;
  const volumeCount = unitItems.filter((u) => u.unitCategory === 'Volume').length;

  const hasActiveFilters = filter !== 'all' || searchQuery.trim() !== '';

  return (
    <AdminShell
      breadcrumb={[
        t('catalogs:breadcrumbSection'),
        t('catalogs:pageTitle'),
      ]}
      allowedRoles={['SuperAdmin', 'Admin']}
      syncVersionLabel={syncVersionLabel}
    >
      <div className="space-y-5">
        {/* Page Header & Primary CTA */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-[24px] font-bold tracking-tight text-ink sm:text-[26px]">
              {t('catalogs:pageTitle')}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={loading || refreshing}
              onClick={() => void loadAllCatalogs()}
              className="admin-btn-press inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-[12px] border border-line bg-surface px-3.5 text-[13.5px] font-bold text-ink-secondary hover:bg-surface-subtle disabled:opacity-60"
            >
              <AppIcon
                name="refresh"
                size="sm"
                className={refreshing ? 'animate-spin' : ''}
              />
              <span>{t('catalogs:refreshBtn')}</span>
            </button>

            {activeTab !== 'suggestions' && (
              <button
                type="button"
                onClick={handleOpenCreate}
                className="admin-btn-press inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-[12px] bg-primary px-4 text-[14px] font-bold text-on-accent hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <AppIcon name="plus" size="sm" />
                <span>{t(`catalogs:addButtons.${activeTab}`)}</span>
              </button>
            )}
          </div>
        </div>

        {/* Underline Tabs (Flush Start-Aligned) */}
        <div className="border-b border-line-subtle">
          <nav
            role="tablist"
            aria-label={t('catalogs:pageTitle')}
            className="-mb-px flex flex-wrap gap-6"
          >
            {TAB_ORDER.map((tabKey) => {
              const isSelected = activeTab === tabKey;
              return (
                <button
                  key={tabKey}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => handleTabClick(tabKey)}
                  className={`min-h-[44px] cursor-pointer border-b-2 px-1 py-2.5 text-[14.5px] font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                    isSelected
                      ? 'border-primary text-primary-text'
                      : 'border-transparent text-ink-muted hover:border-line hover:text-ink'
                  }`}
                >
                  {t(`catalogs:tabs.${tabKey}`)}
                  {tabKey === 'suggestions' && pendingSuggestionsCount > 0 && (
                    <span className="ms-1.5 inline-flex min-w-[20px] items-center justify-center rounded-full bg-warning-soft px-1.5 py-0.5 text-[11px] font-extrabold text-warning tabular-nums">
                      {pendingSuggestionsCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* 4 Interactive KPI Summary Cards */}
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {activeTab === 'cargo' ? (
            <>
              <KpiCard
                label={t('catalogs:kpi.cargoActive')}
                value={activeCargoCount}
                subtitle={t('catalogs:kpi.cargoActiveSub', {
                  count: photoRequiredCount,
                })}
                icon="packageBox"
                tone="indigo"
                loading={loading}
                active={filter === 'photoRequired'}
                onClick={() => toggleKpiFilter('photoRequired')}
              />
              <KpiCard
                label={t('catalogs:kpi.cargoHazardous')}
                value={hazardousCount}
                subtitle={t('catalogs:kpi.cargoHazardousSub')}
                icon="alertTriangle"
                tone="amber"
                loading={loading}
                active={filter === 'hazardous'}
                onClick={() => toggleKpiFilter('hazardous')}
              />
              <KpiCard
                label={t('catalogs:kpi.individualVisible')}
                value={
                  activeRows.filter((r) => r.visibleToIndividualShipper).length
                }
                subtitle={t('catalogs:kpi.individualVisibleSub')}
                icon="check"
                tone="emerald"
                loading={loading}
                active={filter === 'individual'}
                onClick={() => toggleKpiFilter('individual')}
              />
              <KpiCard
                label={t('catalogs:kpi.commercialOnly')}
                value={
                  activeRows.filter((r) => !r.visibleToIndividualShipper).length
                }
                subtitle={t('catalogs:kpi.commercialOnlySub')}
                icon="lock"
                loading={loading}
                active={filter === 'commercialOnly'}
                onClick={() => toggleKpiFilter('commercialOnly')}
              />
            </>
          ) : activeTab === 'itemTypes' ? (
            <>
              <KpiCard
                label={t('catalogs:kpi.itemTypesActive')}
                value={itemTypes.filter((i) => i.isActive).length}
                subtitle={t('catalogs:kpi.itemTypesActiveSub', {
                  total: itemTypes.length,
                })}
                icon="layers"
                tone="indigo"
                loading={loading}
                active={filter === 'active'}
                onClick={() => toggleKpiFilter('active')}
              />
              <KpiCard
                label={t('catalogs:kpi.itemTypesSpecial')}
                value={
                  itemTypes.filter((i) => i.requiresSpecialHandlingNotice).length
                }
                subtitle={t('catalogs:kpi.itemTypesSpecialSub')}
                icon="info"
                tone="indigo"
                loading={loading}
                active={filter === 'specialHandling'}
                onClick={() => toggleKpiFilter('specialHandling')}
              />
              <KpiCard
                label={t('catalogs:kpi.itemTypesHazardous')}
                value={
                  itemTypes.filter((i) => i.isRestrictedOrHazardous).length
                }
                subtitle={t('catalogs:kpi.itemTypesHazardousSub')}
                icon="alertTriangle"
                tone="amber"
                loading={loading}
                active={filter === 'hazardous'}
                onClick={() => toggleKpiFilter('hazardous')}
              />
              <KpiCard
                label={t('catalogs:kpi.individualVisible')}
                value={
                  itemTypes.filter((i) => i.visibleToIndividualShipper).length
                }
                subtitle={t('catalogs:kpi.individualVisibleSub')}
                icon="check"
                tone="emerald"
                loading={loading}
                active={filter === 'individual'}
                onClick={() => toggleKpiFilter('individual')}
              />
            </>
          ) : activeTab === 'suggestions' ? (
            <>
              <KpiCard
                label={t('catalogs:kpi.suggestionsPending')}
                value={
                  suggestions.filter((s) => s.status === 'Pending').length
                }
                subtitle={t('catalogs:kpi.suggestionsPendingSub')}
                icon="clock"
                tone="amber"
                loading={loading}
                active={filter === 'Pending'}
                onClick={() => toggleKpiFilter('Pending')}
              />
              <KpiCard
                label={t('catalogs:kpi.suggestionsSafety')}
                value={
                  suggestions.filter((s) => s.status === 'ReferredToSafety')
                    .length
                }
                subtitle={t('catalogs:kpi.suggestionsSafetySub')}
                icon="alertTriangle"
                tone="amber"
                loading={loading}
                active={filter === 'ReferredToSafety'}
                onClick={() => toggleKpiFilter('ReferredToSafety')}
              />
              <KpiCard
                label={t('catalogs:kpi.suggestionsResolved')}
                value={
                  suggestions.filter(
                    (s) =>
                      s.status === 'Approved' || s.status === 'MatchedExisting',
                  ).length
                }
                subtitle={t('catalogs:kpi.suggestionsResolvedSub', {
                  rejected: suggestions.filter((s) => s.status === 'Rejected')
                    .length,
                })}
                icon="check"
                tone="emerald"
                loading={loading}
                active={filter === 'Approved'}
                onClick={() => toggleKpiFilter('Approved')}
              />
              <KpiCard
                label={t('catalogs:kpi.suggestionsRequests')}
                value={suggestions.reduce(
                  (acc, s) => acc + s.occurrenceCount,
                  0,
                )}
                subtitle={t('catalogs:kpi.suggestionsRequestsSub', {
                  count: suggestions.length,
                })}
                icon="layers"
                tone="indigo"
                loading={loading}
              />
            </>
          ) : activeTab === 'units' ? (
            <>
              <KpiCard
                label={t('catalogs:kpi.unitsTotal')}
                value={activeUnitsCount}
                subtitle={t('catalogs:kpi.unitsTotalSub', {
                  weight: weightCount,
                  volume: volumeCount,
                })}
                icon="scale"
                tone="indigo"
                loading={loading}
                active={filter === 'weight'}
                onClick={() => toggleKpiFilter('weight')}
              />
              <KpiCard
                label={t('catalogs:kpi.protectedBaseUnits')}
                value={
                  unitItems.filter((u) => u.code === 'KG' || u.code === 'CBM')
                    .length
                }
                subtitle={t('catalogs:kpi.protectedBaseUnitsSub')}
                icon="lock"
                tone="amber"
                loading={loading}
              />
              <KpiCard
                label={t('catalogs:kpi.individualVisible')}
                value={
                  unitItems.filter((u) => u.visibleToIndividualShipper).length
                }
                subtitle={t('catalogs:kpi.individualVisibleSub')}
                icon="check"
                tone="emerald"
                loading={loading}
                active={filter === 'individual'}
                onClick={() => toggleKpiFilter('individual')}
              />
              <KpiCard
                label={t('catalogs:kpi.inactiveCount')}
                value={unitItems.filter((u) => !u.isActive).length}
                subtitle={t('catalogs:kpi.inactiveCountSub')}
                icon="lock"
                loading={loading}
                active={filter === 'inactive'}
                onClick={() => toggleKpiFilter('inactive')}
              />
            </>
          ) : (
            <>
              <KpiCard
                label={
                  activeTab === 'packaging'
                    ? t('catalogs:kpi.packagingActive')
                    : t('catalogs:kpi.documentsActive')
                }
                value={activeRows.filter((r) => r.isActive).length}
                subtitle={
                  activeTab === 'packaging'
                    ? t('catalogs:kpi.packagingActiveSub', {
                        total: packagingItems.length,
                      })
                    : t('catalogs:kpi.documentsActiveSub', {
                        total: documentItems.length,
                      })
                }
                icon={activeTab === 'packaging' ? 'crate' : 'fileText'}
                tone="indigo"
                loading={loading}
                active={filter === 'active'}
                onClick={() => toggleKpiFilter('active')}
              />
              <KpiCard
                label={t('catalogs:kpi.individualVisible')}
                value={
                  activeRows.filter((r) => r.visibleToIndividualShipper).length
                }
                subtitle={t('catalogs:kpi.individualVisibleSub')}
                icon="check"
                tone="emerald"
                loading={loading}
                active={filter === 'individual'}
                onClick={() => toggleKpiFilter('individual')}
              />
              <KpiCard
                label={t('catalogs:kpi.commercialOnly')}
                value={
                  activeRows.filter((r) => !r.visibleToIndividualShipper).length
                }
                subtitle={t('catalogs:kpi.commercialOnlySub')}
                icon="lock"
                tone="amber"
                loading={loading}
                active={filter === 'commercialOnly'}
                onClick={() => toggleKpiFilter('commercialOnly')}
              />
              {activeTab === 'documents' ? (
                <KpiCard
                  label={t('catalogs:kpi.docRulesActive')}
                  value={docRulesCount.active}
                  subtitle={t('catalogs:kpi.docRulesActiveSub', {
                    total: docRulesCount.total,
                  })}
                  icon="shieldCheck"
                  loading={loading}
                />
              ) : (
                <KpiCard
                  label={t('catalogs:kpi.inactiveCount')}
                  value={activeRows.filter((r) => !r.isActive).length}
                  subtitle={t('catalogs:kpi.inactiveCountSub')}
                  icon="lock"
                  loading={loading}
                  active={filter === 'inactive'}
                  onClick={() => toggleKpiFilter('inactive')}
                />
              )}
            </>
          )}
        </section>

        {/* Toolbar: Filter Chips + Search */}
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <FilterChips
            options={filterOptions}
            value={filter}
            onChange={setFilter}
            ariaLabel={t('catalogs:filters.ariaLabel')}
          />

          <div className="relative w-full sm:w-72">
            <AppIcon
              name="search"
              size="sm"
              className="pointer-events-none absolute top-1/2 start-3.5 -translate-y-1/2 text-ink-faint"
            />
            <input
              id="catalog-search-input"
              name="catalogSearch"
              type="search"
              data-shortcut-search="true"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                activeTab === 'suggestions'
                  ? t('catalogs:filters.suggestionsSearchPlaceholder')
                  : t('catalogs:filters.searchPlaceholder')
              }
              className="min-h-[42px] w-full rounded-[12px] border border-line bg-surface ps-10 pe-3.5 text-[13.5px] font-medium text-ink outline-none placeholder:text-ink-faint focus:border-primary focus:ring-2 focus:ring-primary/15"
            />
          </div>
        </div>

        {/* Full-Width Data Workspace */}
        {activeTab === 'itemTypes' ? (
          <CargoItemTypesTable
            categories={cargoItems}
            selectedCategoryId={selectedCategoryId}
            items={filteredItemTypes}
            allItems={itemTypes}
            loading={loading}
            onSelectCategory={setSelectedCategoryId}
            onEdit={(item) => {
              setEditingItemType(item);
              setApprovingSuggestion(null);
              setDrawerServerError(null);
              setItemTypeModalOpen(true);
            }}
            onToggleActive={(item) => void handleToggleItemTypeActive(item)}
            onAddNew={handleOpenCreate}
          />
        ) : activeTab === 'suggestions' ? (
          <div className="space-y-3">
            {hasPendingSuggestionUpdate && (
              <div
                role="status"
                aria-live="polite"
                className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] border border-primary/25 bg-primary-soft px-4 py-2.5 text-[13px] font-semibold text-ink"
              >
                <span>{t('catalogs:suggestions.liveUpdateBanner')}</span>
                <button
                  type="button"
                  onClick={applyPendingSuggestionUpdate}
                  className="cursor-pointer rounded-[8px] bg-primary px-3 py-1 text-[12px] font-bold text-white hover:bg-primary-hover"
                >
                  {t('catalogs:suggestions.showUpdatesNow')}
                </button>
              </div>
            )}
            <CargoItemSuggestionsPanel
              suggestions={filteredSuggestions}
              categories={cargoItems}
              itemTypes={itemTypes}
              loading={loading}
              onRefresh={() => void refreshSuggestionsOnly()}
              onEditingChange={setSuggestionEditing}
              onApproveCreate={(s) => {
                setEditingItemType(null);
                setApprovingSuggestion(s);
                setDrawerServerError(null);
                setItemTypeModalOpen(true);
              }}
              onReviewAction={handleSuggestionReviewAction}
            />
          </div>
        ) : (
          <div className="space-y-5">
            <CargoCatalogsTable
              tab={activeTab}
              rows={filteredRows}
              totalCount={activeRows.length}
              loading={loading}
              apiUnavailable={apiUnavailable}
              hasActiveFilters={hasActiveFilters}
              canDragReorder={!hasActiveFilters}
              onEdit={handleOpenEdit}
              onRequestToggle={handleRequestToggle}
              onReorderIds={(ids) => void handleReorderIds(ids)}
              onAddNew={handleOpenCreate}
              onResetFilters={() => {
                setFilter('all');
                setSearchQuery('');
              }}
              onRetryFetch={() => void loadAllCatalogs()}
            />
            {activeTab === 'documents' && (
              <DocumentRequirementRulesPanel
                categories={cargoItems}
                documentTypes={documentItems}
                onNotify={(tone, msg) => pushToast(tone, msg)}
                onRulesCountChange={handleRulesCountChange}
              />
            )}
          </div>
        )}
      </div>

      {/* Cargo Item Type Modal (used by itemTypes tab and Approve suggestion flow) */}
      <CargoItemTypeDrawer
        open={itemTypeModalOpen}
        categories={cargoItems}
        defaultCategoryId={
          selectedCategoryId !== 'all' ? selectedCategoryId : undefined
        }
        editingItem={editingItemType}
        prefill={
          approvingSuggestion
            ? {
                cargoCategoryId: approvingSuggestion.cargoCategoryId,
                nameAr: approvingSuggestion.proposedName,
                advisoryNotesAr: approvingSuggestion.shortDescription ?? undefined,
              }
            : null
        }
        nextSortOrder={
          itemTypes.length === 0
            ? 1
            : Math.max(...itemTypes.map((i) => i.sortOrder)) + 1
        }
        submitting={submitting}
        serverError={drawerServerError}
        onDirtyChange={setDrawerDirty}
        onClose={() => {
          setItemTypeModalOpen(false);
          setEditingItemType(null);
          setApprovingSuggestion(null);
          setDrawerDirty(false);
          setDrawerServerError(null);
        }}
        onSubmit={handleItemTypeSubmit}
      />

      {/* Tab-Specific On-Demand Slide-over Drawers */}
      {activeTab === 'cargo' && (
        <CargoCategoryDrawer
          open={drawerOpen}
          editingItem={editingItem as CargoCategoryDto | null}
          nextSortOrder={nextSortOrder}
          submitting={submitting}
          serverError={drawerServerError}
          onDirtyChange={setDrawerDirty}
          onClose={handleRequestCloseDrawer}
          onSubmit={handleCargoSubmit}
        />
      )}

      {activeTab === 'units' && (
        <MeasurementUnitDrawer
          open={drawerOpen}
          editingItem={editingItem as MeasurementUnitDto | null}
          nextSortOrder={nextSortOrder}
          submitting={submitting}
          serverError={drawerServerError}
          onDirtyChange={setDrawerDirty}
          onClose={handleRequestCloseDrawer}
          onSubmit={handleUnitSubmit}
        />
      )}

      {(activeTab === 'packaging' || activeTab === 'documents') && (
        <PackagingDocumentDrawer
          mode={activeTab}
          open={drawerOpen}
          editingItem={
            editingItem as PackagingUnitDto | DocumentTypeDto | null
          }
          nextSortOrder={nextSortOrder}
          submitting={submitting}
          serverError={drawerServerError}
          onDirtyChange={setDrawerDirty}
          onClose={handleRequestCloseDrawer}
          onSubmit={handlePackagingOrDocSubmit}
        />
      )}

      {/* Deactivation Confirmation Dialog */}
      <ConfirmDialog
        open={confirmToggleRow !== null}
        tone="warning"
        title={t('catalogs:confirm.deactivateTitle')}
        description={
          docTypeImpactLoading
            ? `${t('catalogs:confirm.deactivateDescription', {
                name: confirmToggleRow ? getRowDisplayName(confirmToggleRow) : '',
              })}\n\n${t('catalogs:docRules.checkingRuleImpact')}`
            : docTypeImpactWarning
              ? `${t('catalogs:confirm.deactivateDescription', {
                  name: confirmToggleRow ? getRowDisplayName(confirmToggleRow) : '',
                })}\n\n${docTypeImpactWarning}`
              : t('catalogs:confirm.deactivateDescription', {
                  name: confirmToggleRow ? getRowDisplayName(confirmToggleRow) : '',
                })
        }
        confirmLabel={t('common:actions.deactivate')}
        cancelLabel={t('common:actions.cancel')}
        confirmDisabled={docTypeImpactLoading}
        onCancel={() => {
          resetDocTypeImpactCheck();
          setConfirmToggleRow(null);
        }}
        onConfirm={() => {
          if (docTypeImpactLoading) return;
          const target = confirmToggleRow;
          resetDocTypeImpactCheck();
          if (target) void executeToggleActive(target);
        }}
      />

      {/* Unsaved Changes Confirmation Dialog (Tab Switch or Close Drawer) */}
      <ConfirmDialog
        open={pendingTabSwitch !== null || pendingCloseDrawer}
        tone="warning"
        title={t('catalogs:confirm.unsavedTitle')}
        description={t('catalogs:confirm.unsavedDescription')}
        confirmLabel={t('common:actions.discard')}
        cancelLabel={t('common:actions.keepEditing')}
        onCancel={() => {
          setPendingTabSwitch(null);
          setPendingCloseDrawer(false);
        }}
        onConfirm={() => {
          if (pendingTabSwitch) {
            const target = pendingTabSwitch;
            setPendingTabSwitch(null);
            applyTabChange(target);
            return;
          }
          setPendingCloseDrawer(false);
          setDrawerDirty(false);
          setDrawerOpen(false);
          setEditingItem(null);
          setDrawerServerError(null);
        }}
      />

      <ToastBanner
        toasts={toasts}
        dismissAriaLabel={t('common:actions.close')}
        onDismiss={dismissToast}
        onPause={pauseToast}
        onResume={resumeToast}
      />
    </AdminShell>
  );
}
