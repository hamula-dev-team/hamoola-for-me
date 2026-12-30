import 'dart:convert';
import 'dart:typed_data';

import 'package:driver_app/features/verification/data/driver_photo_capture_service.dart';
import 'package:driver_app/features/verification/data/driver_verification_repository.dart';
import 'package:driver_app/features/verification/domain/driver_verification_models.dart';
import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';

enum VerifyDriverField {
  firstName,
  secondName,
  thirdName,
  lastName,
  nationalityCode,
  idNumber,
  issuingAuthority,
  issueDate,
  expiryDate,
  placeOfBirth,
  birthDate,
  idFront,
  idBack,
  selfieWithId,
  licenseNumber,
  licenseCategory,
  licenseExpiryDate,
  licenseFront,
  licenseBack,
  commercialGuarantee,
}

enum VerifyDriverErrorKey {
  requiredField,
  invalidNameLength,
  invalidIdNumber,
  underAge,
  issueDateBeforeBirth,
  expiryBeforeIssue,
  expiredDate,
  licenseTooLong,
  attachmentRequired,
  noChanges,
}

/// Manages DriverApp parallel KYC submission (`PERSONAL_ID + DRIVER`) with Rule 09.
class VerifyDriverController extends ChangeNotifier {
  VerifyDriverController({
    required this.repository,
    required this.photoCaptureService,
    this.profileSection,
  }) {
    firstNameFocusNode.addListener(
      _handleFocus(VerifyDriverField.firstName, firstNameFocusNode),
    );
    secondNameFocusNode.addListener(
      _handleFocus(VerifyDriverField.secondName, secondNameFocusNode),
    );
    thirdNameFocusNode.addListener(
      _handleFocus(VerifyDriverField.thirdName, thirdNameFocusNode),
    );
    lastNameFocusNode.addListener(
      _handleFocus(VerifyDriverField.lastName, lastNameFocusNode),
    );
    idNumberFocusNode.addListener(
      _handleFocus(VerifyDriverField.idNumber, idNumberFocusNode),
    );
    issuingAuthorityFocusNode.addListener(
      _handleFocus(
        VerifyDriverField.issuingAuthority,
        issuingAuthorityFocusNode,
      ),
    );
    placeOfBirthFocusNode.addListener(
      _handleFocus(VerifyDriverField.placeOfBirth, placeOfBirthFocusNode),
    );
    licenseNumberFocusNode.addListener(
      _handleFocus(VerifyDriverField.licenseNumber, licenseNumberFocusNode),
    );
  }

  final DriverVerificationRepository repository;
  final DriverPhotoCaptureService photoCaptureService;
  final DriverProfileDocumentSection? profileSection;

  final TextEditingController firstNameController = TextEditingController();
  final TextEditingController secondNameController = TextEditingController();
  final TextEditingController thirdNameController = TextEditingController();
  final TextEditingController lastNameController = TextEditingController();
  final TextEditingController idNumberController = TextEditingController();
  final TextEditingController issuingAuthorityController =
      TextEditingController();
  final TextEditingController placeOfBirthController = TextEditingController();
  final TextEditingController licenseNumberController = TextEditingController();

  final FocusNode firstNameFocusNode = FocusNode();
  final FocusNode secondNameFocusNode = FocusNode();
  final FocusNode thirdNameFocusNode = FocusNode();
  final FocusNode lastNameFocusNode = FocusNode();
  final FocusNode idNumberFocusNode = FocusNode();
  final FocusNode issuingAuthorityFocusNode = FocusNode();
  final FocusNode placeOfBirthFocusNode = FocusNode();
  final FocusNode licenseNumberFocusNode = FocusNode();

  String _driverType = 'INDEPENDENT';
  String _licenseCategory = 'HEAVY_TRANSPORT';
  String? _nationalityCode = 'YE';
  DateTime? _issueDate;
  DateTime? _expiryDate;
  DateTime? _birthDate;
  DateTime? _licenseExpiryDate;

