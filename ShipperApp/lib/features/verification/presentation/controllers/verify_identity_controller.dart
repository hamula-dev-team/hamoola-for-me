import 'package:material_ui/material_ui.dart';

import 'package:shipper_app/core/validation/form_validators.dart';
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
  bool get isLocked =>
      (_remoteState?.isLockedForReview ?? false) ||
      (_remoteState?.isApproved ?? false);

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

  void hydrateFromVerificationState(PersonalIdVerificationState state) {
    _remoteState = state;
    final draft = state.draft;
    if (draft != null) {
      if (firstNameController.text.trim().isEmpty &&
          (draft.firstName ?? '').trim().isNotEmpty) {
        firstNameController.text = draft.firstName!.trim();
      }
      if (secondNameController.text.trim().isEmpty &&
          (draft.secondName ?? '').trim().isNotEmpty) {
        secondNameController.text = draft.secondName!.trim();
      }
      if (thirdNameController.text.trim().isEmpty &&
          (draft.thirdName ?? '').trim().isNotEmpty) {
        thirdNameController.text = draft.thirdName!.trim();
      }
      if (lastNameController.text.trim().isEmpty &&
          (draft.lastName ?? '').trim().isNotEmpty) {
        lastNameController.text = draft.lastName!.trim();
      }
      if (_nationalityCode == null &&
          (draft.nationalityCode ?? '').trim().isNotEmpty) {
        _nationalityCode = draft.nationalityCode!.trim().toUpperCase();
      }
      if (idNumberController.text.trim().isEmpty &&
          (draft.idNumber ?? '').trim().isNotEmpty) {
        idNumberController.text = draft.idNumber!.trim();
      }
      if (issuingAuthorityController.text.trim().isEmpty &&
          (draft.idIssuingAuthority ?? '').trim().isNotEmpty) {
        issuingAuthorityController.text = draft.idIssuingAuthority!.trim();
      }
      if (placeOfBirthController.text.trim().isEmpty &&
          (draft.placeOfBirth ?? '').trim().isNotEmpty) {
        placeOfBirthController.text = draft.placeOfBirth!.trim();
      }
      _issueDate ??= draft.idIssueDate;
      _expiryDate ??= draft.idExpiryDate;
      _birthDate ??= draft.dateOfBirth;
    }
    notifyListeners();
  }

  /// Validates all 11 fields and 3 photo attachments sequentially (Rule 09).
  bool submit() {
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
        idNumberController.text.trim().isEmpty
            ? ValidationErrorKey.fieldRequired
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
        _issueDate == null ? ValidationErrorKey.fieldRequired : null,
        false,
      ),
      (
        VerifyIdentityField.expiryDate,
        _expiryDate == null ? ValidationErrorKey.fieldRequired : null,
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
        _birthDate == null ? ValidationErrorKey.fieldRequired : null,
        false,
      ),
      (
        VerifyIdentityField.frontPhoto,
        frontPhotoAttached ? null : ValidationErrorKey.fieldRequired,
        true,
      ),
      (
        VerifyIdentityField.backPhoto,
        backPhotoAttached ? null : ValidationErrorKey.fieldRequired,
        true,
      ),
      (
        VerifyIdentityField.selfiePhoto,
        selfiePhotoAttached ? null : ValidationErrorKey.fieldRequired,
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
