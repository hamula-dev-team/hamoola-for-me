import 'dart:convert';

import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'package:shipper_app/core/validation/form_validators.dart';
import 'package:shipper_app/features/verification/data/identity_photo_capture_service.dart';
import 'package:shipper_app/features/verification/domain/verification_models.dart';

/// Ordered fields on [VerifyIdentityScreen] following top-to-bottom RTL/LTR reading order.
enum VerifyIdentityField {
  firstName,
  secondName,
  thirdName,
  lastName,
  nationality,
  idNumber,
  issuingAuthority,
  issueDate,
  expiryDate,
  placeOfBirth,
  birthDate,
  frontPhoto,
  backPhoto,
  selfiePhoto,
}

/// Nationality catalog options aligned with Backend `identity.arab_nationalities`.
class NationalityOption {
  const NationalityOption(this.code);
  final String code;

  static const List<NationalityOption> defaults = <NationalityOption>[
    NationalityOption('YE'),
    NationalityOption('SA'),
    NationalityOption('AE'),
    NationalityOption('OM'),
  ];
}

/// State controller for [VerifyIdentityScreen] enforcing Rule 09 sequential validation.
class VerifyIdentityController extends ChangeNotifier {
  VerifyIdentityController({
    String? initialFirstName,
    String? initialSecondName,
    String? initialThirdName,
    String? initialLastName,
  }) {
    if (initialFirstName != null && initialFirstName.trim().isNotEmpty) {
      firstNameController.text = initialFirstName.trim();
    }
    if (initialSecondName != null && initialSecondName.trim().isNotEmpty) {
      secondNameController.text = initialSecondName.trim();
    }
    if (initialThirdName != null && initialThirdName.trim().isNotEmpty) {
      thirdNameController.text = initialThirdName.trim();
    }
    if (initialLastName != null && initialLastName.trim().isNotEmpty) {
      lastNameController.text = initialLastName.trim();
    }

    firstNameFocusNode.addListener(_handleFocus(VerifyIdentityField.firstName, firstNameFocusNode));
    secondNameFocusNode.addListener(_handleFocus(VerifyIdentityField.secondName, secondNameFocusNode));
    thirdNameFocusNode.addListener(_handleFocus(VerifyIdentityField.thirdName, thirdNameFocusNode));
    lastNameFocusNode.addListener(_handleFocus(VerifyIdentityField.lastName, lastNameFocusNode));
    idNumberFocusNode.addListener(_handleFocus(VerifyIdentityField.idNumber, idNumberFocusNode));
    issuingAuthorityFocusNode.addListener(_handleFocus(VerifyIdentityField.issuingAuthority, issuingAuthorityFocusNode));
    placeOfBirthFocusNode.addListener(_handleFocus(VerifyIdentityField.placeOfBirth, placeOfBirthFocusNode));
  }

  final TextEditingController firstNameController = TextEditingController();
  final TextEditingController secondNameController = TextEditingController();
  final TextEditingController thirdNameController = TextEditingController();
  final TextEditingController lastNameController = TextEditingController();
  final TextEditingController idNumberController = TextEditingController();
  final TextEditingController issuingAuthorityController = TextEditingController();
  final TextEditingController placeOfBirthController = TextEditingController();

  final FocusNode firstNameFocusNode = FocusNode();
  final FocusNode secondNameFocusNode = FocusNode();
  final FocusNode thirdNameFocusNode = FocusNode();
  final FocusNode lastNameFocusNode = FocusNode();
  final FocusNode idNumberFocusNode = FocusNode();
  final FocusNode issuingAuthorityFocusNode = FocusNode();
  final FocusNode placeOfBirthFocusNode = FocusNode();

  String? _nationalityCode;
  DateTime? _issueDate;
  DateTime? _expiryDate;
  DateTime? _birthDate;
  final Map<IdentityPhotoSlot, CapturedIdentityPhoto> _capturedPhotos =
      <IdentityPhotoSlot, CapturedIdentityPhoto>{};
  PersonalIdVerificationState? _remoteState;

  VerifyIdentityField? _activeErrorField;
  bool _isPhotoError = false;
  ValidationErrorKey? _activeErrorKey;

