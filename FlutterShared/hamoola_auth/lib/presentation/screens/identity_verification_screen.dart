import 'package:flutter/services.dart';
import 'package:hamoola_design_system/theme/app_typography.dart';
import 'package:image_picker/image_picker.dart';
import 'package:material_ui/material_ui.dart';

import 'package:hamoola_core/network/api_exceptions.dart';
import 'package:hamoola_design_system/responsive/breakpoints.dart';
import 'package:hamoola_design_system/theme/app_colors.dart';
import 'package:hamoola_design_system/theme/app_dimensions.dart';
import 'package:hamoola_core/utils/error_localizer.dart';
import 'package:hamoola_core/utils/safe_media_picker.dart';
import 'package:hamoola_design_system/widgets/centered_error_overlay.dart';
import 'package:hamoola_auth/data/models/profile_dtos.dart';
import '../../data/repositories/auth_repository.dart';
import '../../data/repositories/profile_repository.dart';
import '../../domain/models/auth_simulation_store.dart';
import '../../domain/models/auth_user.dart';
import '../widgets/clarification_banner_widget.dart';

class PickedIdentityPhoto {
  final String fileName;
  final Uint8List bytes;
  final String? localPath;

  const PickedIdentityPhoto({
    required this.fileName,
    required this.bytes,
    this.localPath,
  });
}

typedef IdentityPhotoPicker = Future<PickedIdentityPhoto?> Function(
  ImageSource source,
);

/// Screen for Personal Identity Verification ("توثيق الهوية الشخصية").
/// Aligns Customer verification directly with Backend `DraftApiEndpoints`:
/// - 12 structured identity fields (4-part name, NationalIdCard, Yemeni, dates, birthPlace)
/// - 4 required photo slots (PersonalPhoto, IdentityFront, IdentityBack, IdentitySelfie)
/// - Client pre-checks (JPG/JPEG/PNG up to 15 MiB)
/// - Per-card preview, replace (PUT), delete (DELETE), loading, and retry
/// - Handles Draft, Frozen (resumeDraft), Submitted/UnderReview (read-only), ActionRequired
/// - Pre-submit readiness check + Review dialog before `submitDraft`
class IdentityVerificationScreen extends StatefulWidget {
  final VoidCallback? onBack;
  final VoidCallback? onSkip;
  final VoidCallback? onNext;
  final ValueChanged<bool>? onVerificationComplete;
  final String? userId;
  final String? userName;
  final String? userPhone;
  final String? userRole;
  final String? publicNotes;
  final bool isolated;
  final ProfileRepository? profileRepository;
  final IdentityPhotoPicker? photoPicker;

  const IdentityVerificationScreen({
    super.key,
    this.onBack,
    this.onSkip,
    this.onNext,
    this.onVerificationComplete,
    this.userId,
    this.userName,
    this.userPhone,
    this.userRole,
    this.publicNotes,
    this.isolated = false,
    this.profileRepository,
    this.photoPicker,
  });

  @override
  State<IdentityVerificationScreen> createState() =>
      _IdentityVerificationScreenState();
}

class _PhotoSlotState {
  String? documentId;
  String? fileName;
  String? localPath;
  Uint8List? bytes;
  String? documentStatus;
  String? rejectionReason;
  Uint8List? pendingRetryBytes;
  String? pendingRetryFileName;
  String? pendingRetryLocalPath;
  bool isUploading = false;
  bool isDeleting = false;
  String? errorMessage;

  bool get hasImage =>
      bytes != null ||
      (documentId != null && documentId!.isNotEmpty) ||
      (localPath != null && localPath!.isNotEmpty);

  bool get hasUploadedDocument =>
      documentId != null && documentId!.isNotEmpty;

  bool get isRejected => documentStatus == 'Rejected';

  void clearUploaded() {
    documentId = null;
    fileName = null;
    localPath = null;
    bytes = null;
    documentStatus = null;
    rejectionReason = null;
    errorMessage = null;
    pendingRetryBytes = null;
    pendingRetryFileName = null;
    pendingRetryLocalPath = null;
  }
}

