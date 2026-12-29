import 'dart:convert';

import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:shipper_app/core/utils/command.dart';
import 'package:shipper_app/features/verification/data/identity_photo_capture_service.dart';
import 'package:shipper_app/features/verification/data/verification_repository.dart';
import 'package:shipper_app/features/verification/domain/verification_models.dart';

/// Ordered fields for Rule 09 sequential validation on business shipper upgrade.
enum UpgradeBusinessField {
  enterpriseName,
  crNumber,
  crExpiryDate,
  crFront,
  crBack,
  taxCard,
}

enum UpgradeBusinessErrorKey {
  enterpriseRequired,
  crNumberRequired,
  crExpiryRequired,
  crExpired,
  crFrontRequired,
  crBackRequired,
  taxCardRequired,
  noChangesToSubmit,
}

/// Manages state, Rule 09 validation, and multipart submission for `/upgrade-business`.
class UpgradeBusinessController extends ChangeNotifier {
  UpgradeBusinessController({
    required this.repository,
    required this.photoCaptureService,
  }) {
    enterpriseFocusNode.addListener(() {
      if (enterpriseFocusNode.hasFocus) {
        clearErrorIfField(UpgradeBusinessField.enterpriseName);
      }
    });
    crNumberFocusNode.addListener(() {
      if (crNumberFocusNode.hasFocus) {
        clearErrorIfField(UpgradeBusinessField.crNumber);
      }
    });
  }

  final VerificationRepository repository;
  final IdentityPhotoCaptureService photoCaptureService;

  final TextEditingController enterpriseController = TextEditingController();
  final TextEditingController crNumberController = TextEditingController();
  final FocusNode enterpriseFocusNode = FocusNode();
  final FocusNode crNumberFocusNode = FocusNode();

  DateTime? _crExpiryDate;
  CompanyVerificationState? _remoteState;
  final Map<CompanyPhotoSlot, CapturedCompanyDocument> _photos = {};

  bool _isLoading = false;
  bool _isSubmitting = false;
  Failure<CompanyVerificationState>? _loadFailure;
  UpgradeBusinessField? _activeErrorField;
  UpgradeBusinessErrorKey? _activeErrorKey;

  DateTime? get crExpiryDate => _crExpiryDate;
  CompanyVerificationState? get remoteState => _remoteState;
  bool get isLoading => _isLoading;
  bool get isSubmitting => _isSubmitting;
  Failure<CompanyVerificationState>? get loadFailure => _loadFailure;
  String? get loadError => _loadFailure?.message;
  UpgradeBusinessField? get activeErrorField => _activeErrorField;
  UpgradeBusinessErrorKey? get activeErrorKey => _activeErrorKey;

  bool get isLocked => _remoteState?.effectiveIsLocked ?? false;
  bool get showPhotosSection => _remoteState?.showPhotosSection ?? true;
  bool get showSubmitButton =>
      _remoteState == null ? true : _remoteState!.showSubmitButton;
  bool get isPersonalIdVerified => _remoteState?.isPersonalIdVerified ?? true;
  bool get isRenewalMode => _remoteState?.isRenewalEligible ?? false;

  CapturedCompanyDocument? photoFor(CompanyPhotoSlot slot) => _photos[slot];

  VerificationDocumentSummary? serverDocFor(CompanyPhotoSlot slot) {
    final docs = _remoteState?.documents;
    if (docs == null || docs.isEmpty) return null;
    for (final doc in docs) {
      if (doc.documentType.trim().toUpperCase() == slot.documentType) {
        return doc;
      }
    }
    return null;
  }

  bool hasExistingServerDoc(CompanyPhotoSlot slot) => serverDocFor(slot) != null;

  bool hasPhotoFor(CompanyPhotoSlot slot) {
    if (_photos.containsKey(slot)) return true;
    if (isRenewalMode) return false;
    if (_remoteState?.isRetryRejection == true) {
      return hasExistingServerDoc(slot);
    }
    return false;
  }

  void clearErrorIfField(UpgradeBusinessField field) {
    if (_activeErrorField == field) {
      _activeErrorField = null;
      _activeErrorKey = null;
      notifyListeners();
    }
  }

  void setCrExpiryDate(DateTime date) {
    _crExpiryDate = DateTime(date.year, date.month, date.day);
    clearErrorIfField(UpgradeBusinessField.crExpiryDate);
    notifyListeners();
  }

  Future<void> loadInitial({required String languageCode}) async {
    _isLoading = true;
    _loadFailure = null;
    notifyListeners();

    final result = await repository.fetchMyCompanyVerification(
      languageCode: languageCode,
    );
    _isLoading = false;

    switch (result) {
      case Ok<CompanyVerificationState>(:final value):
        _remoteState = value;
        final draft = value.draft;
        if (draft != null) {
          enterpriseController.text = draft.enterpriseName ?? '';
          crNumberController.text = draft.commercialRegistrationNumber ?? '';
          _crExpiryDate = draft.crExpiryDate;
        }
      case final Failure<CompanyVerificationState> failure:
        _loadFailure = failure;
    }
    notifyListeners();
  }

  static const String pendingSlotPrefKey =
      'hamoola_shipper_pending_company_photo_slot';
  static const String pendingDraftPrefKey =
      'hamoola_shipper_pending_company_draft';