  List<DriverNationalityItem> _nationalities = const [];
  DriverVerificationState? _remoteState;
  DriverApiFailure<dynamic>? _loadFailure;
  final Map<DriverPhotoSlot, CapturedDriverDocument> _photos = {};
  final Map<DriverPhotoSlot, Uint8List> _remotePhotos = {};
  final Set<DriverPhotoSlot> _loadingRemotePhotos = {};
  final Set<DriverPhotoSlot> _failedRemotePhotos = {};
  bool _disposed = false;

  bool _isLoading = false;
  bool _isSubmitting = false;
  VerifyDriverField? _activeErrorField;
  VerifyDriverErrorKey? _activeErrorKey;

  String get driverType => _driverType;
  bool get isIndependent => _driverType == 'INDEPENDENT';
  String get licenseCategory => _licenseCategory;
  String? get nationalityCode => _nationalityCode;
  DateTime? get issueDate => _issueDate;
  DateTime? get expiryDate => _expiryDate;
  DateTime? get birthDate => _birthDate;
  DateTime? get licenseExpiryDate => _licenseExpiryDate;
  List<DriverNationalityItem> get nationalities => _nationalities;
  DriverVerificationState? get remoteState => _remoteState;
  DriverApiFailure<dynamic>? get loadFailure => _loadFailure;
  bool get isLoading => _isLoading;
  bool get isSubmitting => _isSubmitting;

  DriverVerificationSectionStatus? get activeSectionStatus {
    final sec = profileSection;
    if (sec == null) return null;
    return _remoteState?.sectionFor(sec.sectionType);
  }

  bool _isSectionExpiringOrExpired(
    DriverProfileDocumentSection section,
    DriverVerificationSectionStatus status,
  ) {
    if (status.isExpiringSoon || status.isExpired) return true;
    final state = _remoteState;
    if (state == null || (!state.isExpiringSoon && !state.isExpired)) {
      return false;
    }
    final nowUtc = DateTime.now().toUtc();
    final today = DateTime(nowUtc.year, nowUtc.month, nowUtc.day);
    final alertThreshold = today.add(const Duration(days: 30));
    switch (section) {
      case DriverProfileDocumentSection.nationalId:
        if (_expiryDate != null) {
          return !_expiryDate!.isAfter(alertThreshold);
        }
        return true;
      case DriverProfileDocumentSection.drivingLicense:
        if (_licenseExpiryDate != null) {
          return !_licenseExpiryDate!.isAfter(alertThreshold);
        }
        return true;
      case DriverProfileDocumentSection.commercialGuarantee:
        return false;
    }
  }

  bool get isRenewalMode {
    final state = _remoteState;
    if (state == null) return false;
    final sec = profileSection;
    if (sec != null) {
      final secStatus = state.sectionFor(sec.sectionType);
      if (secStatus != null) {
        return secStatus.isApproved &&
            _isSectionExpiringOrExpired(sec, secStatus);
      }
    }
    return state.isApproved && (state.isExpiringSoon || state.isExpired);
  }

  bool get isSubmittedReadOnly {
    final state = _remoteState;
    if (state == null) return false;
    final secStatus = activeSectionStatus;
    if (secStatus != null) {
      return secStatus.isUnderReview;
    }
    return state.isUnderReview || state.isLockedForReview;
  }

  bool get isFinalRejectedReadOnly {
    final state = _remoteState;
    if (state == null) return false;
    final secStatus = activeSectionStatus;
    if (secStatus != null) {
      return secStatus.isFinalRejection;
    }
    if (!state.isRejected) return false;
    if (state.sections.isNotEmpty) {
      return state.sections.every((s) => !s.isRetryRejection);
    }
    return !state.canEdit;
  }

  bool get showPhotoSection {
    final state = _remoteState;
    if (state == null) return true;
    final sec = profileSection;
    if (sec != null) {
      final secStatus = state.sectionFor(sec.sectionType);
      if (secStatus != null) {
        if (secStatus.isApproved &&
            !_isSectionExpiringOrExpired(sec, secStatus)) {
          return false;
        }
        return true;
      }
    }
    if (state.isApproved && !state.isExpiringSoon && !state.isExpired) {
      return false;
    }
    return true;
  }

