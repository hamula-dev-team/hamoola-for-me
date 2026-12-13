import 'dart:async';

import 'package:material_ui/material_ui.dart';

import 'package:shipper_app/core/storage/database/shipper_local_db.dart';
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
  }) {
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

    final now = DateTime.now();
    final sanaa = YemeniCityOption.byId('sanaa')!;
    final aden = YemeniCityOption.byId('aden')!;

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
            cityId: sanaa.id,
            cityNameAr: sanaa.nameAr,
            cityNameEn: sanaa.nameEn,
            address: sanaa.defaultAddressAr,
            contactName: '',
            contactPhone: '',
            latitude: sanaa.coordinates.latitude,
            longitude: sanaa.coordinates.longitude,
          ),
          destinationStop: LocationStopDraft(
            cityId: aden.id,
            cityNameAr: aden.nameAr,
            cityNameEn: aden.nameEn,
            address: aden.defaultAddressAr,
            contactName: '',
            contactPhone: '',
            latitude: aden.coordinates.latitude,
            longitude: aden.coordinates.longitude,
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

  List<YemeniCityOption> get filteredCities {
    final q = _locationSearchQuery.trim().toLowerCase();
    if (q.isEmpty) return YemeniCityOption.presets;
    return YemeniCityOption.presets.where((city) {
      return city.nameAr.toLowerCase().contains(q) ||
          city.nameEn.toLowerCase().contains(q);
    }).toList();
  }

  void selectQuickCity({
    required YemeniCityOption city,
    required bool isArabic,
    required bool asOrigin,
  }) {
    final existing = asOrigin ? _draft.originStop : _draft.destinationStop;
    final stop = LocationStopDraft(
      cityId: city.id,
      cityNameAr: city.nameAr,
      cityNameEn: city.nameEn,
      address: city.defaultAddress(isArabic),
      contactName: existing?.contactName ?? '',
      contactPhone: existing?.contactPhone ?? '',
      latitude: city.coordinates.latitude,
      longitude: city.coordinates.longitude,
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