  Future<void> savePendingCameraContext(CompanyPhotoSlot slot) async {
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString(pendingSlotPrefKey, slot.name);
      await prefs.setString(
        pendingDraftPrefKey,
        jsonEncode(<String, dynamic>{
          'enterpriseName': enterpriseController.text,
          'crNumber': crNumberController.text,
          'crExpiryDate': _crExpiryDate?.toIso8601String(),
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

  Future<void> recoverPendingPhotoIfNeeded() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final slotName = prefs.getString(pendingSlotPrefKey);
      if (slotName == null || slotName.isEmpty) return;

      final draftJson = prefs.getString(pendingDraftPrefKey);
      if (draftJson != null && draftJson.isNotEmpty) {
        final decoded = jsonDecode(draftJson);
        if (decoded is Map<String, dynamic>) {
          enterpriseController.text =
              decoded['enterpriseName']?.toString() ?? '';
          crNumberController.text = decoded['crNumber']?.toString() ?? '';
          _crExpiryDate =
              DateTime.tryParse(decoded['crExpiryDate']?.toString() ?? '');
        }
      }

      CompanyPhotoSlot? matchedSlot;
      for (final s in CompanyPhotoSlot.values) {
        if (s.name == slotName) {
          matchedSlot = s;
          break;
        }
      }

      await prefs.remove(pendingSlotPrefKey);
      await prefs.remove(pendingDraftPrefKey);

      if (matchedSlot != null) {
        final recovered =
            await photoCaptureService.recoverLostCompanyPhoto(matchedSlot);
        if (recovered != null) {
          _photos[matchedSlot] = recovered;
        }
      }
      notifyListeners();
    } catch (_) {
      // Best-effort recovery; never crash screen startup.
    }
  }

  Future<void> attachPhoto({
    required CompanyPhotoSlot slot,
    required PhotoCaptureSource source,
  }) async {
    if (isLocked || _isSubmitting) return;
    if (source == PhotoCaptureSource.camera) {
      await savePendingCameraContext(slot);
    }
    try {
      final captured = await photoCaptureService.captureCompanyPhoto(
        slot: slot,
        source: source,
      );
      if (captured == null) return;
      _photos[slot] = captured;
      final mappedField = switch (slot) {
        CompanyPhotoSlot.crFront => UpgradeBusinessField.crFront,
        CompanyPhotoSlot.crBack => UpgradeBusinessField.crBack,
        CompanyPhotoSlot.taxCard => UpgradeBusinessField.taxCard,
      };
      clearErrorIfField(mappedField);
      notifyListeners();
    } finally {
      await clearPendingCameraContext();
    }
  }

  void removePhoto(CompanyPhotoSlot slot) {
    if (_photos.remove(slot) != null) {
      notifyListeners();
    }
  }

  Future<ApiResult<CompanyVerificationState>?> submit({
    required String languageCode,
  }) async {
    if (isLocked || _isSubmitting) return null;

    final enterprise = enterpriseController.text.trim();
    final crNum = crNumberController.text.trim();
    final expiry = _crExpiryDate;
    final todayUtc = DateTime.now().toUtc();
    final todayDate = DateTime(todayUtc.year, todayUtc.month, todayUtc.day);

    if (enterprise.isEmpty) {
      return _failSequential(
        UpgradeBusinessField.enterpriseName,
        UpgradeBusinessErrorKey.enterpriseRequired,
      );
    }
    if (crNum.isEmpty) {
      return _failSequential(
        UpgradeBusinessField.crNumber,
        UpgradeBusinessErrorKey.crNumberRequired,
      );
    }
    if (expiry == null) {
      return _failSequential(
        UpgradeBusinessField.crExpiryDate,
        UpgradeBusinessErrorKey.crExpiryRequired,
      );
    }
    if (isRenewalMode ? !expiry.isAfter(todayDate) : expiry.isBefore(todayDate)) {
      return _failSequential(
        UpgradeBusinessField.crExpiryDate,
        UpgradeBusinessErrorKey.crExpired,
      );
    }
    if (!hasPhotoFor(CompanyPhotoSlot.crFront)) {
      return _failSequential(
        UpgradeBusinessField.crFront,
        UpgradeBusinessErrorKey.crFrontRequired,
      );
    }
    if (!hasPhotoFor(CompanyPhotoSlot.crBack)) {
      return _failSequential(
        UpgradeBusinessField.crBack,
        UpgradeBusinessErrorKey.crBackRequired,
      );
    }
    if (!hasPhotoFor(CompanyPhotoSlot.taxCard)) {
      return _failSequential(
        UpgradeBusinessField.taxCard,
        UpgradeBusinessErrorKey.taxCardRequired,
      );
    }

    _activeErrorField = null;
    _activeErrorKey = null;
    _isSubmitting = true;
    notifyListeners();

    final formattedDate =
        '${expiry.year.toString().padLeft(4, '0')}-'
        '${expiry.month.toString().padLeft(2, '0')}-'
        '${expiry.day.toString().padLeft(2, '0')}';

    final result = await repository.submitCompanyVerification(
      enterpriseName: enterprise,
      commercialRegistrationNumber: crNum,
      crExpiryDate: formattedDate,
      documents: Map<CompanyPhotoSlot, CapturedCompanyDocument>.from(_photos),
      languageCode: languageCode,
    );

    _isSubmitting = false;
    if (result case Ok<CompanyVerificationState>(:final value)) {
      _remoteState = value;
      _photos.clear();
    }
    notifyListeners();
    return result;
  }

  Null _failSequential(
    UpgradeBusinessField field,
    UpgradeBusinessErrorKey key,
  ) {
    _activeErrorField = field;
    _activeErrorKey = key;
    notifyListeners();
    return null;
  }

  @override
  void dispose() {
    enterpriseFocusNode.dispose();
    crNumberFocusNode.dispose();
    enterpriseController.dispose();
    crNumberController.dispose();
    super.dispose();
  }
}
