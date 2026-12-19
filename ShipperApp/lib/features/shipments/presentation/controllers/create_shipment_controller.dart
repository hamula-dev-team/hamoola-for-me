import 'dart:async';

import 'package:material_ui/material_ui.dart';

import 'package:shipper_app/core/storage/database/shipper_local_db.dart';
import 'package:shipper_app/features/shipments/data/device_location_service.dart';
import 'package:shipper_app/features/shipments/data/geography_sync_repository.dart';
import 'package:shipper_app/features/shipments/data/local_shipments_repository.dart';
import 'package:shipper_app/features/shipments/domain/shipment_models.dart';
import 'package:shipper_app/features/shipments/domain/shipments_repository.dart';

/// Ordered validation targets evaluated only when saving & reviewing the final shipment.
enum CreateShipmentValidationField {
  category,
  cargoDetails,
  weight,
  originStop,
  destinationStop,
  truckType,
  trailerOrBody,
  customVehicle,
  loadingDate,
  deliveryDate,
  photos,
}

/// Typed validation error keys emitted by [CreateShipmentController].
enum CreateShipmentErrorKey {
  selectCategory,
  enterCargoDetails,
  enterValidWeight,
  selectOriginStop,
  selectDestinationStop,
  selectTruckType,
  selectTrailerOrBody,
  enterCustomVehicle,
  selectLoadingDate,
  selectDeliveryDate,
  uploadAtLeastOnePhoto,
}

/// State controller for the 4-step flexible shipment creation wizard.
class CreateShipmentController extends ChangeNotifier {
  CreateShipmentController({
    required this.repository,
    this.initialDraftId,
    GeographySyncRepository? geographyRepository,
    DeviceLocationService? deviceLocationService,
  })  : _geographyRepository = geographyRepository ??
            GeographySyncRepository(
              localDb: repository is LocalShipmentsRepository
                  ? repository.localDb
                  : null,
            ),
        _deviceLocationService =
            deviceLocationService ?? const DeviceLocationService() {
    descriptionFocusNode.addListener(_onDescriptionFocus);
    weightFocusNode.addListener(_onWeightFocus);
    customVehicleFocusNode.addListener(_onCustomVehicleFocus);

    descriptionController.addListener(_onFieldEdited);
    weightController.addListener(_onFieldEdited);
    customVehicleController.addListener(_onFieldEdited);
    declaredValueController.addListener(_onFieldEdited);
  }

  final ShipmentsRepository repository;
  final String? initialDraftId;
  final GeographySyncRepository _geographyRepository;
  final DeviceLocationService _deviceLocationService;

  final TextEditingController descriptionController = TextEditingController();
  final TextEditingController weightController = TextEditingController();
  final TextEditingController customVehicleController = TextEditingController();
  final TextEditingController declaredValueController = TextEditingController();
  final TextEditingController locationSearchController = TextEditingController();

  final FocusNode descriptionFocusNode = FocusNode();
  final FocusNode weightFocusNode = FocusNode();
  final FocusNode customVehicleFocusNode = FocusNode();

  late ShipmentDraft _draft;
  bool _initialized = false;
  bool _isLoadingDraft = false;
  bool _isSavingLocally = false;
  bool _isSavingOfficial = false;
  bool _savedLocallyBanner = true;
  CreateShipmentStep _currentStep = CreateShipmentStep.cargo;
  String _locationSearchQuery = '';
  double _mapZoom = 7.2;

  CreateShipmentValidationField? _activeErrorField;
  CreateShipmentErrorKey? _activeErrorKey;
  CargoCategory? _disabledCategorySnapshot;
  GeographyCatalogSnapshot _catalog = GeographyCatalogSnapshot.baselineFallback;
  Timer? _autoSaveDebounce;

  bool get isInitialized => _initialized;
  bool get isLoadingDraft => _isLoadingDraft;
  bool get isSavingLocally => _isSavingLocally;
  bool get isSavingOfficial => _isSavingOfficial;
  bool get savedLocallyBanner => _savedLocallyBanner;
  bool get hasUnsavedOfficialEdits =>
      _draft.isOfficial && (_draft.hasUnsentLocalChanges || !_savedLocallyBanner);
  CreateShipmentStep get currentStep => _currentStep;
  ShipmentDraft get draft => _draft;
  String get locationSearchQuery => _locationSearchQuery;
  double get mapZoom => _mapZoom;
  CreateShipmentValidationField? get activeErrorField => _activeErrorField;
  CreateShipmentErrorKey? get activeErrorKey => _activeErrorKey;