  String? get nationalityCode => _nationalityCode;
  DateTime? get issueDate => _issueDate;
  DateTime? get expiryDate => _expiryDate;
  DateTime? get birthDate => _birthDate;
  bool get frontPhotoAttached =>
      _capturedPhotos.containsKey(IdentityPhotoSlot.front);
  bool get backPhotoAttached =>
      _capturedPhotos.containsKey(IdentityPhotoSlot.back);
  bool get selfiePhotoAttached =>
      _capturedPhotos.containsKey(IdentityPhotoSlot.selfie);
  Map<IdentityPhotoSlot, CapturedIdentityPhoto> get capturedPhotos =>
      Map<IdentityPhotoSlot, CapturedIdentityPhoto>.unmodifiable(_capturedPhotos);
  PersonalIdVerificationState? get remoteState => _remoteState;
  bool get isLocked => _remoteState?.effectiveIsLocked ?? false;
  bool get showPhotosSection => _remoteState?.showPhotosSection ?? true;
  bool get showSubmitButton => !isLocked;
  bool get isRenewalMode => _remoteState?.isRenewalEligible ?? false;

  VerificationDocumentSummary? serverDocFor(IdentityPhotoSlot slot) {
    final docs = _remoteState?.documents;
    if (docs == null || docs.isEmpty) return null;
    for (final doc in docs) {
      if (doc.documentType.trim().toUpperCase() == slot.documentType) {
        return doc;
      }
    }
    return null;
  }

  bool hasPhotoFor(IdentityPhotoSlot slot) {
    if (_capturedPhotos.containsKey(slot)) return true;
    if (isRenewalMode) return false;
    if (_remoteState?.isRetryRejection == true) {
      return serverDocFor(slot) != null;
    }
    return false;
  }

  VerifyIdentityField? get activeErrorField => _activeErrorField;
  bool get isPhotoError => _isPhotoError;
  ValidationErrorKey? get activeErrorKey => _activeErrorKey;

  VoidCallback _handleFocus(VerifyIdentityField field, FocusNode node) {
    return () {
      if (node.hasFocus) {
        clearErrorIfField(field);
      }
    };
  }

  bool hasErrorFor(VerifyIdentityField field) => _activeErrorField == field;

  void clearErrorIfField(VerifyIdentityField field) {
    if (_activeErrorField != field) return;
    _activeErrorField = null;
    _isPhotoError = false;
    _activeErrorKey = null;
    notifyListeners();
  }

  void selectNationality(String code) {
    _nationalityCode = code;
    clearErrorIfField(VerifyIdentityField.nationality);
    notifyListeners();
  }

  void setIssueDate(DateTime date) {
    _issueDate = date;
    clearErrorIfField(VerifyIdentityField.issueDate);
    notifyListeners();
  }

  void setExpiryDate(DateTime date) {
    _expiryDate = date;
    clearErrorIfField(VerifyIdentityField.expiryDate);
    notifyListeners();
  }

  void setBirthDate(DateTime date) {
    _birthDate = date;
    clearErrorIfField(VerifyIdentityField.birthDate);
    notifyListeners();
  }

  static IdentityPhotoSlot? slotForField(VerifyIdentityField field) {
    return switch (field) {
      VerifyIdentityField.frontPhoto => IdentityPhotoSlot.front,
      VerifyIdentityField.backPhoto => IdentityPhotoSlot.back,
      VerifyIdentityField.selfiePhoto => IdentityPhotoSlot.selfie,
      _ => null,
    };
  }

  static const String pendingSlotPrefKey =
      'hamoola_shipper_pending_id_photo_slot';
  static const String pendingDraftPrefKey =
      'hamoola_shipper_pending_id_draft';