class _IdentityVerificationScreenState
    extends State<IdentityVerificationScreen> {
  static const int maxFileSizeBytes = 15 * 1024 * 1024;
  static const List<String> allowedExtensions = ['jpg', 'jpeg', 'png'];
  static const List<String> idTypes = ['بطاقة شخصية'];
  static const List<String> approvedNationalities = ['يمني'];

  static const Map<String, String> _targetToDocType = {
    'avatar': 'PersonalPhoto',
    'front': 'IdentityFront',
    'back': 'IdentityBack',
    'selfie': 'IdentitySelfie',
  };

  final _formKey = GlobalKey<FormState>();

  ProfileRepository get _profileRepository =>
      widget.profileRepository ?? ProfileRepository.instance;

  final _firstNameController = TextEditingController();
  final _fatherNameController = TextEditingController();
  final _grandfatherNameController = TextEditingController();
  final _familyNameController = TextEditingController();
  final _idNumberController = TextEditingController();
  final _issuePlaceController = TextEditingController();
  final _issueDateController = TextEditingController();
  final _expiryDateController = TextEditingController();
  final _birthPlaceController = TextEditingController();
  final _birthDateController = TextEditingController();

  String _idType = idTypes.first;
  String _nationality = approvedNationalities.first;

  final Map<String, _PhotoSlotState> _slots = {
    'avatar': _PhotoSlotState(),
    'front': _PhotoSlotState(),
    'back': _PhotoSlotState(),
    'selfie': _PhotoSlotState(),
  };

  ProfileDraftDto? _draft;
  ProfileVerificationStatusDto? _verificationStatus;
  bool _isLoading = true;
  bool _isResuming = false;
  bool _isSubmitting = false;
  String? _validationError;
  String? _infoMessage;

  bool get _isFrozen => _draft?.isFrozen == true;
  bool get _isSubmittedOrUnderReview =>
      _draft?.isSubmitted == true || _verificationStatus?.isSubmitted == true;
  bool get _isApproved =>
      _draft?.draftStatus == 'Approved' ||
      _verificationStatus?.isApproved == true;
  bool get _isReadOnly =>
      _isFrozen || _isSubmittedOrUnderReview || _isApproved;

  String get _composedFullName {
    final parts = [
      _firstNameController.text.trim(),
      _fatherNameController.text.trim(),
      _grandfatherNameController.text.trim(),
      _familyNameController.text.trim(),
    ].where((p) => p.isNotEmpty).toList();
    if (parts.isNotEmpty) return parts.join(' ');
    if (_draft != null && _draft!.fullName.trim().isNotEmpty) {
      return _draft!.fullName.trim();
    }
    return widget.userName?.trim() ?? '';
  }

  @override
  void initState() {
    super.initState();
    for (final c in [
      _firstNameController,
      _fatherNameController,
      _grandfatherNameController,
      _familyNameController,
    ]) {
      c.addListener(_onNameChanged);
    }
    _loadDraft();
  }

  void _onNameChanged() {
    if (mounted && !_isLoading) {
      setState(() {});
    }
  }

  ProfileDocumentDto? _documentByType(
    List<ProfileDocumentDto> documents,
    String type,
  ) {
    for (final doc in documents) {
      if (doc.type == type &&
          doc.documentStatus != 'Superseded' &&
          doc.id.isNotEmpty) {
        return doc;
      }
    }
    return null;
  }

  String _normalizeNationality(String? raw) {
    if (raw == null || raw.trim().isEmpty) return approvedNationalities.first;
    final trimmed = raw.trim();
    if (trimmed == 'Yemeni' || trimmed == 'يمني') return 'يمني';
    return approvedNationalities.first;
  }

  Future<void> _loadDraft() async {
    try {
      ProfileDraftDto draft;
      try {
        draft = await _profileRepository.getMyDraft(forceRefresh: true);
      } on NotFoundException {
        draft = ProfileDraftDto(
          revision: 1,
          updatedAtUtc: DateTime.now().toUtc(),
          fullName:
              _profileRepository.cachedProfile?.fullName ??
              widget.userName ??
              '',
        );
      }

      ProfileVerificationStatusDto? status;
      try {
        status = await _profileRepository.getVerificationStatus();
      } catch (_) {
        // Fallback cleanly to draft status when status lookup is unavailable.
      }

      final avatarDoc = _documentByType(draft.documents, 'PersonalPhoto');
      final frontDoc = _documentByType(draft.documents, 'IdentityFront');
      final backDoc = _documentByType(draft.documents, 'IdentityBack');
      final selfieDoc = _documentByType(draft.documents, 'IdentitySelfie');

      final avatarId =
          avatarDoc?.id ?? draft.identityData?.personalPhotoDocumentId;
      final frontId =
          frontDoc?.id ?? draft.identityData?.identityFrontDocumentId;
      final backId = backDoc?.id ?? draft.identityData?.identityBackDocumentId;
      final selfieId =
          selfieDoc?.id ?? draft.identityData?.selfieDocumentId;

      final photos = await Future.wait([
        _readPhoto(avatarId),
        _readPhoto(frontId),
        _readPhoto(backId),
        _readPhoto(selfieId),
      ]);

      if (!mounted) return;
      setState(() {
        _verificationStatus = status;
        _applyDraftState(draft);
        _slots['avatar']!.bytes = photos[0];
        _slots['front']!.bytes = photos[1];
        _slots['back']!.bytes = photos[2];
        _slots['selfie']!.bytes = photos[3];
        _validationError = null;
        _isLoading = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _isLoading = false;
        _validationError =
            'تعذر تحميل بيانات الهوية. تحقق من الاتصال وأعد المحاولة.';
      });
    }
  }

  void _applyDraftState(ProfileDraftDto draft) {
    _draft = draft;
    final identity = draft.identityData;

    _firstNameController.text = identity?.firstName ?? '';
    _fatherNameController.text = identity?.fatherName ?? '';
    _grandfatherNameController.text = identity?.grandfatherName ?? '';
    _familyNameController.text = identity?.familyName ?? '';
    _idNumberController.text = identity?.documentNumber ?? '';
    _issuePlaceController.text = identity?.issuingAuthority ?? '';
    _issueDateController.text = identity?.issueDate ?? '';
    _expiryDateController.text = identity?.expiryDate ?? '';
    _birthPlaceController.text = identity?.birthPlace ?? '';
    _birthDateController.text = identity?.birthDate ?? '';
    _idType = idTypes.first;
    _nationality = _normalizeNationality(identity?.nationality);

    void syncSlot(String target, String docType, String? fallbackId) {
      final doc = _documentByType(draft.documents, docType);
      final slot = _slots[target]!;
      slot.documentId = doc?.id ?? fallbackId;
      slot.fileName = doc?.fileName;
      slot.documentStatus = doc?.documentStatus;
      slot.rejectionReason = doc?.rejectionReason;
      PendingDocumentUploadOperationDto? pendingOp;
      for (final op in draft.pendingUploadOperations) {
        if (op.documentType.toLowerCase() == docType.toLowerCase()) {
          pendingOp = op;
          break;
        }
      }
      if (pendingOp != null && pendingOp.isPendingPromotion) {
        slot.errorMessage = 'جاري تأكيد حفظ الملف على الخادم...';
      } else if (pendingOp != null &&
          (pendingOp.status == 'Compensated' || pendingOp.isTerminalFailure)) {
        final reason = pendingOp.failureReason?.trim();
        slot.errorMessage = (reason != null && reason.isNotEmpty)
            ? 'تعذر إتمام الرفع ($reason) — أعد المحاولة'
            : 'تعذر إتمام الرفع — أعد المحاولة';
      } else {
        slot.errorMessage = null;
      }
    }

    syncSlot('avatar', 'PersonalPhoto', identity?.personalPhotoDocumentId);
    syncSlot('front', 'IdentityFront', identity?.identityFrontDocumentId);
    syncSlot('back', 'IdentityBack', identity?.identityBackDocumentId);
    syncSlot('selfie', 'IdentitySelfie', identity?.selfieDocumentId);
  }

  Future<Uint8List?> _readPhoto(String? documentId) async {
    if (documentId == null || documentId.isEmpty) return null;
    try {
      final response = await _profileRepository.getDocumentContent(documentId);
      return response.statusCode >= 200 && response.statusCode < 300
          ? response.bodyBytes
          : null;
    } catch (_) {
      return null;
    }
  }

  String? _nonEmpty(String value) {
    final trimmed = value.trim();
    return trimmed.isEmpty ? null : trimmed;
  }

  UpdatePersonalIdentityRequestDto _buildUpdateRequest(int expectedEditVersion) {
    return UpdatePersonalIdentityRequestDto.fromIdentityData(
      _buildIdentityDto(),
      expectedEditVersion: expectedEditVersion,
    );
  }

  IdentityProfileDataDto _buildIdentityDto() => IdentityProfileDataDto(
    fullName: _nonEmpty(_composedFullName),
    firstName: _nonEmpty(_firstNameController.text),
    fatherName: _nonEmpty(_fatherNameController.text),
    grandfatherName: _nonEmpty(_grandfatherNameController.text),
    familyName: _nonEmpty(_familyNameController.text),
    documentType: 'NationalIdCard',
    nationality: 'Yemeni',
    documentNumber: _nonEmpty(_idNumberController.text),
    issuingAuthority: _nonEmpty(_issuePlaceController.text),
    issueDate: _nonEmpty(_issueDateController.text),
    expiryDate: _nonEmpty(_expiryDateController.text),
    birthPlace: _nonEmpty(_birthPlaceController.text),
    birthDate: _nonEmpty(_birthDateController.text),
    personalPhotoDocumentId: _slots['avatar']!.documentId,
    identityFrontDocumentId: _slots['front']!.documentId,
    identityBackDocumentId: _slots['back']!.documentId,
    selfieDocumentId: _slots['selfie']!.documentId,
  );

  Future<bool> _saveCurrentDraft({bool showSavedBanner = false}) async {
    if (_isReadOnly) return true;
    setState(() {
      _validationError = null;
      _infoMessage = null;
    });

    try {
      final repository = _profileRepository;
      final current = _draft ?? await repository.getMyDraft();
      final outcome = await repository.updateIdentity(
        request: _buildUpdateRequest(current.editVersion),
        identityData: _buildIdentityDto(),
        fullName: _composedFullName,
      );

      if (outcome.state == ProfileDraftSaveState.conflict) {
        if (!mounted) return false;
        final keepLocal = await _askConflictResolution();
        if (keepLocal == null) return false;
        if (!keepLocal) {
          final latest = await repository.reloadLatestDraft();
          final photos = await Future.wait([
            _readPhoto(_documentByType(latest.documents, 'PersonalPhoto')?.id),
            _readPhoto(_documentByType(latest.documents, 'IdentityFront')?.id),
            _readPhoto(_documentByType(latest.documents, 'IdentityBack')?.id),
            _readPhoto(_documentByType(latest.documents, 'IdentitySelfie')?.id),
          ]);
          if (!mounted) return false;
          setState(() {
            _applyDraftState(latest);
            _slots['avatar']!.bytes = photos[0];
            _slots['front']!.bytes = photos[1];
            _slots['back']!.bytes = photos[2];
            _slots['selfie']!.bytes = photos[3];
          });
          return false;
        }

        final rebased = await repository.keepLocalDraft();
        final retry = await repository.updateIdentity(
          request: _buildUpdateRequest(rebased.editVersion),
          identityData: _buildIdentityDto(),
          fullName: _composedFullName,
        );
        if (retry.state != ProfileDraftSaveState.synced) {
          if (mounted) {
            setState(
              () => _validationError = 'تعذرت مزامنة المسودة. أعد المحاولة.',
            );
          }
          return false;
        }
        if (!mounted) return false;
        setState(() {
          _draft = retry.draft;
          if (showSavedBanner) _infoMessage = 'تم حفظ مسودة البيانات بنجاح.';
        });
        return true;
      }

      if (outcome.state == ProfileDraftSaveState.savedLocally) {
        if (!mounted) return false;
        setState(
          () => _validationError =
              'تم حفظ المسودة محلياً على هذا الجهاز، وستتم مزامنتها عند توفر الاتصال.',
        );
        return false;
      }

      if (!mounted) return false;
      setState(() {
        _draft = outcome.draft;
        if (showSavedBanner) _infoMessage = 'تم حفظ مسودة البيانات بنجاح.';
      });
      return true;
    } on ConflictException catch (error) {
      if (!mounted) return false;
      if (error.code == 'DRAFT_FROZEN') {
        setState(() {
          _draft = _draft?.copyWith(draftStatus: 'Frozen');
          _validationError = error.message;
        });
        return false;
      }
      setState(() => _validationError = error.message);
      return false;
    } on ApiException catch (error) {
      if (!mounted) return false;
      setState(() => _validationError = error.message);
      return false;
    } catch (_) {
      if (!mounted) return false;
      setState(
        () => _validationError = 'تعذر حفظ مسودة البيانات. أعد المحاولة.',
      );
      return false;
    } finally {
      // Auto-save completes silently unless showSavedBanner was requested.
    }
  }

  Future<void> _resumeFrozenDraft() async {
    if (_isResuming) return;
    setState(() {
      _isResuming = true;
      _validationError = null;
      _infoMessage = null;
    });
    try {
      final resumed = await _profileRepository.resumeDraft(
        expectedEditVersion: _draft?.editVersion,
      );
      if (!mounted) return;
      setState(() {
        _applyDraftState(resumed);
        _infoMessage = 'تم استئناف المسودة بنجاح. يمكنك متابعة التعديل الآن.';
      });
    } on ApiException catch (error) {
      if (!mounted) return;
      setState(() => _validationError = error.message);
    } catch (_) {
      if (!mounted) return;
      setState(
        () => _validationError = 'تعذر استئناف المسودة. أعد المحاولة.',
      );
    } finally {
      if (mounted) setState(() => _isResuming = false);
    }
  }

  Future<bool?> _askConflictResolution() => showDialog<bool>(
    context: context,
    barrierDismissible: false,
    builder: (dialogContext) => AlertDialog(
      title: Text(
        'تعارض في المسودة',
        style: AppTypography.cairo(fontWeight: FontWeight.w800),
      ),
      content: Text(
        'حُفظت نسخة أحدث من ملفك على الخادم. اختر النسخة التي تريد متابعتها.',
        style: AppTypography.cairo(),
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.pop(dialogContext, false),
          child: Text('تحميل الأحدث', style: AppTypography.cairo()),
        ),
        FilledButton(
          onPressed: () => Navigator.pop(dialogContext, true),
          child: Text('الاحتفاظ بتعديلاتي', style: AppTypography.cairo()),
        ),
      ],
    ),
  );

  @override
  void dispose() {
    _firstNameController.dispose();
    _fatherNameController.dispose();
    _grandfatherNameController.dispose();
    _familyNameController.dispose();
    _idNumberController.dispose();
    _issuePlaceController.dispose();
    _issueDateController.dispose();
    _expiryDateController.dispose();
    _birthPlaceController.dispose();
    _birthDateController.dispose();
    super.dispose();
  }

  Future<void> _selectDate(TextEditingController controller) async {
    if (_isReadOnly) return;
    final now = DateTime.now();
    final parsed = DateTime.tryParse(controller.text.trim());
    final initialDate =
        (parsed != null &&
            !parsed.isBefore(DateTime(1920)) &&
            !parsed.isAfter(DateTime(2050)))
        ? parsed
        : now;
    final picked = await showDatePicker(
      context: context,
      initialDate: initialDate,
      firstDate: DateTime(1920),
      lastDate: DateTime(2050),
      builder: (context, child) {
        return Theme(
          data: Theme.of(context).copyWith(
            colorScheme: const ColorScheme.light(
              primary: AppColors.primaryGold,
              onPrimary: Colors.white,
              onSurface: AppColors.navyDark,
            ),
          ),
          child: child!,
        );
      },
    );

    if (picked != null && mounted) {
      setState(() {
        final m = picked.month.toString().padLeft(2, '0');
        final d = picked.day.toString().padLeft(2, '0');
        controller.text = '${picked.year}-$m-$d';
      });
    }
  }

  String? _validateImageFile(String fileName, Uint8List bytes) {
    if (bytes.isEmpty) {
      return 'الملف المختار فارغ.';
    }
    if (bytes.length > maxFileSizeBytes) {
      return 'حجم الصورة يتجاوز الحد الأقصى المسموح به (15 ميجابايت).';
    }
    final dotIndex = fileName.lastIndexOf('.');
    if (dotIndex != -1 && dotIndex < fileName.length - 1) {
      final ext = fileName.substring(dotIndex + 1).toLowerCase();
      if (!allowedExtensions.contains(ext)) {
        return 'صيغة غير مدعومة. يُسمح فقط بملفات JPG أو JPEG أو PNG.';
      }
    }
    final isJpeg =
        bytes.length >= 3 &&
        bytes[0] == 0xFF &&
        bytes[1] == 0xD8 &&
        bytes[2] == 0xFF;
    final isPng =
        bytes.length >= 8 &&
        bytes[0] == 0x89 &&
        bytes[1] == 0x50 &&
        bytes[2] == 0x4E &&
        bytes[3] == 0x47 &&
        bytes[4] == 0x0D &&
        bytes[5] == 0x0A &&
        bytes[6] == 0x1A &&
        bytes[7] == 0x0A;
    if (!isJpeg && !isPng) {
      return 'محتوى الملف لا يطابق صورة JPG أو PNG صالحة.';
    }
    return null;
  }

  String _normalizedUploadFileName(String rawName, String docType, Uint8List bytes) {
    final trimmed = rawName.trim();
    if (trimmed.isNotEmpty) {
      final dot = trimmed.lastIndexOf('.');
      if (dot != -1 && dot < trimmed.length - 1) {
        final ext = trimmed.substring(dot + 1).toLowerCase();
        if (allowedExtensions.contains(ext)) return trimmed;
      }
    }
    final isPng =
        bytes.length >= 8 &&
        bytes[0] == 0x89 &&
        bytes[1] == 0x50 &&
        bytes[2] == 0x4E &&
        bytes[3] == 0x47;
    final ext = isPng ? 'png' : 'jpg';
    return '${docType.toLowerCase()}.$ext';
  }

  void _handlePhotoUploadOrChange(String target) {
    if (_isReadOnly) return;
    final slot = _slots[target]!;
    if (slot.isUploading || slot.isDeleting) return;

    if (widget.photoPicker != null) {
      _pickAndUploadPhoto(target, ImageSource.gallery);
      return;
    }

    showModalBottomSheet(
      context: context,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20.0)),
      ),
      builder: (ctx) {
        return SafeArea(
          child: Padding(
            padding: const EdgeInsets.symmetric(
              vertical: 20.0,
              horizontal: 24.0,
            ),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(
                  'اختيار مصدر الصورة',
                  style: AppTypography.cairo(
                    fontSize: 16.0,
                    fontWeight: FontWeight.bold,
                  ),
                ),
                const SizedBox(height: 16.0),
                ListTile(
                  leading: const Icon(
                    Icons.camera_alt_rounded,
                    color: AppColors.primaryGold,
                  ),
                  title: Text(
                    'التقاط بالكاميرا الآن',
                    style: AppTypography.cairo(fontWeight: FontWeight.w600),
                  ),
                  onTap: () async {
                    Navigator.pop(ctx);
                    await _pickAndUploadPhoto(target, ImageSource.camera);
                  },
                ),
                ListTile(
                  leading: const Icon(
                    Icons.photo_library_rounded,
                    color: AppColors.navyLight,
                  ),
                  title: Text(
                    'اختيار من ألبوم الصور',
                    style: AppTypography.cairo(fontWeight: FontWeight.w600),
                  ),
                  onTap: () async {
                    Navigator.pop(ctx);
                    await _pickAndUploadPhoto(target, ImageSource.gallery);
                  },
                ),
              ],
            ),
          ),
        );
      },
    );
  }

  Future<PickedIdentityPhoto?> _defaultPickPhoto(ImageSource source) async {
    final picked = await SafeMediaPicker.pickImage(source);
    if (picked == null) return null;
    return PickedIdentityPhoto(
      fileName: picked.fileName,
      bytes: picked.bytes,
      localPath: picked.path,
    );
  }

  Future<void> _pickAndUploadPhoto(String target, ImageSource source) async {
    if (!mounted || _isReadOnly) return;
    final slot = _slots[target]!;
    setState(() {
      _validationError = null;
      _infoMessage = null;
      slot.errorMessage = null;
    });

    try {
      final picked = widget.photoPicker != null
          ? await widget.photoPicker!(source)
          : await _defaultPickPhoto(source);
      if (picked == null || !mounted) return;

      final validationMsg = _validateImageFile(picked.fileName, picked.bytes);
      if (validationMsg != null) {
        setState(() {
          slot.errorMessage = validationMsg;
          _validationError = validationMsg;
        });
        return;
      }

      final docType = _targetToDocType[target]!;
      final normalizedName = _normalizedUploadFileName(
        picked.fileName,
        docType,
        picked.bytes,
      );

      await _executeUploadForSlot(
        target: target,
        docType: docType,
        bytes: picked.bytes,
        fileName: normalizedName,
        localPath: picked.localPath,
      );
    } on SafeMediaPickException catch (e) {
      if (!mounted) return;
      setState(() {
        slot.errorMessage = e.message;
        _validationError = e.message;
      });
    } on PlatformException {
      if (!mounted) return;
      setState(() {
        slot.errorMessage = 'تعذر فتح الكاميرا أو معرض الصور.';
        _validationError =
            'تعذر فتح الكاميرا أو معرض الصور. يرجى منح الإذن من إعدادات الجهاز.';
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        slot.errorMessage = 'تعذر معالجة الصورة المختارة. حاول بصورة أخرى.';
        _validationError = 'تعذر معالجة الصورة المختارة. حاول بصورة أخرى.';
      });
    }
  }

  Future<void> _retryPhotoUpload(String target) async {
    final slot = _slots[target]!;
    final bytes = slot.pendingRetryBytes;
    final fileName = slot.pendingRetryFileName;
    if (bytes == null || fileName == null || slot.isUploading) return;
    await _executeUploadForSlot(
      target: target,
      docType: _targetToDocType[target]!,
      bytes: bytes,
      fileName: fileName,
      localPath: slot.pendingRetryLocalPath,
    );
  }

  Future<void> _executeUploadForSlot({
    required String target,
    required String docType,
    required Uint8List bytes,
    required String fileName,
    String? localPath,
  }) async {
    final slot = _slots[target]!;
    final existingDocId = slot.documentId;

    setState(() {
      slot.isUploading = true;
      slot.errorMessage = null;
      slot.pendingRetryBytes = bytes;
      slot.pendingRetryFileName = fileName;
      slot.pendingRetryLocalPath = localPath;
      _validationError = null;
      _infoMessage = null;
    });

    try {
      final ProfileDocumentDto doc;
      if (existingDocId != null && existingDocId.isNotEmpty) {
        doc = await _profileRepository.replaceDocument(
          documentId: existingDocId,
          fileBytes: bytes,
          fileName: fileName,
          expectedEditVersion: _draft?.editVersion,
        );
      } else {
        doc = await _profileRepository.uploadDocument(
          documentType: docType,
          fileBytes: bytes,
          fileName: fileName,
          expectedEditVersion: _draft?.editVersion,
        );
      }

      if (!mounted) return;
      setState(() {
        _draft = _profileRepository.cachedDraft ?? _draft;
        slot.isUploading = false;
        slot.documentId = doc.id;
        slot.fileName = doc.fileName ?? fileName;
        slot.localPath = localPath;
        slot.bytes = bytes;
        slot.documentStatus = doc.documentStatus;
        slot.rejectionReason = doc.rejectionReason;
        slot.errorMessage = null;
        slot.pendingRetryBytes = null;
        slot.pendingRetryFileName = null;
        slot.pendingRetryLocalPath = null;
      });
      try {
        PaintingBinding.instance.imageCache.clear();
      } catch (_) {}
    } on ConflictException catch (e) {
      if (!mounted) return;
      if (e.code == 'DRAFT_FROZEN') {
        setState(() {
          slot.isUploading = false;
          slot.errorMessage = 'المسودة مجمدة';
          _draft = _draft?.copyWith(draftStatus: 'Frozen');
          _validationError = e.message;
        });
        return;
      }
      if (e.code == 'CONCURRENCY_CONFLICT') {
        final latest = _profileRepository.latestServerDraft;
        if (latest != null) {
          _applyDraftState(latest);
        }
      }
      setState(() {
        slot.isUploading = false;
        slot.errorMessage = 'تعذر الرفع — أعد المحاولة';
        _validationError = e.message;
      });
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() {
        slot.isUploading = false;
        slot.errorMessage = 'تعذر الرفع — أعد المحاولة';
        _validationError = e.message;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        slot.isUploading = false;
        slot.errorMessage = 'تعذر الرفع — أعد المحاولة';
        _validationError =
            'تعذر رفع الملف. تحقق من الاتصال ثم أعد المحاولة.';
      });
    }
  }

  Future<void> _removePhoto(String target) async {
    if (_isReadOnly) return;
    final slot = _slots[target]!;
    final documentId = slot.documentId;
    if (documentId == null || documentId.isEmpty) {
      setState(() => slot.clearUploaded());
      return;
    }

    setState(() {
      slot.isDeleting = true;
      slot.errorMessage = null;
      _validationError = null;
    });

    try {
      await _profileRepository.deleteDocument(
        documentId,
        expectedEditVersion: _draft?.editVersion,
      );
      if (!mounted) return;
      setState(() {
        _draft = _profileRepository.cachedDraft ?? _draft;
        slot.isDeleting = false;
        slot.clearUploaded();
      });
    } on ConflictException catch (e) {
      if (!mounted) return;
      setState(() {
        slot.isDeleting = false;
        slot.errorMessage = e.message;
        _validationError = e.message;
        if (e.code == 'DRAFT_FROZEN') {
          _draft = _draft?.copyWith(draftStatus: 'Frozen');
        }
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        slot.isDeleting = false;
        slot.errorMessage = 'تعذر الحذف';
        _validationError = 'تعذر حذف الملف. أعد المحاولة.';
      });
    }
  }

  void _openPhotoPreview(String title, Uint8List bytes) {
    showDialog<void>(
      context: context,
      builder: (ctx) => Dialog(
        insetPadding: const EdgeInsets.all(16.0),
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(16.0),
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Padding(
              padding: const EdgeInsets.symmetric(
                horizontal: 16.0,
                vertical: 12.0,
              ),
              child: Row(
                children: [
                  Expanded(
                    child: Text(
                      title,
                      style: AppTypography.cairo(
                        fontSize: 15.0,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                  ),
                  IconButton(
                    icon: const Icon(Icons.close_rounded),
                    onPressed: () => Navigator.pop(ctx),
                  ),
                ],
              ),
            ),
            Flexible(
              child: ClipRRect(
                borderRadius: const BorderRadius.vertical(
                  bottom: Radius.circular(16.0),
                ),
                child: InteractiveViewer(
                  child: Image.memory(
                    bytes,
                    fit: BoxFit.contain,
                    cacheWidth: 1200,
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Future<void> _handleSkip() async {
    final cachedProfile = _profileRepository.cachedProfile;
    if (cachedProfile != null) {
      AuthRepository.instance.syncStoreFromProfile(cachedProfile);
    }
    if (!mounted) return;
    widget.onSkip?.call();
  }

  String? _validate12FieldsAnd4DocsLocally() {
    if (_firstNameController.text.trim().isEmpty ||
        _fatherNameController.text.trim().isEmpty ||
        _grandfatherNameController.text.trim().isEmpty ||
        _familyNameController.text.trim().isEmpty) {
      return 'يرجى إدخال الاسم الرباعي كاملاً (الأول، الأب، الجد، اللقب).';
    }
    if (_idNumberController.text.trim().isEmpty) {
      return 'يرجى إدخال رقم البطاقة الشخصية.';
    }
    if (_issuePlaceController.text.trim().isEmpty) {
      return 'يرجى إدخال جهة إصدار الهوية.';
    }
    final issueDate = DateTime.tryParse(_issueDateController.text.trim());
    final expiryDate = DateTime.tryParse(_expiryDateController.text.trim());
    final birthDate = DateTime.tryParse(_birthDateController.text.trim());
    if (issueDate == null || expiryDate == null || birthDate == null) {
      return 'يرجى تحديد تاريخ الإصدار وتاريخ الانتهاء وتاريخ الميلاد.';
    }
    if (!expiryDate.isAfter(issueDate)) {
      return 'يجب أن يكون تاريخ انتهاء الهوية بعد تاريخ الإصدار.';
    }
    if (_birthPlaceController.text.trim().isEmpty) {
      return 'يرجى إدخال مكان الميلاد.';
    }
    if (!_slots['avatar']!.hasUploadedDocument) {
      return 'يرجى رفع الصورة الشخصية.';
    }
    if (!_slots['front']!.hasUploadedDocument) {
      return 'يرجى رفع صورة الهوية من الأمام.';
    }
    if (!_slots['back']!.hasUploadedDocument) {
      return 'يرجى رفع صورة الهوية من الخلف.';
    }
    if (!_slots['selfie']!.hasUploadedDocument) {
      return 'يرجى رفع صورة السيلفي مع الهوية.';
    }
    if (_slots.values.any((s) => s.isUploading || s.isDeleting)) {
      return 'يرجى الانتظار حتى اكتمال رفع جميع الصور.';
    }
    return null;
  }

  bool _highlightMissing = false;

  Future<void> _submitVerification() async {
    if (_isSubmitting || _isReadOnly) return;
    setState(() {
      _validationError = null;
      _infoMessage = null;
    });

    final formValid = _formKey.currentState?.validate() ?? false;
    final localError = _validate12FieldsAnd4DocsLocally();
    if (!formValid || localError != null) {
      final hasMissing =
          _firstNameController.text.trim().isEmpty ||
          _fatherNameController.text.trim().isEmpty ||
          _grandfatherNameController.text.trim().isEmpty ||
          _familyNameController.text.trim().isEmpty ||
          _idNumberController.text.trim().isEmpty ||
          _issuePlaceController.text.trim().isEmpty ||
          _issueDateController.text.trim().isEmpty ||
          _expiryDateController.text.trim().isEmpty ||
          _birthDateController.text.trim().isEmpty ||
          _birthPlaceController.text.trim().isEmpty ||
          !_slots['avatar']!.hasUploadedDocument ||
          !_slots['front']!.hasUploadedDocument ||
          !_slots['back']!.hasUploadedDocument ||
          !_slots['selfie']!.hasUploadedDocument;
      setState(() => _highlightMissing = hasMissing);
      if (hasMissing) {
        CenteredErrorOverlay.showMissingFields(context);
      } else {
        CenteredErrorOverlay.show(
          context,
          localError ?? 'يرجى التحقق من صحة البيانات المدخلة.',
        );
      }
      return;
    }

    setState(() => _isSubmitting = true);
    final isDriverSequential = !widget.isolated && widget.userRole == 'سائق';
    final isContinuation = !widget.isolated && !isDriverSequential && widget.onNext != null;
    try {
      final saved = await _saveCurrentDraft();
      if (!mounted) return;
      if (!saved) {
        setState(() => _isSubmitting = false);
        return;
      }

      if (isContinuation) {
        setState(() => _isSubmitting = false);
        widget.onNext?.call();
        return;
      }

      final readiness = await _profileRepository.getReadiness();
      if (!mounted) return;
      if (!readiness.isReady) {
        setState(() {
          _isSubmitting = false;
          _highlightMissing = true;
        });
        if (readiness.missingFields.isNotEmpty ||
            readiness.missingDocuments.isNotEmpty) {
          CenteredErrorOverlay.showMissingFields(context);
        } else {
          CenteredErrorOverlay.show(
            context,
            _formatReadinessErrors(readiness),
          );
        }
        return;
      }

      setState(() => _isSubmitting = false);
      final confirmed = await _showPreSubmitReviewDialog();
      if (confirmed != true || !mounted) return;

      setState(() => _isSubmitting = true);
      final submitted = await _profileRepository.submitDraft(
        expectedEditVersion: readiness.editVersion,
      );
      final status = submitted.toVerificationStatusDto();

      UserProfileViewDto? profile;
      try {
        profile = await _profileRepository.getMyProfile(forceRefresh: true);
        if (profile != null) {
          AuthRepository.instance.syncStoreFromProfile(profile);
        }
      } catch (_) {
        // Submission succeeded on server; update local store status immediately.
      }
      if (profile == null) {
        final current = AuthSimulationStore.instance.currentUser;
        if (current != null &&
            current.verificationStatus != AccountVerificationStatus.verified) {
          AuthSimulationStore.instance.setCurrentUser(
            current.copyWith(
              verificationStatus: AccountVerificationStatus.pendingReview,
            ),
          );
        }
      }

      if (!mounted) return;
      setState(() {
        _isSubmitting = false;
        _verificationStatus = status;
        _draft = (_draft ?? ProfileDraftDto(
          revision: readiness.editVersion + 1,
          updatedAtUtc: DateTime.now().toUtc(),
          fullName: _composedFullName,
        )).copyWith(
          draftStatus: 'Submitted',
          revision: readiness.editVersion + 1,
        );
      });

      if (isDriverSequential && widget.onNext != null) {
        widget.onNext?.call();
      } else if (widget.isolated) {
        if (widget.onBack != null) {
          widget.onBack!.call();
        } else if (mounted) {
          Navigator.of(context).maybePop();
        }
      } else {
        await _showSubmittedConfirmationDialog(status);
      }
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() {
        _isSubmitting = false;
        if (e.code == 'DRAFT_FROZEN') {
          _draft = _draft?.copyWith(draftStatus: 'Frozen');
        } else if (e.code == 'DRAFT_APPROVED') {
          _draft = _draft?.copyWith(draftStatus: 'Approved');
        } else if (e.code == 'ALREADY_SUBMITTED' ||
            e.code == 'ACTIVE_REQUEST_EXISTS') {
          _draft = _draft?.copyWith(draftStatus: 'Submitted');
        }
      });
      CenteredErrorOverlay.show(context, e.message, code: e.code);
    } catch (_) {
      if (!mounted) return;
      setState(() => _isSubmitting = false);
      CenteredErrorOverlay.show(
        context,
        'تعذر إرسال طلب التوثيق. تحقق من الاتصال وأعد المحاولة.',
      );
    }
  }

  String _formatReadinessErrors(DraftReadinessDto readiness) {
    if (readiness.validationErrors.isNotEmpty) {
      return ErrorLocalizer.localize(readiness.validationErrors.first);
    }
    if (readiness.missingFields.isNotEmpty ||
        readiness.missingDocuments.isNotEmpty) {
      return ErrorLocalizer.missingRequiredFieldsMessage;
    }
    return 'المسودة غير مكتملة للإرسال.';
  }

  Future<bool?> _showPreSubmitReviewDialog() {
    return showDialog<bool>(
      context: context,
      barrierDismissible: false,
      builder: (ctx) => AlertDialog(
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(20.0),
        ),
        title: Text(
          'مراجعة طلب التوثيق قبل الإرسال',
          style: AppTypography.cairo(fontSize: 16.0, fontWeight: FontWeight.w800),
        ),
        content: SizedBox(
          width: double.maxFinite,
          child: SingleChildScrollView(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              children: [
                _reviewRow('الاسم الرباعي', _composedFullName),
                _reviewRow('نوع الهوية', _idType),
                _reviewRow('الجنسية', _nationality),
                _reviewRow('رقم الهوية', _idNumberController.text.trim()),
                _reviewRow('جهة الإصدار', _issuePlaceController.text.trim()),
                _reviewRow('تاريخ الإصدار', _issueDateController.text.trim()),
                _reviewRow('تاريخ الانتهاء', _expiryDateController.text.trim()),
                _reviewRow('مكان الميلاد', _birthPlaceController.text.trim()),
                _reviewRow('تاريخ الميلاد', _birthDateController.text.trim()),
                const SizedBox(height: 12.0),
                Text(
                  'الوثائق المرفقة (4/4)',
                  style: AppTypography.cairo(
                    fontSize: 13.0,
                    fontWeight: FontWeight.w800,
                  ),
                ),
                const SizedBox(height: 8.0),
                Wrap(
                  spacing: 8.0,
                  runSpacing: 8.0,
                  children: [
                    _reviewThumb('الشخصية', _slots['avatar']!.bytes),
                    _reviewThumb('الأمام', _slots['front']!.bytes),
                    _reviewThumb('الخلف', _slots['back']!.bytes),
                    _reviewThumb('السيلفي', _slots['selfie']!.bytes),
                  ],
                ),
              ],
            ),
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx, false),
            child: Text('تعديل البيانات', style: AppTypography.cairo()),
          ),
          ElevatedButton(
            onPressed: () => Navigator.pop(ctx, true),
            style: ElevatedButton.styleFrom(
              backgroundColor: AppColors.primaryGold,
              foregroundColor: AppColors.navyDark,
            ),
            child: Text(
              'تأكيد وإرسال',
              style: AppTypography.cairo(fontWeight: FontWeight.w800),
            ),
          ),
        ],
      ),
    );
  }

  Widget _reviewRow(String label, String value) => Padding(
    padding: const EdgeInsets.symmetric(vertical: 3.0),
    child: Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          '$label: ',
          style: AppTypography.cairo(
            fontSize: 12.0,
            fontWeight: FontWeight.w700,
            color: AppColors.textSubtle,
          ),
        ),
        Expanded(
          child: Text(
            value,
            style: AppTypography.cairo(
              fontSize: 12.5,
              fontWeight: FontWeight.w700,
            ),
          ),
        ),
      ],
    ),
  );

  Widget _reviewThumb(String label, Uint8List? bytes) => Column(
    mainAxisSize: MainAxisSize.min,
    children: [
      Container(
        width: 56.0,
        height: 48.0,
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(8.0),
          border: Border.all(color: AppColors.borderLight),
          color: AppColors.statusNeutralBg,
        ),
        child: ClipRRect(
          borderRadius: BorderRadius.circular(8.0),
          child: bytes != null
              ? Image.memory(bytes, fit: BoxFit.cover, cacheWidth: 200)
              : const Icon(Icons.check_circle_outline, color: AppColors.success),
        ),
      ),
      const SizedBox(height: 3.0),
      Text(label, style: AppTypography.cairo(fontSize: 10.0)),
    ],
  );

  Future<void> _showSubmittedConfirmationDialog(
    ProfileVerificationStatusDto status,
  ) {
    return showDialog<void>(
      context: context,
      barrierDismissible: false,
      builder: (ctx) => AlertDialog(
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(20.0),
        ),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const SizedBox(height: 10.0),
            Container(
              width: 64.0,
              height: 64.0,
              decoration: const BoxDecoration(
                color: AppColors.infoBg,
                shape: BoxShape.circle,
              ),
              child: const Icon(
                Icons.hourglass_top_rounded,
                color: AppColors.info,
                size: 38.0,
              ),
            ),
            const SizedBox(height: 18.0),
            Text(
              status.isSubmitted
                  ? 'تم إرسال طلب التوثيق'
                  : (status.isApproved
                        ? 'الحساب موثق ومعتمد'
                        : 'تم استلام طلبك'),
              style: AppTypography.cairo(
                fontSize: 18.0,
                fontWeight: FontWeight.w800,
                color: Theme.of(context).colorScheme.onSurface,
              ),
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: 8.0),
            Text(
              'تم استلام طلبك وحفظ وثائقك بنجاح، وهو الآن قيد المراجعة.',
              style: AppTypography.cairo(
                fontSize: 13.0,
                color: Theme.of(context).colorScheme.onSurfaceVariant,
              ),
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: 24.0),
            SizedBox(
              width: double.infinity,
              height: 46.0,
              child: ElevatedButton(
                onPressed: () {
                  Navigator.pop(ctx);
                  widget.onVerificationComplete?.call(
                    status.isSubmitted || status.isApproved,
                  );
                },
                style: ElevatedButton.styleFrom(
                  backgroundColor: AppColors.primaryGold,
                  foregroundColor: AppColors.navyDark,
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(12.0),
                  ),
                ),
                child: Text(
                  'موافق',
                  style: AppTypography.cairo(
                    fontSize: 15.0,
                    fontWeight: FontWeight.w800,
                    color: AppColors.navyDark,
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final bgColor = isDark ? AppColors.navyDark : AppColors.surfaceLight;
    final clarificationNotes =
        widget.publicNotes ??
        _verificationStatus?.publicNotes ??
        _draft?.rejectionInfo?.rejectionReasonSummary;

    return Scaffold(
      backgroundColor: bgColor,
      appBar: _buildAppBar(isDark),
      body: SafeArea(
        child: _isLoading
            ? const Center(child: CircularProgressIndicator())
            : Center(
                child: ConstrainedBox(
                  constraints: const BoxConstraints(
                    maxWidth: AppBreakpoints.compactMax,
                  ),
                  child: Column(
                    children: [
                      Expanded(
                        child: ScrollConfiguration(
                          behavior: ScrollConfiguration.of(
                            context,
                          ).copyWith(scrollbars: false),
                          child: SingleChildScrollView(
                            primary: false,
                            physics: const BouncingScrollPhysics(),
                            padding: const EdgeInsets.symmetric(
                              horizontal: AppDimensions.spaceXl,
                              vertical: AppDimensions.spaceSm,
                            ),
                            child: Form(
                              key: _formKey,
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.stretch,
                                children: [
                                  _buildAvatarSection(isDark),
                                  const SizedBox(height: 12.0),

                                  if (_isFrozen) ...[
                                    _buildFrozenBanner(),
                                    const SizedBox(height: 12.0),
                                  ] else if (_isSubmittedOrUnderReview) ...[
                                    _buildReadOnlyStatusBanner(
                                      title: 'طلب التوثيق قيد المراجعة',
                                      subtitle:
                                          'تم إرسال بياناتك ووثائقك للمراجعة. الشاشة متاحة للعرض فقط حتى صدور قرار المراجعة.',
                                      color: AppColors.primaryGold,
                                      bgColor: AppColors.infoBg,
                                      icon: Icons.hourglass_top_rounded,
                                    ),
                                    const SizedBox(height: 12.0),
                                  ] else if (_isApproved) ...[
                                    _buildReadOnlyStatusBanner(
                                      title: 'حسابك موثق ومعتمد',
                                      subtitle:
                                          'تم اعتماد بيانات هويتك بنجاح.',
                                      color: AppColors.success,
                                      bgColor: AppColors.successBg,
                                      icon: Icons.verified_rounded,
                                    ),
                                    const SizedBox(height: 12.0),
                                  ],

                                  if (clarificationNotes != null &&
                                      clarificationNotes.trim().isNotEmpty) ...[
                                    ClarificationBannerWidget(
                                      publicNotes: clarificationNotes,
                                    ),
                                    const SizedBox(height: 10.0),
                                  ],

                                  _buildSectionTitle(),
                                  const SizedBox(height: 10.0),

                                  if (_composedFullName.isNotEmpty) ...[
                                    Container(
                                      padding: const EdgeInsets.symmetric(
                                        horizontal: 12.0,
                                        vertical: 8.0,
                                      ),
                                      decoration: BoxDecoration(
                                        color: isDark
                                            ? AppColors.navyMedium
                                            : Colors.white,
                                        borderRadius: BorderRadius.circular(10.0),
                                        border: Border.all(
                                          color: AppColors.borderLight,
                                        ),
                                      ),
                                      child: Row(
                                        children: [
                                          const Icon(
                                            Icons.person_outline_rounded,
                                            size: 18.0,
                                          ),
                                          const SizedBox(width: 8.0),
                                          Expanded(
                                            child: Text(
                                              _composedFullName,
                                              style: AppTypography.cairo(
                                                fontSize: 13.5,
                                                fontWeight: FontWeight.w700,
                                              ),
                                            ),
                                          ),
                                        ],
                                      ),
                                    ),
                                    const SizedBox(height: 14.0),
                                  ],

                                  Row(
                                    children: [
                                      Expanded(
                                        child: _buildTextFieldWithTopLabel(
                                          label: 'الاسم الأول',
                                          controller: _firstNameController,
                                          icon: Icons.person_outline_rounded,
                                          isDark: isDark,
                                          enabled: !_isReadOnly,
                                        ),
                                      ),
                                      const SizedBox(width: 10.0),
                                      Expanded(
                                        child: _buildTextFieldWithTopLabel(
                                          label: 'اسم الأب',
                                          controller: _fatherNameController,
                                          icon: Icons.person_outline_rounded,
                                          isDark: isDark,
                                          enabled: !_isReadOnly,
                                        ),
                                      ),
                                    ],
                                  ),
                                  const SizedBox(height: 12.0),

                                  Row(
                                    children: [
                                      Expanded(
                                        child: _buildTextFieldWithTopLabel(
                                          label: 'اسم الجد',
                                          controller:
                                              _grandfatherNameController,
                                          icon: Icons.person_outline_rounded,
                                          isDark: isDark,
                                          enabled: !_isReadOnly,
                                        ),
                                      ),
                                      const SizedBox(width: 10.0),
                                      Expanded(
                                        child: _buildTextFieldWithTopLabel(
                                          label: 'اللقب',
                                          controller: _familyNameController,
                                          icon: Icons.person_outline_rounded,
                                          isDark: isDark,
                                          enabled: !_isReadOnly,
                                        ),
                                      ),
                                    ],
                                  ),
                                  const SizedBox(height: 12.0),

                                  _buildDropdownField(
                                    label: 'نوع الهوية',
                                    value: _idType,
                                    items: idTypes,
                                    onChanged: _isReadOnly
                                        ? null
                                        : (val) {
                                            if (val != null) {
                                              setState(() => _idType = val);
                                            }
                                          },
                                    isDark: isDark,
                                  ),
                                  const SizedBox(height: 12.0),

                                  _buildDropdownField(
                                    label: 'الجنسية',
                                    value: _nationality,
                                    items: approvedNationalities,
                                    onChanged: _isReadOnly
                                        ? null
                                        : (val) {
                                            if (val != null) {
                                              setState(() => _nationality = val);
                                            }
                                          },
                                    isDark: isDark,
                                  ),
                                  const SizedBox(height: 12.0),

                                  _buildIdNumberField(isDark),
                                  const SizedBox(height: 12.0),

                                  _buildTextFieldWithTopLabel(
                                    label: 'جهة إصدار الهوية',
                                    controller: _issuePlaceController,
                                    icon: Icons.business_outlined,
                                    isDark: isDark,
                                    enabled: !_isReadOnly,
                                  ),
                                  const SizedBox(height: 12.0),

                                  _buildDateFieldWithTopLabel(
                                    fieldKey: const Key('date_issue'),
                                    label: 'تاريخ إصدار الهوية',
                                    controller: _issueDateController,
                                    isDark: isDark,
                                  ),
                                  const SizedBox(height: 12.0),

                                  _buildDateFieldWithTopLabel(
                                    fieldKey: const Key('date_expiry'),
                                    label: 'تاريخ إنتهاء الهوية',
                                    controller: _expiryDateController,
                                    isDark: isDark,
                                  ),
                                  const SizedBox(height: 12.0),

                                  _buildTextFieldWithTopLabel(
                                    label: 'مكان الميلاد',
                                    controller: _birthPlaceController,
                                    icon: Icons.location_on_outlined,
                                    isDark: isDark,
                                    enabled: !_isReadOnly,
                                  ),
                                  const SizedBox(height: 12.0),

                                  _buildDateFieldWithTopLabel(
                                    fieldKey: const Key('date_birth'),
                                    label: 'تاريخ الميلاد',
                                    controller: _birthDateController,
                                    isDark: isDark,
                                  ),
                                  const SizedBox(height: 16.0),

                                  _buildDocumentPhotosSection(isDark),
                                  const SizedBox(height: 18.0),
                                ],
                              ),
                            ),
                          ),
                        ),
                      ),
                      _buildStickyBottomActions(isDark),
                    ],
                  ),
                ),
              ),
      ),
    );
  }

  Widget _buildFrozenBanner() => Container(
    padding: const EdgeInsets.all(12.0),
    decoration: BoxDecoration(
      color: AppColors.infoBg,
      borderRadius: BorderRadius.circular(12.0),
      border: Border.all(color: AppColors.primaryGold),
    ),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Row(
          children: [
            const Icon(Icons.pause_circle_outline, color: AppColors.primaryGold),
            const SizedBox(width: 8.0),
            Expanded(
              child: Text(
                'المسودة مجمدة بسبب عدم النشاط. يجب استئنافها قبل التعديل أو الإرسال.',
                style: AppTypography.cairo(
                  fontSize: 12.5,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ),
          ],
        ),
        const SizedBox(height: 8.0),
        ElevatedButton(
          onPressed: _isResuming ? null : _resumeFrozenDraft,
          style: ElevatedButton.styleFrom(
            backgroundColor: AppColors.primaryGold,
            foregroundColor: AppColors.navyDark,
          ),
          child: _isResuming
              ? const SizedBox(
                  width: 18.0,
                  height: 18.0,
                  child: CircularProgressIndicator(strokeWidth: 2.0),
                )
              : Text(
                  'استئناف المسودة الآن',
                  style: AppTypography.cairo(fontWeight: FontWeight.w800),
                ),
        ),
      ],
    ),
  );

  Widget _buildReadOnlyStatusBanner({
    required String title,
    required String subtitle,
    required Color color,
    required Color bgColor,
    required IconData icon,
  }) => Container(
    padding: const EdgeInsets.all(12.0),
    decoration: BoxDecoration(
      color: bgColor,
      borderRadius: BorderRadius.circular(12.0),
      border: Border.all(color: color),
    ),
    child: Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Icon(icon, color: color, size: 22.0),
        const SizedBox(width: 10.0),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                title,
                style: AppTypography.cairo(
                  fontSize: 13.5,
                  fontWeight: FontWeight.w800,
                ),
              ),
              const SizedBox(height: 2.0),
              Text(subtitle, style: AppTypography.cairo(fontSize: 12.0)),
            ],
          ),
        ),
      ],
    ),
  );

  PreferredSizeWidget _buildAppBar(bool isDark) {
    return AppBar(
      backgroundColor: isDark ? AppColors.navyDark : Colors.white,
      elevation: 0,
      centerTitle: true,
      automaticallyImplyLeading: false,
      title: Text(
        'بيانات الهوية',
        style: AppTypography.cairo(
          fontSize: 18.0,
          fontWeight: FontWeight.w800,
          color: isDark ? AppColors.textWhite : AppColors.navyDark,
        ),
      ),
      actions: [
        Padding(
          padding: const EdgeInsets.only(right: 8.0),
          child: InkWell(
            onTap: () async {
              if (_isReadOnly) {
                widget.onBack?.call();
                return;
              }
              await _saveCurrentDraft();
              if (mounted) widget.onBack?.call();
            },
            borderRadius: BorderRadius.circular(12.0),
            child: Container(
              width: 38.0,
              height: 38.0,
              decoration: BoxDecoration(
                color: isDark
                    ? AppColors.navyMedium
                    : AppColors.backgroundLight,
                borderRadius: BorderRadius.circular(10.0),
                border: Border.all(
                  color: isDark
                      ? Colors.white.withValues(alpha: 0.1)
                      : AppColors.borderLight,
                ),
              ),
              child: const Icon(
                Icons.arrow_forward_ios_rounded,
                size: 16.0,
                color: null,
              ),
            ),
          ),
        ),
      ],
    );
  }

  Widget _buildAvatarSection(bool isDark) {
    final slot = _slots['avatar']!;
    return Center(
      child: Column(
        children: [
          Stack(
            clipBehavior: Clip.none,
            children: [
              InkWell(
                onTap: () {
                  if (_isReadOnly && slot.bytes != null) {
                    _openPhotoPreview('الصورة الشخصية', slot.bytes!);
                  } else if (!_isReadOnly) {
                    _handlePhotoUploadOrChange('avatar');
                  }
                },
                customBorder: const CircleBorder(),
                child: Container(
                  width: 90.0,
                  height: 90.0,
                  decoration: BoxDecoration(
                    color: isDark
                        ? AppColors.navyMedium
                        : AppColors.statusNeutralBg,
                    shape: BoxShape.circle,
                    border: Border.all(
                      color: slot.isRejected ||
                              slot.errorMessage != null ||
                              (_highlightMissing &&
                                  slot.bytes == null &&
                                  (slot.documentId == null ||
                                      slot.documentId!.isEmpty))
                          ? AppColors.errorDark
                          : (isDark
                                ? Colors.white.withValues(alpha: 0.15)
                                : AppColors.borderLight),
                      width: 2.0,
                    ),
                  ),
                  child: ClipOval(
                    child: slot.isUploading || slot.isDeleting
                        ? const Center(
                            child: CircularProgressIndicator(strokeWidth: 2.5),
                          )
                        : (slot.bytes != null
                              ? Image.memory(
                                  slot.bytes!,
                                  fit: BoxFit.cover,
                                  cacheWidth: 300,
                                  errorBuilder: (_, _, _) => const Icon(
                                    Icons.camera_alt_outlined,
                                    size: 38.0,
                                  ),
                                )
                              : const Icon(
                                  Icons.camera_alt_outlined,
                                  size: 38.0,
                                )),
                  ),
                ),
              ),
              if (!_isReadOnly && !slot.isUploading && !slot.isDeleting)
                Positioned(
                  top: 2.0,
                  right: 2.0,
                  child: InkWell(
                    key: const Key('upload_photo_avatar'),
                    onTap: () => _handlePhotoUploadOrChange('avatar'),
                    child: Container(
                      width: 26.0,
                      height: 26.0,
                      decoration: BoxDecoration(
                        color: AppColors.primaryGold,
                        shape: BoxShape.circle,
                        border: Border.all(color: Colors.white, width: 2.0),
                      ),
                      child: const Icon(
                        Icons.add,
                        color: Colors.white,
                        size: 16.0,
                      ),
                    ),
                  ),
                ),
              if (!_isReadOnly &&
                  slot.hasImage &&
                  !slot.isUploading &&
                  !slot.isDeleting)
                Positioned(
                  top: 0,
                  left: 0,
                  child: InkWell(
                    key: const Key('delete_photo_avatar'),
                    onTap: () => _removePhoto('avatar'),
                    child: Container(
                      padding: const EdgeInsets.all(3.0),
                      decoration: const BoxDecoration(
                        color: Color(0xCC0F172A),
                        shape: BoxShape.circle,
                      ),
                      child: const Icon(
                        Icons.close_rounded,
                        color: Colors.white,
                        size: 13.0,
                      ),
                    ),
                  ),
                ),
            ],
          ),
          const SizedBox(height: 8.0),
          Text(
            'الصورة الشخصية',
            style: AppTypography.cairo(
              fontSize: 13.5,
              fontWeight: FontWeight.w700,
              color: isDark ? AppColors.textWhite : AppColors.navyDark,
            ),
          ),
          if (slot.bytes != null && !_isReadOnly)
            TextButton.icon(
              onPressed: () =>
                  _openPhotoPreview('الصورة الشخصية', slot.bytes!),
              icon: const Icon(Icons.visibility_outlined, size: 14.0),
              label: Text(
                'معاينة',
                style: AppTypography.cairo(fontSize: 11.5),
              ),
            ),
          if (slot.errorMessage != null) ...[
            Text(
              slot.errorMessage!,
              style: AppTypography.cairo(
                fontSize: 11.0,
                color: AppColors.errorDark,
              ),
              textAlign: TextAlign.center,
            ),
            if (slot.pendingRetryBytes != null)
              TextButton.icon(
                key: const Key('retry_photo_avatar'),
                onPressed: () => _retryPhotoUpload('avatar'),
                icon: const Icon(Icons.refresh_rounded, size: 15.0),
                label: Text(
                  'إعادة المحاولة',
                  style: AppTypography.cairo(fontSize: 11.5),
                ),
              ),
          ],
        ],
      ),
    );
  }

  Widget _buildSectionTitle() {
    return Align(
      alignment: AlignmentDirectional.centerStart,
      child: Text(
        'بيانات الهوية',
        style: AppTypography.cairo(
          fontSize: 19.0,
          fontWeight: FontWeight.w800,
          color: Theme.of(context).colorScheme.onSurface,
        ),
        textAlign: TextAlign.start,
      ),
    );
  }

  Widget _buildDropdownField({
    required String label,
    required String? value,
    required List<String> items,
    required ValueChanged<String?>? onChanged,
    required bool isDark,
  }) {
    return Stack(
      clipBehavior: Clip.none,
      children: [
        Container(
          padding: const EdgeInsets.symmetric(horizontal: 14.0, vertical: 4.0),
          decoration: BoxDecoration(
            color: isDark ? AppColors.navyMedium : Colors.white,
            borderRadius: BorderRadius.circular(12.0),
            border: Border.all(
              color: isDark
                  ? Colors.white.withValues(alpha: 0.15)
                  : AppColors.borderLightInput,
            ),
          ),
          child: DropdownButtonHideUnderline(
            child: DropdownButton<String>(
              value: value,
              hint: Text(
                'اختر $label',
                style: AppTypography.cairo(fontSize: 13.0),
              ),
              isExpanded: true,
              icon: const Icon(Icons.keyboard_arrow_down_rounded, color: null),
              items: items.map((item) {
                return DropdownMenuItem<String>(
                  value: item,
                  child: Text(
                    item,
                    style: AppTypography.cairo(
                      fontSize: 14.0,
                      fontWeight: FontWeight.w700,
                      color: isDark ? AppColors.textWhite : AppColors.navyDark,
                    ),
                  ),
                );
              }).toList(),
              onChanged: onChanged,
            ),
          ),
        ),
        Positioned(
          top: -10.0,
          right: 14.0,
          child: Container(
            padding: const EdgeInsets.symmetric(horizontal: 6.0),
            color: isDark ? AppColors.navyDark : Colors.white,
            child: Text(
              label,
              style: AppTypography.cairo(
                fontSize: 11.0,
                fontWeight: FontWeight.w700,
                color: isDark
                    ? Theme.of(context).colorScheme.onSurfaceVariant
                    : AppColors.navyDark,
              ),
            ),
          ),
        ),
      ],
    );
  }

  Widget _buildIdNumberField(bool isDark) {
    return Stack(
      clipBehavior: Clip.none,
      children: [
        Container(
          padding: const EdgeInsets.symmetric(horizontal: 10.0, vertical: 4.0),
          decoration: BoxDecoration(
            color: isDark ? AppColors.navyMedium : Colors.white,
            borderRadius: BorderRadius.circular(12.0),
            border: Border.all(
              color: isDark
                  ? Colors.white.withValues(alpha: 0.15)
                  : AppColors.borderLightInput,
            ),
          ),
          child: Row(
            children: [
              Expanded(
                child: TextFormField(
                  controller: _idNumberController,
                  enabled: !_isReadOnly,
                  keyboardType: TextInputType.text,
                  textAlign: TextAlign.start,
                  style: AppTypography.cairo(
                    fontSize: 14.5,
                    fontWeight: FontWeight.w800,
                    letterSpacing: 0.8,
                    color: isDark ? AppColors.textWhite : AppColors.navyDark,
                  ),
                  decoration: const InputDecoration(
                    border: InputBorder.none,
                    isDense: true,
                    contentPadding: EdgeInsets.symmetric(vertical: 10.0),
                  ),
                ),
              ),
              const Icon(Icons.badge_outlined, color: null, size: 20.0),
            ],
          ),
        ),
        Positioned(
          top: -10.0,
          right: 14.0,
          child: Container(
            padding: const EdgeInsets.symmetric(horizontal: 6.0),
            color: isDark ? AppColors.navyDark : Colors.white,
            child: Text(
              'رقم البطاقة الشخصية',
              style: AppTypography.cairo(
                fontSize: 11.0,
                fontWeight: FontWeight.w700,
                color: isDark
                    ? Theme.of(context).colorScheme.onSurfaceVariant
                    : AppColors.navyDark,
              ),
            ),
          ),
        ),
      ],
    );
  }

  Widget _buildTextFieldWithTopLabel({
    required String label,
    required TextEditingController controller,
    required IconData icon,
    required bool isDark,
    bool enabled = true,
  }) {
    return Stack(
      clipBehavior: Clip.none,
      children: [
        Container(
          padding: const EdgeInsets.symmetric(horizontal: 12.0, vertical: 4.0),
          decoration: BoxDecoration(
            color: isDark ? AppColors.navyMedium : Colors.white,
            borderRadius: BorderRadius.circular(12.0),
            border: Border.all(
              color: isDark
                  ? Colors.white.withValues(alpha: 0.15)
                  : AppColors.borderLightInput,
            ),
          ),
          child: Row(
            children: [
              Expanded(
                child: TextFormField(
                  controller: controller,
                  enabled: enabled,
                  style: AppTypography.cairo(
                    fontSize: 14.0,
                    fontWeight: FontWeight.w700,
                    color: isDark ? AppColors.textWhite : AppColors.navyDark,
                  ),
                  decoration: const InputDecoration(
                    border: InputBorder.none,
                    isDense: true,
                    contentPadding: EdgeInsets.symmetric(vertical: 10.0),
                  ),
                ),
              ),
              Icon(icon, color: null, size: 18.0),
            ],
          ),
        ),
        Positioned(
          top: -10.0,
          right: 14.0,
          child: Container(
            padding: const EdgeInsets.symmetric(horizontal: 6.0),
            color: isDark ? AppColors.navyDark : Colors.white,
            child: Text(
              label,
              style: AppTypography.cairo(
                fontSize: 11.0,
                fontWeight: FontWeight.w700,
                color: isDark
                    ? Theme.of(context).colorScheme.onSurfaceVariant
                    : AppColors.navyDark,
              ),
            ),
          ),
        ),
      ],
    );
  }

  Widget _buildDateFieldWithTopLabel({
    Key? fieldKey,
    required String label,
    required TextEditingController controller,
    required bool isDark,
  }) {
    return Stack(
      clipBehavior: Clip.none,
      children: [
        InkWell(
          key: fieldKey,
          onTap: _isReadOnly ? null : () => _selectDate(controller),
          borderRadius: BorderRadius.circular(12.0),
          child: Container(
            padding: const EdgeInsets.symmetric(
              horizontal: 12.0,
              vertical: 10.0,
            ),
            decoration: BoxDecoration(
              color: isDark ? AppColors.navyMedium : Colors.white,
              borderRadius: BorderRadius.circular(12.0),
              border: Border.all(
                color: isDark
                    ? Colors.white.withValues(alpha: 0.15)
                    : AppColors.borderLightInput,
              ),
            ),
            child: Row(
              children: [
                Expanded(
                  child: Text(
                    controller.text.isEmpty ? 'YYYY-MM-DD' : controller.text,
                    style: AppTypography.cairo(
                      fontSize: 14.0,
                      fontWeight: FontWeight.w700,
                      color: controller.text.isEmpty
                          ? AppColors.textSubtle
                          : (isDark ? AppColors.textWhite : AppColors.navyDark),
                    ),
                  ),
                ),
                const Icon(
                  Icons.calendar_month_outlined,
                  color: AppColors.error,
                  size: 18.0,
                ),
              ],
            ),
          ),
        ),
        Positioned(
          top: -10.0,
          right: 14.0,
          child: Container(
            padding: const EdgeInsets.symmetric(horizontal: 6.0),
            color: isDark ? AppColors.navyDark : Colors.white,
            child: Text(
              label,
              style: AppTypography.cairo(
                fontSize: 11.0,
                fontWeight: FontWeight.w700,
                color: isDark
                    ? Theme.of(context).colorScheme.onSurfaceVariant
                    : AppColors.navyDark,
              ),
            ),
          ),
        ),
      ],
    );
  }

  Widget _buildDocumentPhotosSection(bool isDark) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          'رفع صور وثيقة الهوية',
          style: AppTypography.cairo(
            fontSize: 14.0,
            fontWeight: FontWeight.w800,
            color: isDark ? AppColors.textWhite : AppColors.navyDark,
          ),
        ),
        const SizedBox(height: 4.0),
        Text(
          'الصيغ المسموحة: JPG أو PNG بحد أقصى 15 ميجابايت لكل صورة.',
          style: AppTypography.cairo(
            fontSize: 11.0,
            color: Theme.of(context).colorScheme.onSurfaceVariant,
          ),
        ),
        const SizedBox(height: 12.0),
        Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Expanded(
              child: _buildPhotoUploadCard(
                target: 'front',
                title: 'صورة الهوية من الأمام',
                isDark: isDark,
              ),
            ),
            const SizedBox(width: 8.0),
            Expanded(
              child: _buildPhotoUploadCard(
                target: 'back',
                title: 'صورة الهوية من الخلف',
                isDark: isDark,
              ),
            ),
            const SizedBox(width: 8.0),
            Expanded(
              child: _buildPhotoUploadCard(
                target: 'selfie',
                title: 'صورة سيلفي مع الهوية',
                isDark: isDark,
              ),
            ),
          ],
        ),
      ],
    );
  }

  Widget _buildPhotoUploadCard({
    required String target,
    required String title,
    required bool isDark,
  }) {
    final slot = _slots[target]!;
    return Container(
      padding: const EdgeInsets.all(8.0),
      decoration: BoxDecoration(
        color: isDark ? AppColors.navyMedium : Colors.white,
        borderRadius: BorderRadius.circular(14.0),
        border: Border.all(
          color: slot.isRejected || slot.errorMessage != null
              ? AppColors.errorDark
              : (isDark
                    ? Colors.white.withValues(alpha: 0.12)
                    : AppColors.borderLight),
        ),
      ),
      child: Column(
        children: [
          Text(
            title,
            style: AppTypography.cairo(
              fontSize: 10.5,
              fontWeight: FontWeight.w700,
              color: isDark ? AppColors.textWhite : AppColors.navyDark,
            ),
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
          ),
          const SizedBox(height: 6.0),

          Stack(
            children: [
              InkWell(
                onTap: () {
                  if (slot.bytes != null) {
                    _openPhotoPreview(title, slot.bytes!);
                  } else if (!_isReadOnly) {
                    _handlePhotoUploadOrChange(target);
                  }
                },
                child: Container(
                  height: 70.0,
                  width: double.infinity,
                  decoration: BoxDecoration(
                    color: (_highlightMissing &&
                            slot.bytes == null &&
                            (slot.documentId == null ||
                                slot.documentId!.isEmpty))
                        ? const Color(0xFFFFF5F5)
                        : (isDark
                              ? AppColors.navyDark
                              : AppColors.statusNeutralBg),
                    borderRadius: BorderRadius.circular(8.0),
                    border: Border.all(
                      color: (_highlightMissing &&
                              slot.bytes == null &&
                              (slot.documentId == null ||
                                  slot.documentId!.isEmpty))
                          ? AppColors.error
                          : AppColors.borderLight,
                      width: (_highlightMissing &&
                              slot.bytes == null &&
                              (slot.documentId == null ||
                                  slot.documentId!.isEmpty))
                          ? 1.5
                          : 1.0,
                    ),
                  ),
                  child: ClipRRect(
                    borderRadius: BorderRadius.circular(8.0),
                    child: slot.isUploading || slot.isDeleting
                        ? const Center(
                            child: CircularProgressIndicator(strokeWidth: 2.0),
                          )
                        : (slot.bytes != null
                              ? Image.memory(
                                  slot.bytes!,
                                  fit: BoxFit.cover,
                                  cacheWidth: 400,
                                  errorBuilder: (_, _, _) => const Center(
                                    child: Icon(
                                      Icons.image_not_supported_outlined,
                                      color: AppColors.textSubtle,
                                    ),
                                  ),
                                )
                              : Center(
                                  child: Icon(
                                    slot.hasUploadedDocument
                                        ? Icons.description_outlined
                                        : Icons.camera_alt_outlined,
                                    size: 24.0,
                                  ),
                                )),
                  ),
                ),
              ),
              if (!_isReadOnly &&
                  slot.hasImage &&
                  !slot.isUploading &&
                  !slot.isDeleting)
                Positioned(
                  top: 4.0,
                  right: 4.0,
                  child: InkWell(
                    key: Key('delete_photo_$target'),
                    onTap: () => _removePhoto(target),
                    child: Container(
                      padding: const EdgeInsets.all(2.0),
                      decoration: const BoxDecoration(
                        color: Color(0xCC0F172A),
                        shape: BoxShape.circle,
                      ),
                      child: const Icon(
                        Icons.close_rounded,
                        color: Colors.white,
                        size: 12.0,
                      ),
                    ),
                  ),
                ),
            ],
          ),
          const SizedBox(height: 6.0),

          if (!_isReadOnly)
            InkWell(
              key: Key('upload_photo_$target'),
              onTap: slot.isUploading || slot.isDeleting
                  ? null
                  : () => _handlePhotoUploadOrChange(target),
              borderRadius: BorderRadius.circular(6.0),
              child: Container(
                padding: const EdgeInsets.symmetric(
                  vertical: 4.0,
                  horizontal: 4.0,
                ),
                decoration: BoxDecoration(
                  borderRadius: BorderRadius.circular(6.0),
                  border: Border.all(color: AppColors.borderLight),
                ),
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    const Icon(Icons.camera_alt_outlined, size: 12.0),
                    const SizedBox(width: 3.0),
                    Flexible(
                      child: Text(
                        slot.hasImage ? 'تغيير الصورة' : 'رفع الصورة',
                        style: AppTypography.cairo(
                          fontSize: 9.5,
                          fontWeight: FontWeight.w700,
                          color: Theme.of(context).colorScheme.onSurfaceVariant,
                        ),
                        overflow: TextOverflow.ellipsis,
                      ),
                    ),
                  ],
                ),
              ),
            ),

          if (slot.isRejected && slot.rejectionReason != null)
            Padding(
              padding: const EdgeInsets.only(top: 4.0),
              child: Text(
                slot.rejectionReason!,
                style: AppTypography.cairo(
                  fontSize: 9.5,
                  color: AppColors.errorDark,
                ),
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
              ),
            ),

          if (slot.errorMessage != null) ...[
            const SizedBox(height: 4.0),
            Text(
              slot.errorMessage!,
              style: AppTypography.cairo(
                fontSize: 9.5,
                color: AppColors.errorDark,
              ),
              textAlign: TextAlign.center,
            ),
            if (slot.pendingRetryBytes != null)
              TextButton(
                key: Key('retry_photo_$target'),
                onPressed: () => _retryPhotoUpload(target),
                style: TextButton.styleFrom(
                  padding: EdgeInsets.zero,
                  minimumSize: const Size(0, 24),
                ),
                child: Text(
                  'إعادة المحاولة',
                  style: AppTypography.cairo(
                    fontSize: 10.0,
                    fontWeight: FontWeight.w800,
                    color: AppColors.primaryGold,
                  ),
                ),
              ),
          ],
        ],
      ),
    );
  }

  Widget _buildStickyBottomActions(bool isDark) {
    return Container(
      padding: const EdgeInsets.fromLTRB(16.0, 10.0, 16.0, 14.0),
      decoration: BoxDecoration(
        color: isDark ? AppColors.navyDark : Colors.white,
        border: Border(
          top: BorderSide(
            color: isDark
                ? Colors.white.withValues(alpha: 0.08)
                : AppColors.statusNeutralBg,
          ),
        ),
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          if (_infoMessage != null) ...[
            Container(
              margin: const EdgeInsets.only(bottom: 8.0),
              padding: const EdgeInsets.symmetric(
                horizontal: 14.0,
                vertical: 8.0,
              ),
              decoration: BoxDecoration(
                color: AppColors.successBg,
                borderRadius: BorderRadius.circular(10.0),
                border: Border.all(color: AppColors.success),
              ),
              child: Row(
                children: [
                  const Icon(
                    Icons.check_circle_outline,
                    color: AppColors.success,
                    size: 18.0,
                  ),
                  const SizedBox(width: 8.0),
                  Expanded(
                    child: Text(
                      _infoMessage!,
                      style: AppTypography.cairo(
                        fontSize: 12.0,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ],

          if (_validationError != null) ...[
            Container(
              margin: const EdgeInsets.only(bottom: 10.0),
              padding: const EdgeInsets.symmetric(
                horizontal: 14.0,
                vertical: 8.0,
              ),
              decoration: BoxDecoration(
                color: AppColors.errorBg,
                borderRadius: BorderRadius.circular(10.0),
                border: Border.all(color: AppColors.errorDarkText),
              ),
              child: Row(
                children: [
                  const Icon(
                    Icons.error_outline_rounded,
                    color: AppColors.errorDark,
                    size: 18.0,
                  ),
                  const SizedBox(width: 8.0),
                  Expanded(
                    child: Text(
                      _validationError!,
                      style: AppTypography.cairo(
                        fontSize: 12.0,
                        fontWeight: FontWeight.w700,
                        color: AppColors.errorText,
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ],

          if (_isSubmittedOrUnderReview || _isApproved) ...[
            if (!widget.isolated && widget.userRole == 'سائق' && widget.onNext != null) ...[
              SizedBox(
                width: double.infinity,
                height: 46.0,
                child: ElevatedButton(
                  onPressed: widget.onNext,
                  style: ElevatedButton.styleFrom(
                    backgroundColor: AppColors.primaryGold,
                    foregroundColor: AppColors.navyDark,
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(12.0),
                    ),
                  ),
                  child: Text(
                    'المتابعة إلى رخصة القيادة',
                    style: AppTypography.cairo(
                      fontSize: 15.0,
                      fontWeight: FontWeight.w800,
                      color: AppColors.navyDark,
                    ),
                  ),
                ),
              ),
              if (widget.onBack != null || widget.onSkip != null) ...[
                const SizedBox(height: 8.0),
                SizedBox(
                  width: double.infinity,
                  height: 42.0,
                  child: TextButton(
                    onPressed: widget.onBack ?? widget.onSkip,
                    child: Text(
                      'العودة',
                      style: AppTypography.cairo(
                        fontSize: 13.5,
                        fontWeight: FontWeight.w700,
                        color: AppColors.textMutedLight,
                      ),
                    ),
                  ),
                ),
              ],
            ] else
              SizedBox(
                width: double.infinity,
                height: 46.0,
                child: ElevatedButton(
                  onPressed: widget.onBack ?? widget.onSkip,
                  style: ElevatedButton.styleFrom(
                    backgroundColor: AppColors.primaryGold,
                    foregroundColor: AppColors.navyDark,
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(12.0),
                    ),
                  ),
                  child: Text(
                    'العودة',
                    style: AppTypography.cairo(
                      fontSize: 15.0,
                      fontWeight: FontWeight.w800,
                      color: AppColors.navyDark,
                    ),
                  ),
                ),
              ),
          ] else ...[
            SizedBox(
              width: double.infinity,
              height: 48.0,
              child: ElevatedButton(
                onPressed:
                    (_isSubmitting || _isFrozen) ? null : _submitVerification,
                style: ElevatedButton.styleFrom(
                  backgroundColor: AppColors.primaryGold,
                  foregroundColor: AppColors.navyDark,
                  elevation: 2.0,
                  shadowColor: const Color(0x55E67E22),
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(12.0),
                  ),
                ),
                child: _isSubmitting
                    ? const SizedBox(
                        width: 20.0,
                        height: 20.0,
                        child: CircularProgressIndicator(
                          strokeWidth: 2.0,
                          valueColor: AlwaysStoppedAnimation<Color>(
                            Colors.white,
                          ),
                        ),
                      )
                    : Text(
                        (!widget.isolated && widget.userRole == 'سائق')
                            ? 'متابعة إلى رخصة القيادة'
                            : ((!widget.isolated &&
                                      (widget.userRole == 'تاجر' ||
                                          widget.onNext != null))
                                  ? 'متابعة إلى بيانات السجل التجاري'
                                  : 'توثيق الحساب'),
                        style: AppTypography.cairo(
                          fontSize: 15.5,
                          fontWeight: FontWeight.w800,
                          color: AppColors.navyDark,
                        ),
                      ),
              ),
            ),
            const SizedBox(height: 8.0),
            SizedBox(
              width: double.infinity,
              height: 42.0,
              child: OutlinedButton(
                onPressed: _handleSkip,
                style: OutlinedButton.styleFrom(
                  foregroundColor: Theme.of(
                    context,
                  ).colorScheme.onSurfaceVariant,
                  side: const BorderSide(color: AppColors.borderLight),
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(12.0),
                  ),
                ),
                child: Text(
                  'تخطي الآن',
                  style: AppTypography.cairo(
                    fontSize: 13.5,
                    fontWeight: FontWeight.w700,
                    color: Theme.of(context).colorScheme.onSurfaceVariant,
                  ),
                ),
              ),
            ),
          ],
        ],
      ),
    );
  }
}