  CreateShipmentErrorKey? errorFor(CreateShipmentValidationField field) {
    return _activeErrorField == field ? _activeErrorKey : null;
  }

  Future<void> initialize() async {
    _isLoadingDraft = true;
    notifyListeners();

    ShipmentDraft? loaded;
    if (initialDraftId != null && initialDraftId!.trim().isNotEmpty) {
      loaded = await repository.findDraftById(initialDraftId!);
    }

    try {
      final cached = await _geographyRepository.loadCachedCatalog();
      if (cached.cities.isNotEmpty) {
        _catalog = cached;
      }
    } catch (_) {
      // Keep baseline fallback catalog cleanly if local cache initialization is bypassed in tests.
    }

    final now = DateTime.now();
    final sanaa = _findCityById(CatalogCity.baselineSanaa.cityId) ??
        CatalogCity.baselineSanaa;
    final aden = _findCityById(CatalogCity.baselineAden.cityId) ??
        CatalogCity.baselineAden;

    _draft = loaded ??
        ShipmentDraft(
          id: ShipperLocalDb.generateUuidV4(),
          isOfficial: false,
          revisionNumber: 1,
          localRevision: 1,
          updatedAtEpochMs: now.millisecondsSinceEpoch,
          category: CargoCategory.foodAndBeverage,
          cargoDescription: '',
          items: const <CargoItemDraft>[],
          weightInput: '',
          weightUnit: WeightUnit.ton,
          weightPrecisionMode: WeightPrecisionMode.estimated,
          originStop: LocationStopDraft(
            regionId: sanaa.regionId,
            cityId: sanaa.cityId,
            cityNameAr: sanaa.nameAr,
            cityNameEn: sanaa.nameEn,
            address: sanaa.defaultAddress(true),
            contactName: '',
            contactPhone: '',
            latitude: sanaa.centerLatitude,
            longitude: sanaa.centerLongitude,
          ),
          destinationStop: LocationStopDraft(
            regionId: aden.regionId,
            cityId: aden.cityId,
            cityNameAr: aden.nameAr,
            cityNameEn: aden.nameEn,
            address: aden.defaultAddress(true),
            contactName: '',
            contactPhone: '',
            latitude: aden.centerLatitude,
            longitude: aden.centerLongitude,
          ),
          truckType: TruckTypeOption.tractorTrailer,
          trailerOrBodyType: TrailerOrBodyOption.flatbed136,
          allowAlternativeVehicle: true,
          loadingDateTimeIso:
              now.add(const Duration(hours: 4)).toIso8601String(),
          deliveryDeadlineIso:
              now.add(const Duration(hours: 20)).toIso8601String(),
          currency: CurrencyOption.yer,
          pricingMode: PricingModeOption.openBidding,
        );

    _disabledCategorySnapshot =
        _draft.isCategoryDisabled ? _draft.category : null;
    _syncTextControllersFromDraft();
    _initialized = true;
    _isLoadingDraft = false;
    notifyListeners();

    // Non-blocking delta sync from Hamoola.API so local cache stays fresh without delaying screen render.
    unawaited(_refreshGeographyCatalogInBackground());
  }

  Future<void> _refreshGeographyCatalogInBackground() async {
    final updated = await _geographyRepository.syncFromServer();
    if (!updated) return;
    final snapshot = await _geographyRepository.loadCachedCatalog();
    if (snapshot.cities.isNotEmpty) {
      _catalog = snapshot;
      notifyListeners();
    }
  }

  CatalogCity? _findCityById(String cityId) {
    for (final city in _catalog.cities) {
      if (city.cityId == cityId) return city;
    }
    return null;
  }

  void _syncTextControllersFromDraft() {
    _initialized = false;
    descriptionController.text = _draft.cargoDescription;
    weightController.text = _draft.weightInput;
    customVehicleController.text = _draft.customVehicleDescription;
    declaredValueController.text = _draft.declaredCargoValue;
    _initialized = true;
  }

  void _onDescriptionFocus() {
    if (descriptionFocusNode.hasFocus) {
      clearErrorIfField(CreateShipmentValidationField.cargoDetails);
    }
  }

