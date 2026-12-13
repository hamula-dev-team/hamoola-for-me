import 'dart:convert';

import 'package:shared_preferences/shared_preferences.dart';

import 'package:shipper_app/features/shipments/domain/shipment_models.dart';
import 'package:shipper_app/features/shipments/domain/shipments_repository.dart';

/// Local persistence and sample-seed implementation of [ShipmentsRepository].
class LocalShipmentsRepository implements ShipmentsRepository {
  LocalShipmentsRepository({
    SharedPreferences? preferences,
    this.simulateOffline = false,
    this.simulateShipmentsError = false,
    this.simulateOfficialDraftsError = false,
    this.simulateVersionConflict = false,
  }) : _injectedPreferences = preferences;

  static const String _draftsStorageKey = 'shipper_app_shipment_drafts_v1';

  final SharedPreferences? _injectedPreferences;
  bool simulateOffline;
  bool simulateShipmentsError;
  bool simulateOfficialDraftsError;
  bool simulateVersionConflict;

  Future<SharedPreferences> _prefs() async {
    return _injectedPreferences ?? SharedPreferences.getInstance();
  }

  @override
  Future<List<ShipmentSummary>> fetchShipments() async {
    if (simulateOffline || simulateShipmentsError) {
      throw StateError('Unable to fetch shipments');
    }
    return const <ShipmentSummary>[
      ShipmentSummary(
        id: 'sh-408',
        referenceNumber: '408',
        originCityAr: 'صنعاء',
        originCityEn: 'Sana\'a',
        destinationCityAr: 'عدن',
        destinationCityEn: 'Aden',
        distanceKm: 370,
        cargoCategoryAr: 'مواد غذائية ومشروبات',
        cargoCategoryEn: 'Food & Beverages',
        weightTons: 18.5,
        truckTypeAr: 'تريلا مسطحة',
        truckTypeEn: 'Flatbed Trailer',
        state: ShipmentOperationalState.inMarket,
        offerCount: 4,
      ),
      ShipmentSummary(
        id: 'sh-402',
        referenceNumber: '402',
        originCityAr: 'الحديدة',
        originCityEn: 'Al Hudaydah',
        destinationCityAr: 'تعز',
        destinationCityEn: 'Taiz',
        distanceKm: 260,
        cargoCategoryAr: 'مواد بناء وإنشاءات',
        cargoCategoryEn: 'Construction Materials',
        weightTons: 22.0,
        truckTypeAr: 'شاحنة ثقيلة',
        truckTypeEn: 'Heavy Truck',
        state: ShipmentOperationalState.awaitingEscrow,
        escrowRemainingHours: '01:45',
      ),
      ShipmentSummary(
        id: 'sh-406',
        referenceNumber: '406',
        originCityAr: 'صنعاء',
        originCityEn: 'Sana\'a',
        destinationCityAr: 'الحديدة',
        destinationCityEn: 'Al Hudaydah',
        distanceKm: 226,
        cargoCategoryAr: 'مواد غذائية ومشروبات',
        cargoCategoryEn: 'Food & Beverages',
        weightTons: 15.0,
        truckTypeAr: 'شاحنة متوسطة (لوري)',
        truckTypeEn: 'Medium Lorry',
        state: ShipmentOperationalState.preparing,
      ),
      ShipmentSummary(
        id: 'sh-399',
        referenceNumber: '399',
        originCityAr: 'عدن',
        originCityEn: 'Aden',
        destinationCityAr: 'المكلا',
        destinationCityEn: 'Al Mukalla',
        distanceKm: 610,
        cargoCategoryAr: 'بضائع تجارية عامة',
        cargoCategoryEn: 'General Commercial Goods',
        weightTons: 12.0,
        truckTypeAr: 'مبرد',
        truckTypeEn: 'Refrigerated Truck',
        state: ShipmentOperationalState.inTransit,
        transitRemainingKm: 120,
      ),
      ShipmentSummary(
        id: 'sh-395',
        referenceNumber: '395',
        originCityAr: 'صنعاء',
        originCityEn: 'Sana\'a',
        destinationCityAr: 'إب',
        destinationCityEn: 'Ibb',
        distanceKm: 195,
        cargoCategoryAr: 'أجهزة ومعدات',
        cargoCategoryEn: 'Equipment & Machinery',
        weightTons: 7.5,
        truckTypeAr: 'دينا صندوق مغلق',
        truckTypeEn: 'Box Light Truck',
        state: ShipmentOperationalState.completed,
      ),
    ];
  }