  bool get isFleetGuaranteeBlocked =>
      profileSection == DriverProfileDocumentSection.commercialGuarantee &&
      !isIndependent;

  bool get isLocked {
    if (isFleetGuaranteeBlocked) return true;
    final state = _remoteState;
    if (state == null) return false;
    final sec = profileSection;
    if (sec != null) {
      final secStatus = state.sectionFor(sec.sectionType);
      if (secStatus != null) {
        if (secStatus.isUnderReview || secStatus.isFinalRejection) {
          return true;
        }
        if (secStatus.isRetryRejection) {
          return false;
        }
        if (secStatus.isApproved) {
          return !_isSectionExpiringOrExpired(sec, secStatus);
        }
      }
    }
    if (state.isUnderReview || state.isLockedForReview) return true;
    if (isFinalRejectedReadOnly) return true;
    if (state.isRejected) return false;
    if (state.isApproved) {
      return !state.isExpiringSoon && !state.isExpired;
    }
    return false;
  }

  bool get isApprovedValidReadOnly => !showPhotoSection && isLocked;

  bool get isAlreadyVerified => _remoteState?.isAlreadyVerified ?? false;
  VerifyDriverField? get activeErrorField => _activeErrorField;
  VerifyDriverErrorKey? get activeErrorKey => _activeErrorKey;

  VoidCallback _handleFocus(VerifyDriverField field, FocusNode node) {
    return () {
      if (node.hasFocus) {
        clearErrorIfField(field);
      }
    };
  }

  CapturedDriverDocument? photoFor(DriverPhotoSlot slot) => _photos[slot];
  Uint8List? remotePhotoFor(DriverPhotoSlot slot) => _remotePhotos[slot];
  bool isRemotePhotoLoading(DriverPhotoSlot slot) =>
      _loadingRemotePhotos.contains(slot);
  bool hasRemotePhotoError(DriverPhotoSlot slot) =>
      _failedRemotePhotos.contains(slot);

  bool hasDoc(DriverPhotoSlot slot) {
    if (_photos.containsKey(slot)) return true;
    if (isRenewalMode) return false;
    return _remotePhotos.containsKey(slot) ||
        (_remoteState?.existingDocumentTypes.contains(slot.documentType) ??
            false);
  }

  void clearErrorIfField(VerifyDriverField field) {
    if (_activeErrorField == field) {
      _activeErrorField = null;
      _activeErrorKey = null;
      notifyListeners();
    }
  }

  void setDriverType(String type) {
    if (isLocked) return;
    _driverType = type == 'FLEET' ? 'FLEET' : 'INDEPENDENT';
    if (_driverType == 'FLEET' &&
        _activeErrorField == VerifyDriverField.commercialGuarantee) {
      _activeErrorField = null;
      _activeErrorKey = null;
    }
    notifyListeners();
  }

  void setLicenseCategory(String category) {
    if (isLocked) return;
    _licenseCategory = category;
    clearErrorIfField(VerifyDriverField.licenseCategory);
    notifyListeners();
  }

  void setNationalityCode(String code) {
    if (isLocked) return;
    _nationalityCode = code;
    clearErrorIfField(VerifyDriverField.nationalityCode);
    notifyListeners();
  }

  void setDate(VerifyDriverField field, DateTime date) {
    final normalized = DateTime(date.year, date.month, date.day);
    switch (field) {
      case VerifyDriverField.issueDate:
        _issueDate = normalized;
      case VerifyDriverField.expiryDate:
        _expiryDate = normalized;
      case VerifyDriverField.birthDate:
        _birthDate = normalized;
      case VerifyDriverField.licenseExpiryDate:
        _licenseExpiryDate = normalized;
      default:
        return;
    }
    clearErrorIfField(field);
    notifyListeners();
  }