  void _onWeightFocus() {
    if (weightFocusNode.hasFocus) {
      clearErrorIfField(CreateShipmentValidationField.weight);
    }
  }

  void _onCustomVehicleFocus() {
    if (customVehicleFocusNode.hasFocus) {
      clearErrorIfField(CreateShipmentValidationField.customVehicle);
    }
  }

  void _onFieldEdited() {
    if (!_initialized) return;
    _draft = _draft.copyWith(
      cargoDescription: descriptionController.text,
      weightInput: weightController.text,
      customVehicleDescription: customVehicleController.text,
      declaredCargoValue: declaredValueController.text,
    );
    _scheduleLocalAutoSave();
  }

  void clearErrorIfField(CreateShipmentValidationField field) {
    if (_activeErrorField != field) return;
    _activeErrorField = null;
    _activeErrorKey = null;
    notifyListeners();
  }

  void _clearActiveError() {
    if (_activeErrorField == null) return;
    _activeErrorField = null;
    _activeErrorKey = null;
  }

  /// Freely navigates to any step without blocking on previous steps.
  void selectStep(CreateShipmentStep step) {
    if (_currentStep == step) return;
    _currentStep = step;
    notifyListeners();
  }

  void goToNextStep() {
    final nextIndex = _currentStep.index + 1;
    if (nextIndex < CreateShipmentStep.values.length) {
      _currentStep = CreateShipmentStep.values[nextIndex];
      notifyListeners();
    }
  }

  void goToPreviousStep() {
    final prevIndex = _currentStep.index - 1;
    if (prevIndex >= 0) {
      _currentStep = CreateShipmentStep.values[prevIndex];
      notifyListeners();
    }
  }

  // --- Step 1: Cargo & Items ---
  void setCategory(CargoCategory category) {
    final stillDisabled =
        _disabledCategorySnapshot != null && category == _disabledCategorySnapshot;
    _draft = _draft.copyWith(
      category: category,
      isCategoryDisabled: stillDisabled,
    );
    clearErrorIfField(CreateShipmentValidationField.category);
    _scheduleLocalAutoSave();
    notifyListeners();
  }

  void addCargoItem({
    required String name,
    required int quantity,
    required CargoItemUnit unit,
  }) {
    final item = CargoItemDraft(
      id: ShipperLocalDb.generateUuidV4(),
      name: name.trim(),
      quantity: quantity,
      unit: unit,
    );
    _draft = _draft.copyWith(items: [..._draft.items, item]);
    clearErrorIfField(CreateShipmentValidationField.cargoDetails);
    _scheduleLocalAutoSave();
    notifyListeners();
  }

  void updateCargoItem(CargoItemDraft updatedItem) {
    final next = _draft.items
        .map((item) => item.id == updatedItem.id ? updatedItem : item)
        .toList();
    _draft = _draft.copyWith(items: next);
    _scheduleLocalAutoSave();
    notifyListeners();
  }

  void removeCargoItem(String itemId) {
    final next = _draft.items.where((item) => item.id != itemId).toList();
    _draft = _draft.copyWith(items: next);
    _scheduleLocalAutoSave();
    notifyListeners();
  }

  void setWeightUnit(WeightUnit unit) {
    if (_draft.weightUnit == unit) return;
    _draft = _draft.copyWith(weightUnit: unit);
    _scheduleLocalAutoSave();
    notifyListeners();
  }

  void setWeightPrecisionMode(WeightPrecisionMode mode) {
    if (_draft.weightPrecisionMode == mode) return;
    _draft = _draft.copyWith(weightPrecisionMode: mode);
    _scheduleLocalAutoSave();
    notifyListeners();
  }

  // --- Step 2: Locations & Route ---
  void updateLocationSearch(String query) {
    _locationSearchQuery = query;
    notifyListeners();
  }

  List<CatalogCountry> get catalogCountries => _catalog.countries;
  List<CatalogRegion> get catalogRegions => _catalog.regions;
  List<CatalogCity> get catalogCities => _catalog.cities;
  List<CatalogDistrict> get catalogDistricts => _catalog.districts;
  List<CatalogLogisticsHub> get catalogLogisticsHubs => _catalog.logisticsHubs;

  List<CatalogRegion> level1RegionsForCountry(String countryId) {
    return _catalog.regions
        .where((r) => r.countryId == countryId && r.adminLevel == 1)
        .toList();
  }