  @override
  Future<List<ShipmentDraft>> fetchDrafts() async {
    final prefs = await _prefs();
    final raw = prefs.getString(_draftsStorageKey);
    if (raw == null || raw.trim().isEmpty) {
      final seeded = _seedInitialDrafts();
      await _persistDrafts(prefs, seeded);
      return seeded;
    }

    try {
      final decoded = jsonDecode(raw) as List<dynamic>;
      final drafts = decoded
          .whereType<Map<String, dynamic>>()
          .map(ShipmentDraft.fromJson)
          .toList()
        ..sort((a, b) => b.updatedAtEpochMs.compareTo(a.updatedAtEpochMs));
      return drafts;
    } catch (_) {
      final seeded = _seedInitialDrafts();
      await _persistDrafts(prefs, seeded);
      return seeded;
    }
  }

  @override
  Future<List<ShipmentDraft>> fetchLocalDrafts() async {
    final all = await fetchDrafts();
    return all.where((d) => !d.isOfficial).toList();
  }

  @override
  Future<List<ShipmentDraft>> fetchOfficialDrafts() async {
    if (simulateOffline) {
      throw const DraftsOfflineException();
    }
    if (simulateOfficialDraftsError) {
      throw StateError('Unable to reach server');
    }
    final all = await fetchDrafts();
    return all.where((d) => d.isOfficial).toList();
  }

  @override
  Future<ShipmentDraft?> findDraftById(String draftId) async {
    final drafts = await fetchDrafts();
    for (final draft in drafts) {
      if (draft.id == draftId) return draft;
    }
    return null;
  }

  @override
  Future<ShipmentDraft?> fetchLatestOfficialDraft(String draftId) async {
    if (simulateOffline) {
      throw StateError('Offline');
    }
    return findDraftById(draftId);
  }

  @override
  Future<ShipmentDraft?> adoptServerVersion(String draftId) async {
    return discardLocalEdits(draftId);
  }

  @override
  Future<ShipmentDraft?> discardLocalEdits(String draftId) async {
    final prefs = await _prefs();
    final current = await fetchDrafts();
    final index = current.indexWhere((item) => item.id == draftId);
    if (index < 0) return null;
    final clean = current[index].copyWith(
      hasUnsentLocalChanges: false,
    );
    current[index] = clean;
    await _persistDrafts(prefs, current);
    return clean;
  }

  @override
  Future<ShipmentDraft> saveLocalDraft(ShipmentDraft draft) async {
    final prefs = await _prefs();
    final current = await fetchDrafts();
    final updated = draft.copyWith(
      updatedAtEpochMs: DateTime.now().millisecondsSinceEpoch,
      hasUnsentLocalChanges: draft.isOfficial,
    );

    final index = current.indexWhere((item) => item.id == updated.id);
    if (index >= 0) {
      current[index] = updated;
    } else {
      current.insert(0, updated);
    }
    await _persistDrafts(prefs, current);
    return updated;
  }