  Future<void> loadInitial() async {
    _isLoading = true;
    _loadFailure = null;
    notifyListeners();

    final results = await Future.wait<dynamic>([
      repository.fetchNationalities(),
      repository.fetchMyDriverVerification(),
    ]);

    _isLoading = false;

    final natRes = results[0] as DriverApiResult<List<DriverNationalityItem>>;
    if (natRes case DriverApiOk<List<DriverNationalityItem>>(:final value)) {
      _nationalities = value;
      if (value.isNotEmpty &&
          (_nationalityCode == null ||
              !value.any((n) => n.code == _nationalityCode))) {
        _nationalityCode = value.first.code;
      }
    } else if (natRes case final DriverApiFailure<List<DriverNationalityItem>> failure) {
      _loadFailure ??= failure;
    }

    final drvRes = results[1] as DriverApiResult<DriverVerificationState>;
    if (drvRes case DriverApiOk<DriverVerificationState>(:final value)) {
      _remoteState = value;
      _remotePhotos.clear();
      _loadingRemotePhotos.clear();
      _failedRemotePhotos.clear();
      final id = value.personalIdDraft;
      if (id != null) {
        firstNameController.text = id.firstName ?? '';
        secondNameController.text = id.secondName ?? '';
        thirdNameController.text = id.thirdName ?? '';
        lastNameController.text = id.lastName ?? '';
        if (id.nationalityCode != null && id.nationalityCode!.isNotEmpty) {
          _nationalityCode = id.nationalityCode;
        }
        idNumberController.text = id.idNumber ?? '';
        issuingAuthorityController.text = id.idIssuingAuthority ?? '';
        _issueDate = id.idIssueDate;
        _expiryDate = id.idExpiryDate;
        placeOfBirthController.text = id.placeOfBirth ?? '';
        _birthDate = id.dateOfBirth;
      }
      final drv = value.driverDraft;
      if (drv != null) {
        if (drv.driverType != null && drv.driverType!.isNotEmpty) {
          _driverType = drv.driverType!.toUpperCase();
        }
        licenseNumberController.text = drv.licenseNumber ?? '';
        if (drv.licenseCategory != null && drv.licenseCategory!.isNotEmpty) {
          _licenseCategory = drv.licenseCategory!;
        }
        _licenseExpiryDate = drv.licenseExpiryDate;
      }
      notifyListeners();
      if (showPhotoSection && value.documents.isNotEmpty) {
        await _loadProtectedRemotePhotos(value);
      }
      return;
    } else if (drvRes case final DriverApiFailure<DriverVerificationState> failure) {
      _loadFailure = failure;
    }
    notifyListeners();
  }

  List<DriverPhotoSlot> _visibleSlotsForCurrentMode() {
    switch (profileSection) {
      case DriverProfileDocumentSection.nationalId:
        return const [
          DriverPhotoSlot.idFront,
          DriverPhotoSlot.idBack,
          DriverPhotoSlot.selfieWithId,
        ];
      case DriverProfileDocumentSection.drivingLicense:
        return const [
          DriverPhotoSlot.licenseFront,
          DriverPhotoSlot.licenseBack,
        ];
      case DriverProfileDocumentSection.commercialGuarantee:
        return const [DriverPhotoSlot.commercialGuarantee];
      case null:
        return DriverPhotoSlot.values;
    }
  }

  Future<void> _loadProtectedRemotePhotos(DriverVerificationState state) async {
    final slots = _visibleSlotsForCurrentMode();
    final futures = <Future<void>>[];
    for (final slot in slots) {
      final doc = state.documentFor(slot);
      if (doc == null) continue;
      final path = doc.effectiveStreamPath;
      if (path.isEmpty) continue;
      _loadingRemotePhotos.add(slot);
      futures.add(() async {
        final res = await repository.fetchDocumentBytes(path);
        if (_disposed) return;
        _loadingRemotePhotos.remove(slot);
        switch (res) {
          case DriverApiOk<Uint8List>(:final value):
            _remotePhotos[slot] = value;
            _failedRemotePhotos.remove(slot);
          case DriverApiFailure<Uint8List>():
            _failedRemotePhotos.add(slot);
        }
      }());
    }
    if (futures.isEmpty) return;
    notifyListeners();
    await Future.wait(futures);
    if (!_disposed) {
      notifyListeners();
    }
  }