  List<CatalogRegion> subRegionsForParent(String parentRegionId) {
    return _catalog.regions
        .where((r) => r.adminLevel == 2 && r.parentRegionId == parentRegionId)
        .toList();
  }

  bool regionHasSubRegions(String parentRegionId) =>
      _catalog.regions.any(
        (r) => r.adminLevel == 2 && r.parentRegionId == parentRegionId,
      );

  List<CatalogCity> citiesForRegion(String regionId) {
    return _catalog.cities.where((c) => c.regionId == regionId).toList();
  }

  List<CatalogLogisticsHub> hubsForRegion(String regionId) {
    return _catalog.logisticsHubs
        .where((h) => h.regionId == regionId)
        .toList();
  }

  List<CatalogDistrict> districtsForCity(String cityId) {
    return _catalog.districts.where((d) => d.cityId == cityId).toList();
  }

  List<CatalogCity> get filteredCities {
    final standardCities =
        _catalog.cities.where((c) => !c.isOtherOption).toList();
    final q = _locationSearchQuery.trim().toLowerCase();
    if (q.isEmpty) return standardCities;
    return standardCities.where((city) {
      return city.nameAr.toLowerCase().contains(q) ||
          city.nameEn.toLowerCase().contains(q) ||
          city.normalizedSearchText.toLowerCase().contains(q);
    }).toList();
  }

  List<CatalogLogisticsHub> get filteredLogisticsHubs {
    final q = _locationSearchQuery.trim().toLowerCase();
    if (q.isEmpty) return _catalog.logisticsHubs;
    return _catalog.logisticsHubs.where((hub) {
      return hub.nameAr.toLowerCase().contains(q) ||
          hub.nameEn.toLowerCase().contains(q) ||
          hub.normalizedSearchText.toLowerCase().contains(q);
    }).toList();
  }

  String? _countryIdForRegion(String regionId) {
    for (final region in _catalog.regions) {
      if (region.regionId == regionId) return region.countryId;
    }
    return null;
  }

  void selectQuickCity({
    required CatalogCity city,
    required bool isArabic,
    required bool asOrigin,
  }) {
    final existing = asOrigin ? _draft.originStop : _draft.destinationStop;
    final stop = LocationStopDraft(
      countryId: _countryIdForRegion(city.regionId),
      regionId: city.regionId,
      cityId: city.cityId,
      cityNameAr: city.nameAr,
      cityNameEn: city.nameEn,
      address: city.defaultAddress(isArabic),
      contactName: existing?.contactName ?? '',
      contactPhone: existing?.contactPhone ?? '',
      latitude: city.centerLatitude,
      longitude: city.centerLongitude,
    );

    if (asOrigin) {
      _draft = _draft.copyWith(originStop: stop);
      clearErrorIfField(CreateShipmentValidationField.originStop);
    } else {
      _draft = _draft.copyWith(destinationStop: stop);
      clearErrorIfField(CreateShipmentValidationField.destinationStop);
    }
    _scheduleLocalAutoSave();
    notifyListeners();
  }

  void selectQuickHub({
    required CatalogLogisticsHub hub,
    required bool isArabic,
    required bool asOrigin,
  }) {
    final existing = asOrigin ? _draft.originStop : _draft.destinationStop;
    final linkedCity =
        hub.cityId == null ? null : _findCityById(hub.cityId!);
    final stop = LocationStopDraft(
      countryId: _countryIdForRegion(hub.regionId),
      regionId: hub.regionId,
      cityId: linkedCity?.cityId ?? '',
      cityNameAr: linkedCity?.nameAr ?? '',
      cityNameEn: linkedCity?.nameEn ?? '',
      logisticsHubId: hub.hubId,
      hubKind: hub.hubKind,
      hubNameAr: hub.nameAr,
      hubNameEn: hub.nameEn,
      address: hub.label(isArabic),
      contactName: existing?.contactName ?? '',
      contactPhone: existing?.contactPhone ?? '',
      latitude: hub.centerLatitude,
      longitude: hub.centerLongitude,
    );

    if (asOrigin) {
      _draft = _draft.copyWith(originStop: stop);
      clearErrorIfField(CreateShipmentValidationField.originStop);
    } else {
      _draft = _draft.copyWith(destinationStop: stop);
      clearErrorIfField(CreateShipmentValidationField.destinationStop);
    }
    _scheduleLocalAutoSave();
    notifyListeners();
  }

