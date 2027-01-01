export type LocalDraftSyncState =
  | 'LocalOnly'
  | 'DirtyChanges'
  | 'SaveFailed'
  | 'ConflictDetected'
  | 'OfficialUnavailable';

export interface LocalDraftStopPayload {
  locationType: 'Pickup' | 'Dropoff';
  sequenceOrder: number;
  regionId: string;
  cityId: string | null;
  logisticsHubId: string | null;
  logisticsHubAccessPointId?: string | null;
  districtId: string | null;
  customCityName: string | null;
  customDistrictName: string | null;
  latitude: number | null;
  longitude: number | null;
  coordinatePrecision: 'ExactPin' | 'HubCenter' | 'CityCenterApprox' | null;
  suggestPublicLocation?: boolean;
  publicSuggestionLandmark?: string | null;
  publicSuggestionLatitude?: number | null;
  publicSuggestionLongitude?: number | null;
  // Independent per-level public suggestion tuples (so City & District never overwrite each other)
  citySuggestionLandmark?: string | null;
  citySuggestionLatitude?: number | null;
  citySuggestionLongitude?: number | null;
  citySuggestionRequestId?: string | null;
  citySuggestionSent?: boolean;
  districtSuggestionLandmark?: string | null;
  districtSuggestionLatitude?: number | null;
  districtSuggestionLongitude?: number | null;
  districtSuggestionRequestId?: string | null;
  districtSuggestionSent?: boolean;
  facilityName: string | null;
  addressLine: string | null;
  locationLandmarkNotes: string | null;
  windowStartUtc: string | null;
  windowEndUtc: string | null;
  contactName: string | null;
  contactPhone: string | null;
}

export interface LocalDraftItemPayload {
  itemOrder: number;
  cargoItemTypeId?: string | null;
  pickupLocationId: string | null;
  dropoffLocationId: string | null;
  itemDescription: string | null;
  quantity: number | null;
  packagingUnitId: string | null;
  customPackagingUnitName: string | null;
  unitWeightKg: number | null;
  lengthCm: number | null;
  widthCm: number | null;
  heightCm: number | null;
  unitVolumeCbm: number | null;
  isStackable: boolean;
  notes: string | null;
}

export interface LocalDraftPayload {
  bookingModel: string;
  shipperReferenceNumber: string | null;
  primaryCargoCategoryId: string | null;
  customCargoCategoryName: string | null;
  weightInputMode: 'EstimatedTotalWeightAllowed' | 'ItemizedWeightRequired';
  enteredWeightValue: number | null;
  preferredWeightUnitId: string | null;
  estimatedTotalWeightKg: number | null;
  estimatedTotalVolumeCbm: number | null;
  pickupWindowStartUtc: string | null;
  pickupWindowEndUtc: string | null;
  deliveryDeadlineUtc: string | null;
  truckTypeSelectionMode: 'Standard' | 'CustomCombination';
  selectedPresetId: string | null;
  truckTypeId: string | null;
  customTruckSpecification: string | null;
  bodyTypeId: string | null;
  trailerTypeId: string | null;
  requiredTempMinC: number | null;
  requiredTempMaxC: number | null;
  tempControlMode: 'Continuous' | 'StartStop' | null;
  requiresSpecialPermit: boolean;
  handlingInstructions: string | null;
  declaredCargoValue: number | null;
  declaredCargoCurrencyCode: string | null;
  isNegotiable: boolean;
  freightPriceAmount: number | null;
  loadCurrency: string | null;
  /** Local-only draft UI prefs persisted in IndexedDB across reloads (never sent to upsert API). */
  draftPricingMode?: 'OpenBidding' | 'FixedPriceInstantBook' | null;
  draftAudience?: 'AllProviders' | 'IndependentDriversOnly' | 'TransportPartnersOnly' | null;
  selectedPickupFacilitySummary?: {
    savedLocationId: string;
    label: string;
    operatingHoursSummary: string | null;
    is24Hours: boolean;
  } | null;
  locations: LocalDraftStopPayload[];
  items: LocalDraftItemPayload[];
  handlingRequirements?: Array<{
    requirementId: string;
    isMandatory: boolean;
    customDescription?: string | null;
  }>;
}

export interface LocalDraftRecord {
  localDraftId: string;
  ownerAccountId: string;
  officialLoadId: string | null;
  publicLoadNumber: string | null;
  baseDraftVersion: number | null;
  baseRowVersion: string | null;
  localRevision: number;
  pendingIdempotencyKey: string | null;
  syncState: LocalDraftSyncState;
  lastErrorMessage: string | null;
  payload: LocalDraftPayload;
  createdAtUtc: string;
  lastLocalEditAtUtc: string;
}

export interface CachedCatalogEntry<T = unknown> {
  catalogKey: 'GEOGRAPHY' | 'CARGO' | 'VEHICLES' | 'CURRENCIES' | 'GOVERNANCE';
  versions: Record<string, number>;
  data: T;
  syncedAtUtc: string;
}