  static const String pendingSlotPrefKey = 'hamoola_driver_pending_photo_slot';
  static const String pendingStepPrefKey = 'hamoola_driver_pending_verify_step';
  static const String pendingDraftPrefKey =
      'hamoola_driver_pending_verify_draft';

  Future<void> savePendingCameraContext(DriverPhotoSlot slot, int step) async {
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString(pendingSlotPrefKey, slot.name);
      await prefs.setInt(pendingStepPrefKey, step);
      await prefs.setString(
        pendingDraftPrefKey,
        jsonEncode(<String, dynamic>{
          'driverType': _driverType,
          'licenseCategory': _licenseCategory,
          'nationalityCode': _nationalityCode,
          'firstName': firstNameController.text,
          'secondName': secondNameController.text,
          'thirdName': thirdNameController.text,
          'lastName': lastNameController.text,
          'idNumber': idNumberController.text,
          'issuingAuthority': issuingAuthorityController.text,
          'placeOfBirth': placeOfBirthController.text,
          'licenseNumber': licenseNumberController.text,
          'issueDate': _issueDate?.toIso8601String(),
          'expiryDate': _expiryDate?.toIso8601String(),
          'birthDate': _birthDate?.toIso8601String(),
          'licenseExpiryDate': _licenseExpiryDate?.toIso8601String(),
        }),
      );
    } catch (_) {
      // Best-effort draft persistence for low-RAM camera recovery.
    }
  }

  Future<int?> recoverPendingPhotoIfNeeded() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final slotName = prefs.getString(pendingSlotPrefKey);
      if (slotName == null || slotName.isEmpty) return null;

      final savedStep = prefs.getInt(pendingStepPrefKey);
      final draftJson = prefs.getString(pendingDraftPrefKey);
      if (draftJson != null && draftJson.isNotEmpty) {
        final decoded = jsonDecode(draftJson);
        if (decoded is Map<String, dynamic>) {
          _driverType =
              (decoded['driverType']?.toString() == 'FLEET') ? 'FLEET' : 'INDEPENDENT';
          if (decoded['licenseCategory'] != null) {
            _licenseCategory = decoded['licenseCategory'].toString();
          }
          if (decoded['nationalityCode'] != null) {
            _nationalityCode = decoded['nationalityCode'].toString();
          }
          firstNameController.text = decoded['firstName']?.toString() ?? '';
          secondNameController.text = decoded['secondName']?.toString() ?? '';
          thirdNameController.text = decoded['thirdName']?.toString() ?? '';
          lastNameController.text = decoded['lastName']?.toString() ?? '';
          idNumberController.text = decoded['idNumber']?.toString() ?? '';
          issuingAuthorityController.text =
              decoded['issuingAuthority']?.toString() ?? '';
          placeOfBirthController.text =
              decoded['placeOfBirth']?.toString() ?? '';
          licenseNumberController.text =
              decoded['licenseNumber']?.toString() ?? '';
          _issueDate = DateTime.tryParse(decoded['issueDate']?.toString() ?? '');
          _expiryDate =
              DateTime.tryParse(decoded['expiryDate']?.toString() ?? '');
          _birthDate = DateTime.tryParse(decoded['birthDate']?.toString() ?? '');
          _licenseExpiryDate =
              DateTime.tryParse(decoded['licenseExpiryDate']?.toString() ?? '');
        }
      }

      DriverPhotoSlot? matchedSlot;
      for (final s in DriverPhotoSlot.values) {
        if (s.name == slotName) {
          matchedSlot = s;
          break;
        }
      }

      await prefs.remove(pendingSlotPrefKey);

      if (matchedSlot != null) {
        final recovered =
            await photoCaptureService.recoverLostDocument(matchedSlot);
        if (recovered != null) {
          _photos[matchedSlot] = recovered;
        }
      }
      notifyListeners();
      return savedStep;
    } catch (_) {
      return null;
    }
  }

  Future<void> clearPendingRecovery() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.remove(pendingSlotPrefKey);
      await prefs.remove(pendingStepPrefKey);
      await prefs.remove(pendingDraftPrefKey);
    } catch (_) {
      // Ignore cleanup errors.
    }
  }

  Future<void> attachDocument({
    required DriverPhotoSlot slot,
    required DriverPhotoCaptureSource source,
  }) async {
    if (isLocked || _isSubmitting) return;
    try {
      final doc = await photoCaptureService.captureDocument(
        slot: slot,
        source: source,
      );
      if (doc == null) return;
      _photos[slot] = doc;
      final field = switch (slot) {
        DriverPhotoSlot.idFront => VerifyDriverField.idFront,
        DriverPhotoSlot.idBack => VerifyDriverField.idBack,
        DriverPhotoSlot.selfieWithId => VerifyDriverField.selfieWithId,
        DriverPhotoSlot.licenseFront => VerifyDriverField.licenseFront,
        DriverPhotoSlot.licenseBack => VerifyDriverField.licenseBack,
        DriverPhotoSlot.commercialGuarantee =>
          VerifyDriverField.commercialGuarantee,
      };
      clearErrorIfField(field);
      notifyListeners();
    } finally {
      try {
        final prefs = await SharedPreferences.getInstance();
        await prefs.remove(pendingSlotPrefKey);
      } catch (_) {}
    }
  }

  void removeDocument(DriverPhotoSlot slot) {
    if (isLocked || _isSubmitting) return;
    if (_photos.remove(slot) != null) {
      notifyListeners();
    }
  }

  bool validateIdentityStep() {
    if (isAlreadyVerified) return true;
    final todayUtc = DateTime.now().toUtc();
    final today = DateTime(todayUtc.year, todayUtc.month, todayUtc.day);
    return _validateIdentityFields(today);
  }

  bool _validateIdentityFields(DateTime today) {
    final nameChecks = <(TextEditingController, VerifyDriverField)>[
      (firstNameController, VerifyDriverField.firstName),
      (secondNameController, VerifyDriverField.secondName),
      (thirdNameController, VerifyDriverField.thirdName),
      (lastNameController, VerifyDriverField.lastName),
    ];
    for (final check in nameChecks) {
      final normalized = check.$1.text.trim().replaceAll(RegExp(r'\s+'), ' ');
      if (normalized.isEmpty) {
        _fail(check.$2, VerifyDriverErrorKey.requiredField);
        return false;
      }
      if (normalized.length < 2 || normalized.length > 50) {
        _fail(check.$2, VerifyDriverErrorKey.invalidNameLength);
        return false;
      }
    }
    if ((_nationalityCode ?? '').isEmpty) {
      _fail(
        VerifyDriverField.nationalityCode,
        VerifyDriverErrorKey.requiredField,
      );
      return false;
    }
    final rawId = idNumberController.text.trim();
    if (rawId.isEmpty) {
      _fail(VerifyDriverField.idNumber, VerifyDriverErrorKey.requiredField);
      return false;
    }
    if (rawId.length > 30 || !RegExp(r'^[A-Za-z0-9-]+$').hasMatch(rawId)) {
      _fail(VerifyDriverField.idNumber, VerifyDriverErrorKey.invalidIdNumber);
      return false;
    }
    if (issuingAuthorityController.text.trim().isEmpty) {
      _fail(
        VerifyDriverField.issuingAuthority,
        VerifyDriverErrorKey.requiredField,
      );
      return false;
    }
    if (_birthDate == null) {
      _fail(VerifyDriverField.birthDate, VerifyDriverErrorKey.requiredField);
      return false;
    }
    final minAdultBirthDate = DateTime(today.year - 18, today.month, today.day);
    if (_birthDate!.isAfter(minAdultBirthDate)) {
      _fail(VerifyDriverField.birthDate, VerifyDriverErrorKey.underAge);
      return false;
    }
    if (_issueDate == null) {
      _fail(VerifyDriverField.issueDate, VerifyDriverErrorKey.requiredField);
      return false;
    }
    if (!_issueDate!.isAfter(_birthDate!) || _issueDate!.isAfter(today)) {
      _fail(
        VerifyDriverField.issueDate,
        VerifyDriverErrorKey.issueDateBeforeBirth,
      );
      return false;
    }
    if (_expiryDate == null) {
      _fail(VerifyDriverField.expiryDate, VerifyDriverErrorKey.requiredField);
      return false;
    }
    if (!_expiryDate!.isAfter(_issueDate!)) {
      _fail(
        VerifyDriverField.expiryDate,
        VerifyDriverErrorKey.expiryBeforeIssue,
      );
      return false;
    }
    if (_expiryDate!.isBefore(today)) {
      _fail(VerifyDriverField.expiryDate, VerifyDriverErrorKey.expiredDate);
      return false;
    }
    if (placeOfBirthController.text.trim().isEmpty) {
      _fail(VerifyDriverField.placeOfBirth, VerifyDriverErrorKey.requiredField);
      return false;
    }
    for (final slotCheck in <(DriverPhotoSlot, VerifyDriverField)>[
      (DriverPhotoSlot.idFront, VerifyDriverField.idFront),
      (DriverPhotoSlot.idBack, VerifyDriverField.idBack),
      (DriverPhotoSlot.selfieWithId, VerifyDriverField.selfieWithId),
    ]) {
      if (!hasDoc(slotCheck.$1)) {
        _fail(slotCheck.$2, VerifyDriverErrorKey.attachmentRequired);
        return false;
      }
    }
    _activeErrorField = null;
    _activeErrorKey = null;
    notifyListeners();
    return true;
  }

  Future<DriverApiResult<DriverVerificationState>?> submit({
    bool includeIdentity = true,
    bool includeLicense = true,
    bool includeCommercialGuarantee = true,
  }) async {
    if (isLocked || _isSubmitting) return null;

    final todayUtc = DateTime.now().toUtc();
    final today = DateTime(todayUtc.year, todayUtc.month, todayUtc.day);
    final isSingleIdentityUpdate =
        includeIdentity && !includeLicense && !includeCommercialGuarantee;
    final shouldSendIdentity =
        includeIdentity && (!isAlreadyVerified || isSingleIdentityUpdate);

    if (shouldSendIdentity && !_validateIdentityFields(today)) {
      return null;
    }

    if (includeLicense) {
      final licenseNumber = licenseNumberController.text.trim();
      if (licenseNumber.isEmpty) {
        return _fail(
          VerifyDriverField.licenseNumber,
          VerifyDriverErrorKey.requiredField,
        );
      }
      if (licenseNumber.length > 50) {
        return _fail(
          VerifyDriverField.licenseNumber,
          VerifyDriverErrorKey.licenseTooLong,
        );
      }
      if (_licenseExpiryDate == null) {
        return _fail(
          VerifyDriverField.licenseExpiryDate,
          VerifyDriverErrorKey.requiredField,
        );
      }
      if (!_licenseExpiryDate!.isAfter(today) &&
          (isRenewalMode || _licenseExpiryDate!.isBefore(today))) {
        return _fail(
          VerifyDriverField.licenseExpiryDate,
          VerifyDriverErrorKey.expiredDate,
        );
      }
      if (!hasDoc(DriverPhotoSlot.licenseFront)) {
        return _fail(
          VerifyDriverField.licenseFront,
          VerifyDriverErrorKey.attachmentRequired,
        );
      }
      if (!hasDoc(DriverPhotoSlot.licenseBack)) {
        return _fail(
          VerifyDriverField.licenseBack,
          VerifyDriverErrorKey.attachmentRequired,
        );
      }
    }

    if (includeCommercialGuarantee &&
        isIndependent &&
        !hasDoc(DriverPhotoSlot.commercialGuarantee)) {
      return _fail(
        VerifyDriverField.commercialGuarantee,
        VerifyDriverErrorKey.attachmentRequired,
      );
    }

    final effectiveLicenseExpiry =
        _licenseExpiryDate ?? _remoteState?.driverDraft?.licenseExpiryDate;
    if (effectiveLicenseExpiry == null) {
      return _fail(
        VerifyDriverField.licenseExpiryDate,
        VerifyDriverErrorKey.requiredField,
      );
    }

    _activeErrorField = null;
    _activeErrorKey = null;
    _isSubmitting = true;
    notifyListeners();

    String? fmtDate(DateTime? d) => d == null
        ? null
        : '${d.year.toString().padLeft(4, '0')}-'
            '${d.month.toString().padLeft(2, '0')}-'
            '${d.day.toString().padLeft(2, '0')}';

    final uploadDocs = Map<DriverPhotoSlot, CapturedDriverDocument>.from(_photos);
    if (!isRenewalMode) {
      final candidateSlots = <DriverPhotoSlot>[
        if (shouldSendIdentity) ...[
          DriverPhotoSlot.idFront,
          DriverPhotoSlot.idBack,
          DriverPhotoSlot.selfieWithId,
        ],
        if (includeLicense) ...[
          DriverPhotoSlot.licenseFront,
          DriverPhotoSlot.licenseBack,
        ],
        if (includeCommercialGuarantee && isIndependent)
          DriverPhotoSlot.commercialGuarantee,
      ];
      for (final slot in candidateSlots) {
        if (!uploadDocs.containsKey(slot) && _remotePhotos.containsKey(slot)) {
          final remoteDoc = _remoteState?.documentFor(slot);
          uploadDocs[slot] = CapturedDriverDocument(
            slot: slot,
            bytes: _remotePhotos[slot]!,
            mimeType: remoteDoc?.mimeType ?? 'image/jpeg',
            fileName: '${slot.formFieldName}.jpg',
          );
        }
      }
    }

    final res = await repository.submitDriverVerification(
      driverType: _driverType,
      licenseNumber: licenseNumberController.text.trim(),
      licenseCategory: _licenseCategory,
      licenseExpiryDate: fmtDate(effectiveLicenseExpiry)!,
      firstName: shouldSendIdentity ? firstNameController.text.trim() : null,
      secondName: shouldSendIdentity ? secondNameController.text.trim() : null,
      thirdName: shouldSendIdentity ? thirdNameController.text.trim() : null,
      lastName: shouldSendIdentity ? lastNameController.text.trim() : null,
      nationalityCode: shouldSendIdentity ? _nationalityCode : null,
      idNumber: shouldSendIdentity ? idNumberController.text.trim() : null,
      idIssuingAuthority:
          shouldSendIdentity ? issuingAuthorityController.text.trim() : null,
      idIssueDate: shouldSendIdentity ? fmtDate(_issueDate) : null,
      idExpiryDate: shouldSendIdentity ? fmtDate(_expiryDate) : null,
      placeOfBirth:
          shouldSendIdentity ? placeOfBirthController.text.trim() : null,
      dateOfBirth: shouldSendIdentity ? fmtDate(_birthDate) : null,
      documents: uploadDocs,
    );

    _isSubmitting = false;
    if (res case DriverApiOk<DriverVerificationState>(:final value)) {
      _remoteState = value;
      _photos.clear();
      _remotePhotos.clear();
    }
    notifyListeners();
    return res;
  }

  Null _fail(VerifyDriverField field, VerifyDriverErrorKey key) {
    _activeErrorField = field;
    _activeErrorKey = key;
    notifyListeners();
    return null;
  }

  @override
  void dispose() {
    _disposed = true;
    _photos.clear();
    _remotePhotos.clear();
    _loadingRemotePhotos.clear();
    _failedRemotePhotos.clear();
    firstNameFocusNode.dispose();
    secondNameFocusNode.dispose();
    thirdNameFocusNode.dispose();
    lastNameFocusNode.dispose();
    idNumberFocusNode.dispose();
    issuingAuthorityFocusNode.dispose();
    placeOfBirthFocusNode.dispose();
    licenseNumberFocusNode.dispose();
    firstNameController.dispose();
    secondNameController.dispose();
    thirdNameController.dispose();
    lastNameController.dispose();
    idNumberController.dispose();
    issuingAuthorityController.dispose();
    placeOfBirthController.dispose();
    licenseNumberController.dispose();
    super.dispose();
  }
}