  /// Resolves real GPS coordinates via [DeviceLocationService] and snaps to nearest city or keeps GPS coords.
  Future<DeviceLocationOutcome> locateCurrentStop({
    required bool isArabic,
    required bool asOrigin,
  }) async {
    final outcome = await _deviceLocationService.getCurrentPosition();
    if (outcome.status == DeviceLocationStatus.granted &&
        outcome.point != null) {
      final point = outcome.point!;
      final nearest = _nearestVerifiedCity(point) ?? CatalogCity.baselineSanaa;
      final current = asOrigin ? _draft.originStop : _draft.destinationStop;
      final updated = LocationStopDraft(
        countryId: _countryIdForRegion(nearest.regionId),
        regionId: nearest.regionId,
        cityId: nearest.cityId,
        cityNameAr: nearest.nameAr,
        cityNameEn: nearest.nameEn,
        address: current?.address.trim().isNotEmpty == true
            ? current!.address
            : nearest.defaultAddress(isArabic),
        contactName: current?.contactName ?? '',
        contactPhone: current?.contactPhone ?? '',
        latitude: point.latitude,
        longitude: point.longitude,
      );
      if (asOrigin) {
        updateOriginStop(updated);
      } else {
        updateDestinationStop(updated);
      }
      return outcome;
    }

    // Fallback gracefully to nearest/Sana'a baseline if permission/GPS unavailable on emulator/test
    final fallbackCity = _catalog.cities.isNotEmpty
        ? _catalog.cities.first
        : CatalogCity.baselineSanaa;
    selectQuickCity(city: fallbackCity, isArabic: isArabic, asOrigin: asOrigin);
    return outcome;
  }

  CatalogCity? _nearestVerifiedCity(GeoPoint target) {
    final candidates =
        _catalog.cities.where((c) => !c.isOtherOption).toList();
    if (candidates.isEmpty) return null;
    CatalogCity best = candidates.first;
    var bestDist = GeoPoint.haversineKm(target, best.geoPoint);
    for (final c in candidates.skip(1)) {
      final dist = GeoPoint.haversineKm(target, c.geoPoint);
      if (dist < bestDist) {
        bestDist = dist;
        best = c;
      }
    }
    return best;
  }

  void updateOriginStop(LocationStopDraft stop) {
    _draft = _draft.copyWith(originStop: stop);
    clearErrorIfField(CreateShipmentValidationField.originStop);
    _scheduleLocalAutoSave();
    notifyListeners();
  }

  void updateDestinationStop(LocationStopDraft stop) {
    _draft = _draft.copyWith(destinationStop: stop);
    clearErrorIfField(CreateShipmentValidationField.destinationStop);
    _scheduleLocalAutoSave();
    notifyListeners();
  }

  void addExtraStop(LocationStopDraft stop) {
    _draft = _draft.copyWith(extraStops: [..._draft.extraStops, stop]);
    _scheduleLocalAutoSave();
    notifyListeners();
  }

  void removeExtraStop(int index) {
    final next = [..._draft.extraStops];
    if (index >= 0 && index < next.length) {
      next.removeAt(index);
      _draft = _draft.copyWith(extraStops: next);
      _scheduleLocalAutoSave();
      notifyListeners();
    }
  }

  void adjustMapZoom(double delta) {
    _mapZoom = (_mapZoom + delta).clamp(4.5, 16.0);
    notifyListeners();
  }

  // --- Step 3: Operations, Truck & Pricing ---
  void setTruckType(TruckTypeOption truckType) {
    final allowed = ShipmentDraft.allowedBodiesForTruck(truckType);
    final currentBody = _draft.trailerOrBodyType;
    final keepBody = currentBody != null && allowed.contains(currentBody);

    _draft = _draft.copyWith(
      truckType: truckType,
      trailerOrBodyType: keepBody
          ? currentBody
          : (allowed.isNotEmpty ? allowed.first : null),
      clearTrailerOrBodyType: allowed.isEmpty,
    );
    clearErrorIfField(CreateShipmentValidationField.truckType);
    clearErrorIfField(CreateShipmentValidationField.trailerOrBody);
    clearErrorIfField(CreateShipmentValidationField.customVehicle);
    _scheduleLocalAutoSave();
    notifyListeners();
  }