  @override
  Future<ShipmentDraft> saveOfficialDraft(
    ShipmentDraft draft, {
    bool forceSave = false,
  }) async {
    final prefs = await _prefs();
    final current = await fetchDrafts();
    final index = current.indexWhere((item) => item.id == draft.id);
    if (simulateVersionConflict && !forceSave && index >= 0) {
      final serverCopy = current[index].copyWith(
        revisionNumber: current[index].revisionNumber + 1,
        hasUnsentLocalChanges: false,
      );
      throw DraftVersionConflictException(latestServerDraft: serverCopy);
    }

    final existingServerRevision =
        index >= 0 && current[index].isOfficial ? current[index].revisionNumber : 0;
    final nextRevision = draft.isOfficial
        ? (forceSave
            ? (existingServerRevision > draft.revisionNumber
                    ? existingServerRevision
                    : draft.revisionNumber) +
                1
            : draft.revisionNumber + 1)
        : 1;
    final updated = draft.copyWith(
      isOfficial: true,
      revisionNumber: nextRevision,
      updatedAtEpochMs: DateTime.now().millisecondsSinceEpoch,
      hasUnsentLocalChanges: false,
    );

    if (index >= 0) {
      current[index] = updated;
    } else {
      current.insert(0, updated);
    }
    await _persistDrafts(prefs, current);
    return updated;
  }

  @override
  Future<void> deleteDraft(String draftId) async {
    final prefs = await _prefs();
    final current = await fetchDrafts();
    current.removeWhere((item) => item.id == draftId);
    await _persistDrafts(prefs, current);
  }

  Future<void> _persistDrafts(
    SharedPreferences prefs,
    List<ShipmentDraft> drafts,
  ) async {
    final encoded = jsonEncode(drafts.map((e) => e.toJson()).toList());
    await prefs.setString(_draftsStorageKey, encoded);
  }