  Future<void> savePendingCameraContext(IdentityPhotoSlot slot) async {
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString(pendingSlotPrefKey, slot.name);
      await prefs.setString(
        pendingDraftPrefKey,
        jsonEncode(<String, dynamic>{
          'firstName': firstNameController.text,
          'secondName': secondNameController.text,
          'thirdName': thirdNameController.text,
          'lastName': lastNameController.text,
          'nationalityCode': _nationalityCode,
          'idNumber': idNumberController.text,
          'issuingAuthority': issuingAuthorityController.text,
          'placeOfBirth': placeOfBirthController.text,
          'issueDate': _issueDate?.toIso8601String(),
          'expiryDate': _expiryDate?.toIso8601String(),
          'birthDate': _birthDate?.toIso8601String(),
        }),
      );
    } catch (_) {
      // Best-effort draft persistence for low-RAM camera recovery.
    }
  }

  Future<void> clearPendingCameraContext() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.remove(pendingSlotPrefKey);
      await prefs.remove(pendingDraftPrefKey);
    } catch (_) {
      // Ignore cleanup errors.
    }
  }

  Future<void> recoverPendingPhotoIfNeeded(
    IdentityPhotoCaptureService captureService,
  ) async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final slotName = prefs.getString(pendingSlotPrefKey);
      if (slotName == null || slotName.isEmpty) return;

      final draftJson = prefs.getString(pendingDraftPrefKey);
      if (draftJson != null && draftJson.isNotEmpty) {
        final decoded = jsonDecode(draftJson);
        if (decoded is Map<String, dynamic>) {
          firstNameController.text = decoded['firstName']?.toString() ?? '';
          secondNameController.text = decoded['secondName']?.toString() ?? '';
          thirdNameController.text = decoded['thirdName']?.toString() ?? '';
          lastNameController.text = decoded['lastName']?.toString() ?? '';
          if (decoded['nationalityCode'] != null) {
            _nationalityCode = decoded['nationalityCode'].toString();
          }
          idNumberController.text = decoded['idNumber']?.toString() ?? '';
          issuingAuthorityController.text =
              decoded['issuingAuthority']?.toString() ?? '';
          placeOfBirthController.text =
              decoded['placeOfBirth']?.toString() ?? '';
          _issueDate =
              DateTime.tryParse(decoded['issueDate']?.toString() ?? '');
          _expiryDate =
              DateTime.tryParse(decoded['expiryDate']?.toString() ?? '');
          _birthDate =
              DateTime.tryParse(decoded['birthDate']?.toString() ?? '');
        }
      }

      IdentityPhotoSlot? matchedSlot;
      for (final s in IdentityPhotoSlot.values) {
        if (s.name == slotName) {
          matchedSlot = s;
          break;
        }
      }

      await prefs.remove(pendingSlotPrefKey);
      await prefs.remove(pendingDraftPrefKey);

      if (matchedSlot != null) {
        final recovered = await captureService.recoverLostPhoto(matchedSlot);
        if (recovered != null) {
          _capturedPhotos[matchedSlot] = recovered;
        }
      }
      notifyListeners();
    } catch (_) {
      // Best-effort recovery; never crash screen startup.
    }
  }

  void setCapturedPhoto(
    VerifyIdentityField field,
    CapturedIdentityPhoto photo,
  ) {
    final slot = slotForField(field);
    if (slot == null) return;
    _capturedPhotos[slot] = photo;
    clearErrorIfField(field);
    notifyListeners();
  }

  void markSubmitted(PersonalIdVerificationState state) {
    _remoteState = state;
    _capturedPhotos.clear();
    notifyListeners();
  }

  void hydrateFromVerificationState(PersonalIdVerificationState state) {
    _remoteState = state;
    final draft = state.draft;
    if (draft != null) {
      if ((draft.firstName ?? '').trim().isNotEmpty) {
        firstNameController.text = draft.firstName!.trim();
      }
      if ((draft.secondName ?? '').trim().isNotEmpty) {
        secondNameController.text = draft.secondName!.trim();
      }
      if ((draft.thirdName ?? '').trim().isNotEmpty) {
        thirdNameController.text = draft.thirdName!.trim();
      }
      if ((draft.lastName ?? '').trim().isNotEmpty) {
        lastNameController.text = draft.lastName!.trim();
      }
      if ((draft.nationalityCode ?? '').trim().isNotEmpty) {
        _nationalityCode = draft.nationalityCode!.trim().toUpperCase();
      }
      if ((draft.idNumber ?? '').trim().isNotEmpty) {
        idNumberController.text = draft.idNumber!.trim();
      }
      if ((draft.idIssuingAuthority ?? '').trim().isNotEmpty) {
        issuingAuthorityController.text = draft.idIssuingAuthority!.trim();
      }
      if ((draft.placeOfBirth ?? '').trim().isNotEmpty) {
        placeOfBirthController.text = draft.placeOfBirth!.trim();
      }
      _issueDate = draft.idIssueDate ?? _issueDate;
      _expiryDate = draft.idExpiryDate ?? _expiryDate;
      _birthDate = draft.dateOfBirth ?? _birthDate;
    }
    notifyListeners();
  }

  /// Validates all 11 fields and 3 photo attachments sequentially (Rule 09).
  bool submit() {
    final now = DateTime.now();
    final today = DateTime(now.year, now.month, now.day);
    final minAdultBirthDate = DateTime(today.year - 18, today.month, today.day);
    final rawId = idNumberController.text.trim();

    ValidationErrorKey? validateBirthDate() {
      if (_birthDate == null) return ValidationErrorKey.fieldRequired;
      if (_birthDate!.isAfter(minAdultBirthDate)) {
        return ValidationErrorKey.underAge;
      }
      return null;
    }

    ValidationErrorKey? validateIssueDate() {
      if (_issueDate == null) return ValidationErrorKey.fieldRequired;
      if (_issueDate!.isAfter(today)) {
        return ValidationErrorKey.issueDateInFuture;
      }
      if (_birthDate != null && !_issueDate!.isAfter(_birthDate!)) {
        return ValidationErrorKey.issueDateBeforeBirth;
      }
      return null;
    }

    ValidationErrorKey? validateExpiryDate() {
      if (_expiryDate == null) return ValidationErrorKey.fieldRequired;
      if (_issueDate != null && !_expiryDate!.isAfter(_issueDate!)) {
        return ValidationErrorKey.expiryBeforeIssue;
      }
      if (isRenewalMode ? !_expiryDate!.isAfter(today) : _expiryDate!.isBefore(today)) {
        return ValidationErrorKey.documentExpired;
      }
      return null;
    }

    final checks = <(VerifyIdentityField, ValidationErrorKey?, bool)>[
      (
        VerifyIdentityField.firstName,
        FormValidators.validateIdentityName(firstNameController.text),
        false,
      ),
      (
        VerifyIdentityField.secondName,
        FormValidators.validateIdentityName(secondNameController.text),
        false,
      ),
      (
        VerifyIdentityField.thirdName,
        FormValidators.validateIdentityName(thirdNameController.text),
        false,
      ),
      (
        VerifyIdentityField.lastName,
        FormValidators.validateIdentityName(lastNameController.text),
        false,
      ),
      (
        VerifyIdentityField.nationality,
        (_nationalityCode ?? '').isEmpty
            ? ValidationErrorKey.fieldRequired
            : null,
        false,
      ),
      (
        VerifyIdentityField.idNumber,
        rawId.isEmpty
            ? ValidationErrorKey.fieldRequired
            : (rawId.length > 30 || !RegExp(r'^[A-Za-z0-9-]+$').hasMatch(rawId))
                ? ValidationErrorKey.invalidIdNumber
                : null,
        false,
      ),
      (
        VerifyIdentityField.issuingAuthority,
        issuingAuthorityController.text.trim().isEmpty
            ? ValidationErrorKey.fieldRequired
            : null,
        false,
      ),
      (
        VerifyIdentityField.issueDate,
        validateIssueDate(),
        false,
      ),
      (
        VerifyIdentityField.expiryDate,
        validateExpiryDate(),
        false,
      ),
      (
        VerifyIdentityField.placeOfBirth,
        placeOfBirthController.text.trim().isEmpty
            ? ValidationErrorKey.fieldRequired
            : null,
        false,
      ),
      (
        VerifyIdentityField.birthDate,
        validateBirthDate(),
        false,
      ),
      (
        VerifyIdentityField.frontPhoto,
        hasPhotoFor(IdentityPhotoSlot.front)
            ? null
            : ValidationErrorKey.fieldRequired,
        true,
      ),
      (
        VerifyIdentityField.backPhoto,
        hasPhotoFor(IdentityPhotoSlot.back)
            ? null
            : ValidationErrorKey.fieldRequired,
        true,
      ),
      (
        VerifyIdentityField.selfiePhoto,
        hasPhotoFor(IdentityPhotoSlot.selfie)
            ? null
            : ValidationErrorKey.fieldRequired,
        true,
      ),
    ];

    for (final (field, errorKey, isPhoto) in checks) {
      if (errorKey != null) {
        _activeErrorField = field;
        _isPhotoError = isPhoto;
        _activeErrorKey = errorKey;
        notifyListeners();
        return false;
      }
    }

    _activeErrorField = null;
    _isPhotoError = false;
    _activeErrorKey = null;
    notifyListeners();
    return true;
  }

  @override
  void dispose() {
    firstNameFocusNode.dispose();
    secondNameFocusNode.dispose();
    thirdNameFocusNode.dispose();
    lastNameFocusNode.dispose();
    idNumberFocusNode.dispose();
    issuingAuthorityFocusNode.dispose();
    placeOfBirthFocusNode.dispose();
    firstNameController.dispose();
    secondNameController.dispose();
    thirdNameController.dispose();
    lastNameController.dispose();
    idNumberController.dispose();
    issuingAuthorityController.dispose();
    placeOfBirthController.dispose();
    super.dispose();
  }
}