  void setTrailerOrBody(TrailerOrBodyOption body) {
    _draft = _draft.copyWith(trailerOrBodyType: body);
    clearErrorIfField(CreateShipmentValidationField.trailerOrBody);
    _scheduleLocalAutoSave();
    notifyListeners();
  }

  void toggleAllowAlternativeVehicle(bool value) {
    _draft = _draft.copyWith(allowAlternativeVehicle: value);
    _scheduleLocalAutoSave();
    notifyListeners();
  }

  void setLoadingDateTime(DateTime dt) {
    _draft = _draft.copyWith(loadingDateTimeIso: dt.toIso8601String());
    clearErrorIfField(CreateShipmentValidationField.loadingDate);
    _scheduleLocalAutoSave();
    notifyListeners();
  }

  void setDeliveryDeadline(DateTime dt) {
    _draft = _draft.copyWith(deliveryDeadlineIso: dt.toIso8601String());
    clearErrorIfField(CreateShipmentValidationField.deliveryDate);
    _scheduleLocalAutoSave();
    notifyListeners();
  }

  void setCurrency(CurrencyOption currency) {
    _draft = _draft.copyWith(currency: currency);
    _scheduleLocalAutoSave();
    notifyListeners();
  }

  void setPricingMode(PricingModeOption mode) {
    _draft = _draft.copyWith(pricingMode: mode);
    _scheduleLocalAutoSave();
    notifyListeners();
  }

  // --- Step 4: Attachments ---
  void addSimulatedPhoto(String label) {
    if (_draft.photos.length >= 4) return;
    final photo = DraftPhotoAttachment(
      id: 'photo-${DateTime.now().microsecondsSinceEpoch}',
      label: label,
      sizeLabel: '1.8 MB',
    );
    _draft = _draft.copyWith(photos: [..._draft.photos, photo]);
    clearErrorIfField(CreateShipmentValidationField.photos);
    _scheduleLocalAutoSave();
    notifyListeners();
  }

  void removePhoto(String photoId) {
    final next = _draft.photos.where((p) => p.id != photoId).toList();
    _draft = _draft.copyWith(photos: next);
    _scheduleLocalAutoSave();
    notifyListeners();
  }

  void addSimulatedDocument(String fileName) {
    final doc = DraftDocumentAttachment(
      id: 'doc-${DateTime.now().microsecondsSinceEpoch}',
      fileName: fileName,
      sizeLabel: '2.4 MB',
    );
    _draft = _draft.copyWith(documents: [..._draft.documents, doc]);
    _scheduleLocalAutoSave();
    notifyListeners();
  }

  void removeDocument(String docId) {
    final next = _draft.documents.where((d) => d.id != docId).toList();
    _draft = _draft.copyWith(documents: next);
    _scheduleLocalAutoSave();
    notifyListeners();
  }

  // --- Persistence & Validation ---
  void _scheduleLocalAutoSave() {
    _savedLocallyBanner = false;
    _autoSaveDebounce?.cancel();
    _autoSaveDebounce = Timer(const Duration(milliseconds: 500), () {
      saveLocallyNow();
    });
  }

  Future<void> saveLocallyNow() async {
    if (!_initialized) return;
    _isSavingLocally = true;
    notifyListeners();
    try {
      _draft = await repository.saveLocalDraft(_draft);
      _savedLocallyBanner = true;
    } catch (_) {
      _savedLocallyBanner = false;
    } finally {
      _isSavingLocally = false;
      notifyListeners();
    }
  }

  /// Explicit draft save (accepts empty or partial drafts at any time).
  Future<ShipmentDraft> saveAsDraft({bool forceSave = false}) async {
    _autoSaveDebounce?.cancel();
    _clearActiveError();
    _isSavingOfficial = true;
    notifyListeners();
    try {
      _draft = await repository.saveOfficialDraft(
        _draft,
        forceSave: forceSave,
      );
      _disabledCategorySnapshot =
          _draft.isCategoryDisabled ? _draft.category : null;
      _savedLocallyBanner = true;
      return _draft;
    } finally {
      _isSavingOfficial = false;
      notifyListeners();
    }
  }

