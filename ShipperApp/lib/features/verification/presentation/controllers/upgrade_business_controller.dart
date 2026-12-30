import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';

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
  final Map<CompanyPhotoSlot, String> _photoTempPaths = {};
  final Map<String, Uint8List> serverDocCache = <String, Uint8List>{};

  bool _isLoading = false;
  bool _isSubmitting = false;
  bool _hasRecoveredDraft = false;
  Failure<CompanyVerificationState>? _loadFailure;
  UpgradeBusinessField? _activeErrorField;
  UpgradeBusinessErrorKey? _activeErrorKey;

  DateTime? get crExpiryDate => _crExpiryDate;
  CompanyVerificationState? get remoteState => _remoteState;
  bool get isLoading => _isLoading;
  bool get isSubmitting => _isSubmitting;
  bool get hasRecoveredDraft => _hasRecoveredDraft;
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

  Future<void> loadInitial({
    required String languageCode,
    bool showLoading = true,
  }) async {
    if (showLoading && !_hasRecoveredDraft) {
      _isLoading = true;
      _loadFailure = null;
      notifyListeners();
    } else {
      _loadFailure = null;
    }

    final result = await repository.fetchMyCompanyVerification(
      languageCode: languageCode,
    );
    _isLoading = false;

    switch (result) {
      case Ok<CompanyVerificationState>(:final value):
        _remoteState = value;
        final draft = value.draft;
        if (draft != null) {
          if (!_hasRecoveredDraft || enterpriseController.text.trim().isEmpty) {
            enterpriseController.text = draft.enterpriseName ?? '';
          }
          if (!_hasRecoveredDraft || crNumberController.text.trim().isEmpty) {
            crNumberController.text = draft.commercialRegistrationNumber ?? '';
          }
          if (!_hasRecoveredDraft || _crExpiryDate == null) {
            _crExpiryDate = draft.crExpiryDate;
          }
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
  static const String pendingPhotoPathsPrefKey =
      'hamoola_shipper_pending_company_photo_paths';

  String _tempFilePathForSlot(CompanyPhotoSlot slot) =>
      '${Directory.systemTemp.path}${Platform.pathSeparator}'
      'hamoola_shipper_co_${slot.name}.jpg';

  Future<String?> _ensureTempFile(
    CompanyPhotoSlot slot,
    Uint8List bytes,
  ) async {
    try {
      final path = _tempFilePathForSlot(slot);
      File(path).writeAsBytesSync(bytes);
      _photoTempPaths[slot] = path;
      return path;
    } catch (_) {
      return null;
    }
  }

  Future<void> _deleteTempFileForSlot(CompanyPhotoSlot slot) async {
    final path = _photoTempPaths.remove(slot) ?? _tempFilePathForSlot(slot);
    try {
      final file = File(path);
      if (await file.exists()) await file.delete();
    } on FileSystemException {
      // Ignore OS temp cleanup errors.
    }
  }

  Future<void> _deleteAllTempFiles() async {
    final paths = Set<String>.from(_photoTempPaths.values);
    _photoTempPaths.clear();
    for (final slot in CompanyPhotoSlot.values) {
      paths.add(_tempFilePathForSlot(slot));
    }
    for (final path in paths) {
      try {
        final file = File(path);
        if (await file.exists()) await file.delete();
      } on FileSystemException {
        // Ignore OS temp cleanup errors.
      }
    }
  }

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
      if (_photos.isNotEmpty) {
        final photoPaths = <String, String>{};
        for (final entry in _photos.entries) {
          final existing = _photoTempPaths[entry.key];
          final path =
              existing ?? await _ensureTempFile(entry.key, entry.value.bytes);
          if (path != null) {
            photoPaths[entry.key.name] = path;
          }
        }
        if (photoPaths.isNotEmpty) {
          await prefs.setString(
            pendingPhotoPathsPrefKey,
            jsonEncode(photoPaths),
          );
        }
      }
    } catch (_) {
      // Best-effort draft persistence for low-RAM camera recovery.
    }
  }

  Future<void> clearPendingCameraContext() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.remove(pendingSlotPrefKey);
      await prefs.remove(pendingDraftPrefKey);
      await prefs.remove(pendingPhotoPathsPrefKey);
    } catch (_) {
      // Ignore cleanup errors.
    }
  }

  Future<bool> recoverPendingPhotoIfNeeded() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final slotName = prefs.getString(pendingSlotPrefKey);
      if (slotName == null || slotName.isEmpty) return false;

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

      final pathsJson = prefs.getString(pendingPhotoPathsPrefKey);
      if (pathsJson != null && pathsJson.isNotEmpty) {
        final decoded = jsonDecode(pathsJson);
        if (decoded is Map) {
          for (final entry in decoded.entries) {
            CompanyPhotoSlot? slotMatch;
            for (final s in CompanyPhotoSlot.values) {
              if (s.name == entry.key.toString()) {
                slotMatch = s;
                break;
              }
            }
            if (slotMatch == null) continue;
            final filePath = entry.value.toString();
            if (filePath.isEmpty) continue;
            final file = File(filePath);
            if (!await file.exists()) continue;
            final bytes = await file.readAsBytes();
            if (bytes.isNotEmpty) {
              _photoTempPaths[slotMatch] = filePath;
              _photos[slotMatch] = CapturedCompanyDocument(
                slot: slotMatch,
                bytes: bytes,
                mimeType: 'image/jpeg',
                fileName: '${slotMatch.formFieldName}.jpg',
              );
            }
          }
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
      await prefs.remove(pendingPhotoPathsPrefKey);

      if (matchedSlot != null) {
        final recovered =
            await photoCaptureService.recoverLostCompanyPhoto(matchedSlot);
        if (recovered != null) {
          _photos[matchedSlot] = recovered;
          await _ensureTempFile(matchedSlot, recovered.bytes);
        }
      }
      _hasRecoveredDraft = true;
      notifyListeners();
      return true;
    } catch (_) {
      // Best-effort recovery; never crash screen startup.
      return false;
    }
  }

  Future<void> attachPhoto({
    required CompanyPhotoSlot slot,
    required PhotoCaptureSource source,
  }) async {
    if (isLocked || _isSubmitting) return;
    await savePendingCameraContext(slot);
    try {
      final captured = await photoCaptureService.captureCompanyPhoto(
        slot: slot,
        source: source,
      );
      if (captured == null) return;
      _photos[slot] = captured;
      await _ensureTempFile(slot, captured.bytes);
      final mappedField = switch (slot) {
        CompanyPhotoSlot.crFront => UpgradeBusinessField.crFront,
        CompanyPhotoSlot.crBack => UpgradeBusinessField.crBack,
        CompanyPhotoSlot.taxCard => UpgradeBusinessField.taxCard,
      };
      clearErrorIfField(mappedField);
      notifyListeners();
    } finally {
      unawaited(clearPendingCameraContext());
    }
  }

  void removePhoto(CompanyPhotoSlot slot) {
    if (_photos.remove(slot) != null) {
      unawaited(_deleteTempFileForSlot(slot));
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
      _hasRecoveredDraft = false;
      unawaited(_deleteAllTempFiles());
      unawaited(clearPendingCameraContext());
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