  List<ShipmentDraft> _seedInitialDrafts() {
    final now = DateTime.now().millisecondsSinceEpoch;
    final sanaa = YemeniCityOption.byId('sanaa')!;
    final aden = YemeniCityOption.byId('aden')!;
    final hudaydah = YemeniCityOption.byId('hudaydah')!;
    final taiz = YemeniCityOption.byId('taiz')!;

    return <ShipmentDraft>[
      ShipmentDraft(
        id: 'draft-local-1',
        isOfficial: false,
        revisionNumber: 1,
        updatedAtEpochMs: now - const Duration(minutes: 5).inMilliseconds,
        category: CargoCategory.equipmentAndMachinery,
        cargoDescription: 'مولدات كهربائية ومعدات صيانة صناعية',
        items: const [
          CargoItemDraft(
            id: 'item-1',
            name: 'مولد كهربائي متوسط',
            quantity: 3,
            unit: CargoItemUnit.piece,
          ),
        ],
        weightInput: '9.5',
        weightUnit: WeightUnit.ton,
        weightPrecisionMode: WeightPrecisionMode.estimated,
        originStop: LocationStopDraft(
          cityId: sanaa.id,
          cityNameAr: sanaa.nameAr,
          cityNameEn: sanaa.nameEn,
          address: sanaa.defaultAddressAr,
          contactName: 'خالد المنصور',
          contactPhone: '771234567',
          latitude: sanaa.coordinates.latitude,
          longitude: sanaa.coordinates.longitude,
        ),
        destinationStop: LocationStopDraft(
          cityId: aden.id,
          cityNameAr: aden.nameAr,
          cityNameEn: aden.nameEn,
          address: aden.defaultAddressAr,
          contactName: 'سالم باوزير',
          contactPhone: '733456789',
          latitude: aden.coordinates.latitude,
          longitude: aden.coordinates.longitude,
        ),
        truckType: TruckTypeOption.tractorTrailer,
        trailerOrBodyType: TrailerOrBodyOption.flatbed136,
      ),
      ShipmentDraft(
        id: 'draft-local-2',
        isOfficial: false,
        revisionNumber: 1,
        updatedAtEpochMs: now - const Duration(minutes: 42).inMilliseconds,
        category: CargoCategory.generalCommercial,
        cargoDescription: 'أثاث ومستلزمات مكتبية مغلفة',
        weightInput: '4.2',
        weightUnit: WeightUnit.ton,
        originStop: LocationStopDraft(
          cityId: aden.id,
          cityNameAr: aden.nameAr,
          cityNameEn: aden.nameEn,
          address: aden.defaultAddressAr,
          contactName: 'طارق العولقي',
          contactPhone: '774561234',
          latitude: aden.coordinates.latitude,
          longitude: aden.coordinates.longitude,
        ),
        destinationStop: null,
      ),
      ShipmentDraft(
        id: 'draft-official-1',
        referenceNumber: '405',
        isOfficial: true,
        revisionNumber: 3,
        hasUnsentLocalChanges: true,
        updatedAtEpochMs: now - const Duration(hours: 2).inMilliseconds,
        category: CargoCategory.foodAndBeverage,
        cargoDescription: 'شحنة مياه معبأة وعصائر مغلفة على طبليات',
        items: const [
          CargoItemDraft(
            id: 'item-1',
            name: 'مياه معبأة (صناديق)',
            quantity: 1200,
            unit: CargoItemUnit.carton,
          ),
          CargoItemDraft(
            id: 'item-2',
            name: 'عصائر متنوعة (طبليات)',
            quantity: 12,
            unit: CargoItemUnit.pallet,
          ),
        ],
        weightInput: '18.5',
        weightUnit: WeightUnit.ton,
        weightPrecisionMode: WeightPrecisionMode.estimated,
        originStop: LocationStopDraft(
          cityId: hudaydah.id,
          cityNameAr: hudaydah.nameAr,
          cityNameEn: hudaydah.nameEn,
          address: hudaydah.defaultAddressAr,
          contactName: 'علي الشرعبي',
          contactPhone: '770112233',
          latitude: hudaydah.coordinates.latitude,
          longitude: hudaydah.coordinates.longitude,
        ),
        destinationStop: LocationStopDraft(
          cityId: sanaa.id,
          cityNameAr: sanaa.nameAr,
          cityNameEn: sanaa.nameEn,
          address: sanaa.defaultAddressAr,
          contactName: 'ياسر الحميري',
          contactPhone: '778899001',
          latitude: sanaa.coordinates.latitude,
          longitude: sanaa.coordinates.longitude,
        ),
        truckType: TruckTypeOption.tractorTrailer,
        trailerOrBodyType: TrailerOrBodyOption.flatbed136,
      ),
      ShipmentDraft(
        id: 'draft-official-2',
        referenceNumber: '404',
        isOfficial: true,
        revisionNumber: 2,
        updatedAtEpochMs: now - const Duration(hours: 18).inMilliseconds,
        category: CargoCategory.constructionMaterials,
        cargoDescription: 'مواد بناء وإسمنت معبأ',
        weightInput: '24.0',
        weightUnit: WeightUnit.ton,
        originStop: LocationStopDraft(
          cityId: taiz.id,
          cityNameAr: taiz.nameAr,
          cityNameEn: taiz.nameEn,
          address: taiz.defaultAddressAr,
          contactName: 'فهد الشميري',
          contactPhone: '734455667',
          latitude: taiz.coordinates.latitude,
          longitude: taiz.coordinates.longitude,
        ),
        destinationStop: LocationStopDraft(
          cityId: aden.id,
          cityNameAr: aden.nameAr,
          cityNameEn: aden.nameEn,
          address: aden.defaultAddressAr,
          contactName: 'نبيل الصبيحي',
          contactPhone: '775566778',
          latitude: aden.coordinates.latitude,
          longitude: aden.coordinates.longitude,
        ),
      ),
      ShipmentDraft(
        id: 'draft-official-3',
        referenceNumber: '403',
        isOfficial: true,
        revisionNumber: 1,
        isCategoryDisabled: true,
        updatedAtEpochMs: now - const Duration(days: 2).inMilliseconds,
        category: CargoCategory.generalCommercial,
        cargoDescription: 'مستلزمات تجارية وتغليف',
        weightInput: '8.0',
        weightUnit: WeightUnit.ton,
      ),
    ];
  }
}