  /// Replaces the edited draft with the latest server copy after conflict resolution.
  Future<void> reloadFromServerDraft(ShipmentDraft serverDraft) async {
    _autoSaveDebounce?.cancel();
    final saved = await repository.saveLocalDraft(
      serverDraft.copyWith(hasUnsentLocalChanges: false),
    );
    _draft = saved.copyWith(hasUnsentLocalChanges: false);
    _disabledCategorySnapshot =
        _draft.isCategoryDisabled ? _draft.category : null;
    _savedLocallyBanner = true;
    _syncTextControllersFromDraft();
    _clearActiveError();
    notifyListeners();
  }

  /// Sequential single-error validation triggered ONLY when user taps Save & Review.
  Future<bool> validateAndSaveForReview() async {
    final parsedWeight = double.tryParse(_draft.weightInput.trim());
    final checks =
        <(CreateShipmentValidationField, CreateShipmentStep, CreateShipmentErrorKey?)>[
      (
        CreateShipmentValidationField.category,
        CreateShipmentStep.cargo,
        _draft.category == null ? CreateShipmentErrorKey.selectCategory : null,
      ),
      (
        CreateShipmentValidationField.cargoDetails,
        CreateShipmentStep.cargo,
        (_draft.cargoDescription.trim().isEmpty && _draft.items.isEmpty)
            ? CreateShipmentErrorKey.enterCargoDetails
            : null,
      ),
      (
        CreateShipmentValidationField.weight,
        CreateShipmentStep.cargo,
        (parsedWeight == null || parsedWeight <= 0)
            ? CreateShipmentErrorKey.enterValidWeight
            : null,
      ),
      (
        CreateShipmentValidationField.originStop,
        CreateShipmentStep.locations,
        !(_draft.originStop?.isPopulated ?? false)
            ? CreateShipmentErrorKey.selectOriginStop
            : null,
      ),
      (
        CreateShipmentValidationField.destinationStop,
        CreateShipmentStep.locations,
        !(_draft.destinationStop?.isPopulated ?? false)
            ? CreateShipmentErrorKey.selectDestinationStop
            : null,
      ),
      (
        CreateShipmentValidationField.truckType,
        CreateShipmentStep.operations,
        _draft.truckType == null ? CreateShipmentErrorKey.selectTruckType : null,
      ),
      (
        CreateShipmentValidationField.trailerOrBody,
        CreateShipmentStep.operations,
        ((ShipmentDraft.showsTrailerDropdown(_draft.truckType) ||
                    ShipmentDraft.showsMatchingBodyDropdown(_draft.truckType)) &&
                _draft.trailerOrBodyType == null)
            ? CreateShipmentErrorKey.selectTrailerOrBody
            : null,
      ),
      (
        CreateShipmentValidationField.customVehicle,
        CreateShipmentStep.operations,
        (ShipmentDraft.showsCustomVehicleInput(_draft.truckType) &&
                _draft.customVehicleDescription.trim().isEmpty)
            ? CreateShipmentErrorKey.enterCustomVehicle
            : null,
      ),
      (
        CreateShipmentValidationField.loadingDate,
        CreateShipmentStep.operations,
        _draft.loadingDateTimeIso == null
            ? CreateShipmentErrorKey.selectLoadingDate
            : null,
      ),
      (
        CreateShipmentValidationField.deliveryDate,
        CreateShipmentStep.operations,
        _draft.deliveryDeadlineIso == null
            ? CreateShipmentErrorKey.selectDeliveryDate
            : null,
      ),
      (
        CreateShipmentValidationField.photos,
        CreateShipmentStep.attachments,
        _draft.photos.isEmpty
            ? CreateShipmentErrorKey.uploadAtLeastOnePhoto
            : null,
      ),
    ];

    for (final (field, step, errorKey) in checks) {
      if (errorKey != null) {
        _currentStep = step;
        _activeErrorField = field;
        _activeErrorKey = errorKey;
        notifyListeners();
        return false;
      }
    }

    _clearActiveError();
    await saveAsDraft();
    return true;
  }

  @override
  void dispose() {
    _autoSaveDebounce?.cancel();
    descriptionFocusNode.removeListener(_onDescriptionFocus);
    weightFocusNode.removeListener(_onWeightFocus);
    customVehicleFocusNode.removeListener(_onCustomVehicleFocus);

    descriptionFocusNode.dispose();
    weightFocusNode.dispose();
    customVehicleFocusNode.dispose();

    descriptionController.dispose();
    weightController.dispose();
    customVehicleController.dispose();
    declaredValueController.dispose();
    locationSearchController.dispose();
    super.dispose();
  }
}