const DB_NAME = 'hamoola_shipper_web_db';
const DB_VERSION = 1;
const STORE_LOCAL_DRAFTS = 'local_drafts';
const STORE_CATALOG_CACHE = 'catalog_cache';
const RETENTION_MS = 14 * 24 * 60 * 60 * 1000;

export const INDEXED_DB_CONFIG = {
  dbName: DB_NAME,
  version: DB_VERSION,
  retentionDays: 14,
} as const;

function createFallbackId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `local-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * IndexedDB storage client implementing PH01-F01/F02 local draft workspace persistence,
 * owner isolation, 14-day local retention pruning, and lightweight public catalog caching.
 * Gracefully falls back to an in-memory map when IndexedDB is unavailable (e.g., restricted Incognito).
 */
export class ShipperIndexedDbClient {
  private readonly factory?: IDBFactory;
  private readonly memoryDrafts = new Map<string, LocalDraftRecord>();
  private readonly memoryCatalogs = new Map<string, CachedCatalogEntry>();
  private dbPromise: Promise<IDBDatabase | null> | null = null;
  private usingMemoryFallback = false;

  constructor(factory?: IDBFactory) {
    this.factory = factory;
  }

  get isFallbackMemoryMode(): boolean {
    return this.usingMemoryFallback;
  }

  private getFactory(): IDBFactory | null {
    if (this.factory) return this.factory;
    if (typeof window !== 'undefined' && 'indexedDB' in window && window.indexedDB) {
      return window.indexedDB;
    }
    return null;
  }

  private openDatabase(): Promise<IDBDatabase | null> {
    if (this.dbPromise) return this.dbPromise;

    const idbFactory = this.getFactory();
    if (!idbFactory) {
      this.usingMemoryFallback = true;
      return Promise.resolve(null);
    }

    this.dbPromise = new Promise<IDBDatabase | null>((resolve) => {
      try {
        const req = idbFactory.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(STORE_LOCAL_DRAFTS)) {
            const drafts = db.createObjectStore(STORE_LOCAL_DRAFTS, {
              keyPath: 'localDraftId',
            });
            drafts.createIndex('by_owner', 'ownerAccountId', { unique: false });
            drafts.createIndex(
              'by_owner_official_load',
              ['ownerAccountId', 'officialLoadId'],
              { unique: false },
            );
            drafts.createIndex('by_last_edit', 'lastLocalEditAtUtc', {
              unique: false,
            });
          }
          if (!db.objectStoreNames.contains(STORE_CATALOG_CACHE)) {
            db.createObjectStore(STORE_CATALOG_CACHE, {
              keyPath: 'catalogKey',
            });
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => {
          this.usingMemoryFallback = true;
          resolve(null);
        };
      } catch {
        this.usingMemoryFallback = true;
        resolve(null);
      }
    });

    return this.dbPromise;
  }

  async listLocalDrafts(ownerAccountId: string): Promise<LocalDraftRecord[]> {
    const db = await this.openDatabase();
    if (!db) {
      return [...this.memoryDrafts.values()]
        .filter((r) => r.ownerAccountId === ownerAccountId)
        .sort((a, b) => b.lastLocalEditAtUtc.localeCompare(a.lastLocalEditAtUtc));
    }

    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_LOCAL_DRAFTS, 'readonly');
      const index = tx.objectStore(STORE_LOCAL_DRAFTS).index('by_owner');
      const req = index.getAll(ownerAccountId);
      req.onsuccess = () => {
        const list = ((req.result as LocalDraftRecord[] | undefined) ?? []).sort(
          (a, b) => b.lastLocalEditAtUtc.localeCompare(a.lastLocalEditAtUtc),
        );
        resolve(list);
      };
      req.onerror = () => reject(req.error);
    });
  }

  async findByOfficialLoadId(
    ownerAccountId: string,
    officialLoadId: string,
  ): Promise<LocalDraftRecord | null> {
    const drafts = await this.listLocalDrafts(ownerAccountId);
    return drafts.find((d) => d.officialLoadId === officialLoadId) ?? null;
  }

  async getByLocalDraftId(localDraftId: string): Promise<LocalDraftRecord | null> {
    const db = await this.openDatabase();
    if (!db) {
      return this.memoryDrafts.get(localDraftId) ?? null;
    }

    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_LOCAL_DRAFTS, 'readonly');
      const req = tx.objectStore(STORE_LOCAL_DRAFTS).get(localDraftId);
      req.onsuccess = () =>
        resolve((req.result as LocalDraftRecord | undefined) ?? null);
      req.onerror = () => reject(req.error);
    });
  }

  /**
   * Saves or updates a local draft workspace in IndexedDB (never triggers a backend call).
   * Reuses any existing workspace tied to the same (ownerAccountId, officialLoadId).
   */
  async upsertLocalDraft(
    input: Omit<LocalDraftRecord, 'localDraftId' | 'localRevision' | 'createdAtUtc' | 'lastLocalEditAtUtc'> & {
      localDraftId?: string;
      localRevision?: number;
      createdAtUtc?: string;
      lastLocalEditAtUtc?: string;
    },
  ): Promise<LocalDraftRecord> {
    const nowIso = input.lastLocalEditAtUtc ?? new Date().toISOString();
    let existing: LocalDraftRecord | null = null;

    if (input.localDraftId) {
      existing = await this.getByLocalDraftId(input.localDraftId);
    } else if (input.officialLoadId) {
      existing = await this.findByOfficialLoadId(
        input.ownerAccountId,
        input.officialLoadId,
      );
    }

    const record: LocalDraftRecord = {
      localDraftId: existing?.localDraftId ?? input.localDraftId ?? createFallbackId(),
      ownerAccountId: input.ownerAccountId,
      officialLoadId: input.officialLoadId ?? existing?.officialLoadId ?? null,
      publicLoadNumber: input.publicLoadNumber ?? existing?.publicLoadNumber ?? null,
      baseDraftVersion: input.baseDraftVersion ?? existing?.baseDraftVersion ?? null,
      baseRowVersion: input.baseRowVersion ?? existing?.baseRowVersion ?? null,
      localRevision: (existing?.localRevision ?? 0) + 1,
      pendingIdempotencyKey:
        input.pendingIdempotencyKey ?? existing?.pendingIdempotencyKey ?? createFallbackId(),
      syncState: input.syncState,
      lastErrorMessage: input.lastErrorMessage,
      payload: input.payload,
      createdAtUtc: existing?.createdAtUtc ?? input.createdAtUtc ?? nowIso,
      lastLocalEditAtUtc: nowIso,
    };

    const db = await this.openDatabase();
    if (!db) {
      this.memoryDrafts.set(record.localDraftId, record);
      return record;
    }

    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_LOCAL_DRAFTS, 'readwrite');
      const req = tx.objectStore(STORE_LOCAL_DRAFTS).put(record);
      req.onsuccess = () => resolve(record);
      req.onerror = () => reject(req.error);
    });
  }

  async deleteLocalDraft(localDraftId: string): Promise<void> {
    const db = await this.openDatabase();
    if (!db) {
      this.memoryDrafts.delete(localDraftId);
      return;
    }

    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_LOCAL_DRAFTS, 'readwrite');
      const req = tx.objectStore(STORE_LOCAL_DRAFTS).delete(localDraftId);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  }

  async deleteByOfficialLoadId(
    ownerAccountId: string,
    officialLoadId: string,
  ): Promise<void> {
    const existing = await this.findByOfficialLoadId(ownerAccountId, officialLoadId);
    if (existing) {
      await this.deleteLocalDraft(existing.localDraftId);
    }
  }

  /**
   * Applies the mandatory 14-day local retention policy from PH01-F02.
   * Expired local drafts are removed strictly by lastLocalEditAtUtc age.
   */
  async pruneExpiredLocalDrafts(nowMs = Date.now()): Promise<number> {
    const cutoffIso = new Date(nowMs - RETENTION_MS).toISOString();
    const db = await this.openDatabase();

    if (!db) {
      let removed = 0;
      for (const [id, item] of this.memoryDrafts.entries()) {
        if (item.lastLocalEditAtUtc < cutoffIso) {
          this.memoryDrafts.delete(id);
          removed++;
        }
      }
      return removed;
    }

    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_LOCAL_DRAFTS, 'readwrite');
      const store = tx.objectStore(STORE_LOCAL_DRAFTS);
      const req = store.getAll();
      req.onsuccess = () => {
        const all = (req.result as LocalDraftRecord[] | undefined) ?? [];
        const expired = all.filter((item) => item.lastLocalEditAtUtc < cutoffIso);
        for (const item of expired) {
          store.delete(item.localDraftId);
        }
        tx.oncomplete = () => resolve(expired.length);
        tx.onerror = () => reject(tx.error);
      };
      req.onerror = () => reject(req.error);
    });
  }

  async getCachedCatalog<T>(
    catalogKey: CachedCatalogEntry['catalogKey'],
  ): Promise<CachedCatalogEntry<T> | null> {
    const db = await this.openDatabase();
    if (!db) {
      return (this.memoryCatalogs.get(catalogKey) as CachedCatalogEntry<T>) ?? null;
    }

    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_CATALOG_CACHE, 'readonly');
      const req = tx.objectStore(STORE_CATALOG_CACHE).get(catalogKey);
      req.onsuccess = () =>
        resolve((req.result as CachedCatalogEntry<T> | undefined) ?? null);
      req.onerror = () => reject(req.error);
    });
  }

  async putCachedCatalog<T>(entry: CachedCatalogEntry<T>): Promise<void> {
    const db = await this.openDatabase();
    if (!db) {
      this.memoryCatalogs.set(entry.catalogKey, entry);
      return;
    }

    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_CATALOG_CACHE, 'readwrite');
      const req = tx.objectStore(STORE_CATALOG_CACHE).put(entry);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  }
}

export const shipperIndexedDb = new ShipperIndexedDbClient();
