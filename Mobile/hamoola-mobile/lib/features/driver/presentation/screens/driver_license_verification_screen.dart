import 'package:flutter/services.dart';
import 'package:flutter_application/core/network/api_exceptions.dart';
import 'package:flutter_application/core/theme/app_colors.dart';
import 'package:flutter_application/core/theme/app_typography.dart';
import 'package:flutter_application/core/utils/error_localizer.dart';
import 'package:flutter_application/core/utils/form_validation_controller.dart';
import 'package:flutter_application/core/utils/safe_media_picker.dart';
import 'package:flutter_application/core/widgets/centered_error_overlay.dart';
import 'package:flutter_application/features/auth/data/models/profile_dtos.dart';
import 'package:flutter_application/features/driver/data/models/driver_license_draft_dtos.dart';
import 'package:flutter_application/features/driver/data/models/driver_verification_enums.dart';
import 'package:flutter_application/features/driver/data/repositories/driver_license_repository.dart';
import 'package:flutter_application/features/driver/presentation/widgets/document_upload_card.dart';
import 'package:flutter_application/features/driver/presentation/widgets/draft_status_banner.dart';
import 'package:flutter_application/features/driver/presentation/widgets/protected_document_preview_sheet.dart';
import 'package:image_picker/image_picker.dart';
import 'package:material_ui/material_ui.dart';

class PickedLicenseImage {
  final String fileName;
  final Uint8List bytes;
  final String contentType;

  const PickedLicenseImage({
    required this.fileName,
    required this.bytes,
    required this.contentType,
  });
}

typedef DriverLicenseImagePicker = Future<PickedLicenseImage?> Function(
  ImageSource source,
);

/// Driver License Verification Screen backed strictly by [DriverLicenseRepository].
/// - 5 structured fields: licenseNumber, licenseType, issueDate, expiryDate (+5y), issuingAuthority
/// - 2 image-only documents: LicenseFrontImage, LicenseBackImage (JPG/JPEG/PNG up to 15 MiB)
/// - Full PendingUploadOperations, ActionRequired (RejectionReasonSummary + doc RejectionReason),
///   Frozen (preview-only, NO resume button), and Approved (read-only OfficialLicense).
class DriverLicenseVerificationScreen extends StatefulWidget {
  final VoidCallback? onBack;
  final VoidCallback? onNext;
  final VoidCallback? onSkip;
  final bool isolated;
  final DriverLicenseRepository? repository;
  final DriverLicenseImagePicker? imagePicker;

  const DriverLicenseVerificationScreen({
    super.key,
    this.onBack,
    this.onNext,
    this.onSkip,
    this.isolated = false,
    this.repository,
    this.imagePicker,
  });

  @override
  State<DriverLicenseVerificationScreen> createState() =>
      _DriverLicenseVerificationScreenState();
}

class _DriverLicenseVerificationScreenState
    extends State<DriverLicenseVerificationScreen> {
  static const int _maxFileSizeBytes = 15 * 1024 * 1024;
  static const List<String> _allowedExtensions = ['jpg', 'jpeg', 'png'];

  final _validation = FormValidationController();
  GlobalKey<FormState> get _formKey => _validation.formKey;
  final _licenseNumberController = TextEditingController();
  final _issuingAuthorityController = TextEditingController();
  final _issueDateController = TextEditingController();
  final _expiryDateController = TextEditingController();

  DriverLicenseType? _licenseType;
  DriverLicenseDraftViewDto? _draft;
  bool _isLoading = true;
  bool _isSaving = false;
  bool _isSubmitting = false;
  final Set<String> _busyDocTypes = <String>{};
  final Map<String, String?> _docErrors = <String, String?>{};
  String? _loadError;
  String? _validationError;
  String? _infoMessage;

  DriverLicenseRepository get _repo =>
      widget.repository ?? DriverLicenseRepository.instance;

  bool get _isFrozen => _draft?.isFrozen == true;
  bool get _isSubmittedOrUnderReview => _draft?.isSubmitted == true;
  bool get _isApproved =>
      _draft?.isApproved == true ||
      _draft?.officialLicense?.isDriverLicenseApproved == true;
  bool get _isReadOnly =>
      _isFrozen || _isSubmittedOrUnderReview || _isApproved;

  @override
  void initState() {
    super.initState();
    _loadDraft();
  }

  @override
  void dispose() {
    _licenseNumberController.dispose();
    _issuingAuthorityController.dispose();
    _issueDateController.dispose();
    _expiryDateController.dispose();
    super.dispose();
  }

  Future<void> _loadDraft() async {
    setState(() {
      _isLoading = true;
      _loadError = null;
    });
    try {
      final draft = await _repo.getDraft(forceRefresh: true);
      if (!mounted) return;
      _applyDraft(draft);
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _isLoading = false;
        _loadError = e is ApiException
            ? e.message
            : 'تعذر تحميل بيانات رخصة القيادة. تحقق من الاتصال وأعد المحاولة.';
      });
    }
  }

  void _applyDraft(DriverLicenseDraftViewDto draft) {
    final official = draft.officialLicense;
    final useOfficial =
        draft.isApproved && official != null && official.isDriverLicenseApproved;

    _licenseNumberController.text =
        (useOfficial ? official.driverLicenseNumber : draft.licenseNumber) ??
            draft.licenseNumber ??
            '';
    _issuingAuthorityController.text =
        (useOfficial ? official.issuingAuthority : draft.issuingAuthority) ??
            draft.issuingAuthority ??
            '';
    _issueDateController.text =
        (useOfficial ? official.issueDate : draft.issueDate) ??
            draft.issueDate ??
            '';
    _expiryDateController.text =
        (useOfficial ? official.expiryDate : draft.expiryDate) ??
            draft.expiryDate ??
            '';
    _licenseType = useOfficial
        ? (DriverLicenseType.tryParse(official.licenseType) ??
            draft.licenseType)
        : draft.licenseType;

    setState(() {
      _draft = draft;
      _isLoading = false;
      _loadError = null;
    });
  }

  ProfileDocumentDto? _findDoc(String docType) {
    final docs = _draft?.documents ?? const [];
    for (final d in docs) {
      if (d.documentType.toLowerCase() == docType.toLowerCase()) {
        return d;
      }
    }
    return null;
  }

  PendingDocumentUploadOperationDto? _findPendingOp(String docType) {
    final ops = _draft?.pendingUploadOperations ?? const [];
    for (final op in ops) {
      if (op.documentType.toLowerCase() == docType.toLowerCase()) {
        return op;
      }
    }
    return null;
  }

  Future<void> _pickIssueDate() async {
    if (_isReadOnly) return;
    final parsed = DateTime.tryParse(_issueDateController.text.trim());
    final initial = parsed ?? DateTime.now();
    final picked = await showDatePicker(
      context: context,
      initialDate: initial,
      firstDate: DateTime(1980),
      lastDate: DateTime.now().add(const Duration(days: 365)),
    );
    if (picked == null || !mounted) return;
    final expiry = DateTime(picked.year + 5, picked.month, picked.day);
    setState(() {
      _issueDateController.text = _formatDate(picked);
      _expiryDateController.text = _formatDate(expiry);
      _validationError = null;
    });
  }

  Future<void> _pickExpiryDate() async {
    if (_isReadOnly) return;
    final parsed = DateTime.tryParse(_expiryDateController.text.trim());
    final initial = parsed ?? DateTime.now().add(const Duration(days: 365 * 5));
    final picked = await showDatePicker(
      context: context,
      initialDate: initial,
      firstDate: DateTime(1985),
      lastDate: DateTime(2060),
    );
    if (picked == null || !mounted) return;
    setState(() {
      _expiryDateController.text = _formatDate(picked);
      _validationError = null;
    });
  }

  String _formatDate(DateTime dt) =>
      '${dt.year.toString().padLeft(4, '0')}-'
      '${dt.month.toString().padLeft(2, '0')}-'
      '${dt.day.toString().padLeft(2, '0')}';

  String? _validateFiveYearRule() {
    final issueStr = _issueDateController.text.trim();
    final expiryStr = _expiryDateController.text.trim();
    if (issueStr.isEmpty || expiryStr.isEmpty) {
      return 'يرجى تحديد تاريخ الإصدار وتاريخ الانتهاء.';
    }
    final issue = DateTime.tryParse(issueStr);
    final expiry = DateTime.tryParse(expiryStr);
    if (issue == null || expiry == null) {
      return 'صيغة التاريخ غير صحيحة (yyyy-MM-dd).';
    }
    final expectedExpiry = DateTime(issue.year + 5, issue.month, issue.day);
    if (expiry.year != expectedExpiry.year ||
        expiry.month != expectedExpiry.month ||
        expiry.day != expectedExpiry.day) {
      return 'يجب أن يكون تاريخ الانتهاء بعد تاريخ الإصدار بـ 5 سنوات بالضبط (${_formatDate(expectedExpiry)}).';
    }
    return null;
  }

  Future<bool> _saveDraft({bool showMessage = false}) async {
    final draft = _draft;
    if (draft == null || _isReadOnly) return false;
    setState(() {
      _isSaving = true;
      _validationError = null;
      _infoMessage = null;
    });
    try {
      final updated = await _repo.saveDraft(
        UpdateDriverLicenseDraftRequestDto(
          expectedEditVersion: draft.editVersion,
          licenseNumber: _nullIfEmpty(_licenseNumberController.text),
          licenseType: _licenseType,
          issueDate: _nullIfEmpty(_issueDateController.text),
          expiryDate: _nullIfEmpty(_expiryDateController.text),
          issuingAuthority: _nullIfEmpty(_issuingAuthorityController.text),
        ),
      );
      if (!mounted) return false;
      _applyDraft(updated);
      if (showMessage) {
        setState(() {
          _isSaving = false;
          _infoMessage = 'تم حفظ بيانات رخصة القيادة بنجاح.';
        });
      } else {
        setState(() => _isSaving = false);
      }
      return true;
    } on ApiException catch (e) {
      if (!mounted) return false;
      _handleDraftApiError(e);
      setState(() => _isSaving = false);
      return false;
    } catch (_) {
      if (!mounted) return false;
      setState(() {
        _isSaving = false;
        _validationError = 'تعذر حفظ بيانات الرخصة. تحقق من الاتصال وأعد المحاولة.';
      });
      return false;
    }
  }

  Future<void> _uploadOrReplaceDocument(String docType) async {
    final draft = _draft;
    if (draft == null || _isReadOnly) return;

    final picked = await _pickImage();
    if (picked == null || !mounted) return;

    final validationMsg = _validateImageFile(picked.fileName, picked.bytes);
    if (validationMsg != null) {
      setState(() => _docErrors[docType] = validationMsg);
      return;
    }

    setState(() {
      _busyDocTypes.add(docType);
      _docErrors[docType] = null;
      _validationError = null;
    });

    try {
      final existing = _findDoc(docType);
      final result = await _repo.uploadOrReplaceDocument(
        documentType: docType,
        fileBytes: picked.bytes,
        fileName: picked.fileName,
        contentType: picked.contentType,
        expectedEditVersion: draft.editVersion,
        existingDocumentId: existing?.id,
      );
      if (!mounted) return;
      _applyDraft(result.latestDraft);
      setState(() {
        _busyDocTypes.remove(docType);
      });
    } on ApiException catch (e) {
      if (!mounted) return;
      _handleDraftApiError(e);
      // Even on 500 STORAGE_PROMOTION_FAILED, refresh draft to see PendingUploadOperations
      try {
        final refreshed = await _repo.getDraft(forceRefresh: true);
        if (mounted) _applyDraft(refreshed);
      } catch (_) {}
      if (!mounted) return;
      setState(() {
        _busyDocTypes.remove(docType);
        _docErrors[docType] = e.message;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _busyDocTypes.remove(docType);
        _docErrors[docType] = 'تعذر رفع الوثيقة. يرجى التحقق من الاتصال والمحاولة.';
      });
    }
  }

  Future<void> _deleteDocument(String docType, ProfileDocumentDto doc) async {
    final draft = _draft;
    if (draft == null || _isReadOnly) return;

    setState(() {
      _busyDocTypes.add(docType);
      _docErrors[docType] = null;
    });
    try {
      final refreshed = await _repo.deleteDocument(
        documentId: doc.id,
        expectedEditVersion: draft.editVersion,
      );
      if (!mounted) return;
      _applyDraft(refreshed);
      setState(() => _busyDocTypes.remove(docType));
    } on ApiException catch (e) {
      if (!mounted) return;
      _handleDraftApiError(e);
      setState(() {
        _busyDocTypes.remove(docType);
        _docErrors[docType] = e.message;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _busyDocTypes.remove(docType);
        _docErrors[docType] = 'تعذر حذف الوثيقة.';
      });
    }
  }

  Future<void> _previewDocument(String title, ProfileDocumentDto doc) async {
    await ProtectedDocumentPreviewSheet.show(
      context,
      title: title,
      fileName: doc.fileName,
      mimeType: doc.mimeType,
      fetchBytes: () async {
        final response = await _repo.streamDocument(doc.id);
        if (response.statusCode < 200 || response.statusCode >= 300) {
          throw ApiException(
            statusCode: response.statusCode,
            code: 'DOCUMENT_STREAM_ERROR',
            message: 'تعذر جلب الوثيقة (${response.statusCode})',
          );
        }
        return response.bodyBytes;
      },
    );
  }

  Future<PickedLicenseImage?> _pickImage() async {
    if (widget.imagePicker != null) {
      return widget.imagePicker!(ImageSource.gallery);
    }

    final source = await showModalBottomSheet<ImageSource>(
      context: context,
      builder: (ctx) => Directionality(
        textDirection: TextDirection.rtl,
        child: SafeArea(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              ListTile(
                leading: const Icon(Icons.photo_library_outlined),
                title: const Text('اختيار من المعرض'),
                onTap: () => Navigator.of(ctx).pop(ImageSource.gallery),
              ),
              ListTile(
                leading: const Icon(Icons.camera_alt_outlined),
                title: const Text('التقاط بالكاميرا'),
                onTap: () => Navigator.of(ctx).pop(ImageSource.camera),
              ),
            ],
          ),
        ),
      ),
    );
    if (source == null) return null;

    try {
      final picked = await SafeMediaPicker.pickImage(source);
      if (picked == null) return null;
      return PickedLicenseImage(
        fileName: picked.fileName,
        bytes: picked.bytes,
        contentType: picked.contentType,
      );
    } on SafeMediaPickException catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(e.message)),
        );
      }
      return null;
    } catch (_) {
      return null;
    }
  }

  String? _validateImageFile(String fileName, Uint8List bytes) {
    final ext = fileName.contains('.') ? fileName.split('.').last.toLowerCase() : '';
    if (!_allowedExtensions.contains(ext)) {
      return 'يُسمح بصور JPG أو JPEG أو PNG فقط لصور رخصة القيادة.';
    }
    if (bytes.isEmpty) {
      return 'الملف المختار فارغ.';
    }
    if (bytes.lengthInBytes > _maxFileSizeBytes) {
      return 'حجم الصورة يتجاوز الحد المسموح (15 ميجابايت).';
    }
    return null;
  }

  bool _highlightMissing = false;

  Future<void> _submitLicense() async {
    if (_isReadOnly) return;
    final formValid = _validation.validateOnSubmit();
    final fiveYearError = _validateFiveYearRule();
    if (!formValid || _licenseType == null) {
      setState(() => _highlightMissing = true);
      CenteredErrorOverlay.showMissingFields(context);
      return;
    }
    if (fiveYearError != null) {
      setState(() => _highlightMissing = true);
      CenteredErrorOverlay.show(context, fiveYearError);
      return;
    }

    final saved = await _saveDraft();
    if (!saved || !mounted) return;

    setState(() {
      _isSubmitting = true;
      _validationError = null;
    });

    try {
      final readiness = await _repo.getReadiness();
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
      final confirmed = await _showConfirmSubmitDialog();
      if (confirmed != true || !mounted) return;

      setState(() => _isSubmitting = true);
      final latestEditVersion = _draft?.editVersion ?? 1;
      await _repo.submitDraft(expectedEditVersion: latestEditVersion);
      if (!mounted) return;

      if (!widget.isolated && widget.onNext != null) {
        setState(() => _isSubmitting = false);
        widget.onNext!.call();
        return;
      }
      if (widget.isolated) {
        setState(() => _isSubmitting = false);
        if (widget.onBack != null) {
          widget.onBack!.call();
        } else {
          Navigator.of(context).maybePop();
        }
        return;
      }

      await _loadDraft();
      if (!mounted) return;
      setState(() {
        _isSubmitting = false;
        _infoMessage = 'تم إرسال رخصة القيادة للمراجعة الإدارية بنجاح.';
      });
    } on ApiException catch (e) {
      if (!mounted) return;
      _handleDraftApiError(e);
      setState(() => _isSubmitting = false);
      CenteredErrorOverlay.show(context, e.message, code: e.code);
    } catch (_) {
      if (!mounted) return;
      setState(() => _isSubmitting = false);
      CenteredErrorOverlay.show(context, 'تعذر إرسال رخصة القيادة. أعد المحاولة.');
    }
  }

  Future<bool?> _showConfirmSubmitDialog() {
    return showDialog<bool>(
      context: context,
      builder: (ctx) => Directionality(
        textDirection: TextDirection.rtl,
        child: AlertDialog(
          title: Text(
            'تأكيد إرسال رخصة القيادة',
            style: AppTypography.cairo(
              fontSize: 16,
              fontWeight: FontWeight.w800,
              color: AppColors.navyDark,
            ),
          ),
          content: Text(
            'سيتم إرسال بيانات رخصة القيادة وصورتي الرخصة للمراجعة الإدارية، ولن تتمكن من تعديلها أثناء المراجعة.',
            style: AppTypography.cairo(fontSize: 13.5),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.of(ctx).pop(false),
              child: const Text('مراجعة'),
            ),
            ElevatedButton(
              onPressed: () => Navigator.of(ctx).pop(true),
              style: ElevatedButton.styleFrom(
                backgroundColor: AppColors.primaryGold,
                foregroundColor: AppColors.navyDark,
              ),
              child: const Text('تأكيد وإرسال'),
            ),
          ],
        ),
      ),
    );
  }

  String _formatReadinessErrors(DriverLicenseReadinessDto readiness) {
    if (readiness.rejectedDocumentsToReplace.isNotEmpty) {
      final labels = readiness.rejectedDocumentsToReplace
          .map(ErrorLocalizer.labelFor)
          .join('، ');
      return 'يجب استبدال الوثائق المرفوضة أولاً: $labels';
    }
    if (readiness.missingFields.isNotEmpty ||
        readiness.missingDocuments.isNotEmpty) {
      return ErrorLocalizer.missingRequiredFieldsMessage;
    }
    return 'بيانات الرخصة غير جاهزة للإرسال بعد.';
  }

  void _handleDraftApiError(ApiException e) {
    if (e.code == 'DRAFT_APPROVED') {
      _draft = _draft?.copyWith(draftStatus: 'Approved');
    } else if (e.code == 'DRAFT_FROZEN') {
      _draft = _draft?.copyWith(draftStatus: 'Frozen');
    } else if (e.code == 'ALREADY_SUBMITTED' ||
        e.code == 'ACTIVE_REQUEST_EXISTS' ||
        e.code == 'DRAFT_LOCKED') {
      _draft = _draft?.copyWith(draftStatus: 'Submitted');
    }
    _validationError = e.message;
  }

  String? _nullIfEmpty(String value) {
    final t = value.trim();
    return t.isEmpty ? null : t;
  }

  @override
  Widget build(BuildContext context) {
    return Directionality(
      textDirection: TextDirection.rtl,
      child: Scaffold(
        backgroundColor: AppColors.backgroundLight,
        appBar: AppBar(
          backgroundColor: Colors.white,
          elevation: 0,
          leading: IconButton(
            icon: const Icon(Icons.arrow_back_ios_new_rounded,
                color: AppColors.navyDark),
            onPressed: () {
              if (widget.onBack != null) {
                widget.onBack!();
              } else {
                Navigator.of(context).maybePop();
              }
            },
          ),
          title: Text(
            'توثيق رخصة القيادة',
            style: AppTypography.cairo(
              fontSize: 17,
              fontWeight: FontWeight.w800,
              color: AppColors.navyDark,
            ),
          ),
          actions: [
            if (!_isLoading)
              IconButton(
                tooltip: 'تحديث',
                onPressed: _loadDraft,
                icon: const Icon(Icons.refresh_rounded, color: AppColors.navyDark),
              ),
          ],
        ),
        body: _buildBody(),
      ),
    );
  }

  Widget _buildBody() {
    if (_isLoading) {
      return const Center(child: CircularProgressIndicator());
    }
    if (_loadError != null && _draft == null) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(Icons.cloud_off_rounded, size: 48, color: AppColors.error),
              const SizedBox(height: 12),
              Text(
                _loadError!,
                textAlign: TextAlign.center,
                style: AppTypography.cairo(fontSize: 14),
              ),
              const SizedBox(height: 16),
              ElevatedButton.icon(
                onPressed: _loadDraft,
                icon: const Icon(Icons.refresh_rounded),
                label: const Text('إعادة المحاولة'),
              ),
            ],
          ),
        ),
      );
    }

    final draft = _draft!;
    final frontDoc = _findDoc(DriverLicenseDocumentTypes.licenseFrontImage);
    final backDoc = _findDoc(DriverLicenseDocumentTypes.licenseBackImage);
    final frontPending =
        _findPendingOp(DriverLicenseDocumentTypes.licenseFrontImage);
    final backPending =
        _findPendingOp(DriverLicenseDocumentTypes.licenseBackImage);

    return Form(
      key: _formKey,
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          DraftStatusBanner(
            draftStatus: draft.draftStatus,
            rejectionReasonSummary: draft.rejectionReasonSummary,
            supportsResume: false,
          ),
          if (draft.draftStatus != 'Draft') const SizedBox(height: 12),
          if (_validationError != null) ...[
            Container(
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: const Color(0xFFFEF2F2),
                borderRadius: BorderRadius.circular(12),
                border: Border.all(color: const Color(0xFFFCA5A5)),
              ),
              child: Text(
                _validationError!,
                style: AppTypography.cairo(
                  fontSize: 12.5,
                  fontWeight: FontWeight.w700,
                  color: AppColors.error,
                ),
              ),
            ),
            const SizedBox(height: 12),
          ],
          if (_infoMessage != null) ...[
            Container(
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: const Color(0xFFECFDF5),
                borderRadius: BorderRadius.circular(12),
                border: Border.all(color: const Color(0xFF6EE7B7)),
              ),
              child: Text(
                _infoMessage!,
                style: AppTypography.cairo(
                  fontSize: 12.5,
                  fontWeight: FontWeight.w700,
                  color: AppColors.success,
                ),
              ),
            ),
            const SizedBox(height: 12),
          ],
          _buildSectionCard(
            title: 'بيانات رخصة القيادة',
            children: [
              TextFormField(
                key: _validation.fieldKey<String>('licenseNumber'),
                controller: _licenseNumberController,
                enabled: !_isReadOnly,
                onTap: () => _validation.clearErrorOnTap('licenseNumber'),
                decoration: const InputDecoration(
                  labelText: 'رقم الرخصة *',
                  border: OutlineInputBorder(),
                ),
                validator: _validation.wrap<String>(
                  'licenseNumber',
                  (v) => (v == null || v.trim().isEmpty)
                      ? 'رقم الرخصة مطلوب'
                      : null,
                ),
              ),
              const SizedBox(height: 12),
              DropdownButtonFormField<DriverLicenseType>(
                key: _validation.fieldKey<DriverLicenseType>('licenseType'),
                initialValue: _licenseType,
                onTap: () => _validation.clearErrorOnTap('licenseType'),
                decoration: const InputDecoration(
                  labelText: 'نوع الرخصة *',
                  border: OutlineInputBorder(),
                ),
                items: DriverLicenseType.values
                    .map(
                      (t) => DropdownMenuItem<DriverLicenseType>(
                        value: t,
                        child: Text(t.arabicLabel),
                      ),
                    )
                    .toList(),
                onChanged: _isReadOnly
                    ? null
                    : (val) => setState(() => _licenseType = val),
                validator: _validation.wrap<DriverLicenseType>(
                  'licenseType',
                  (v) => v == null ? 'نوع الرخصة مطلوب' : null,
                ),
              ),
              const SizedBox(height: 12),
              Row(
                children: [
                  Expanded(
                    child: TextFormField(
                      key: _validation.fieldKey<String>('issueDate'),
                      controller: _issueDateController,
                      readOnly: true,
                      enabled: !_isReadOnly,
                      onTap: () {
                        _validation.clearErrorOnTap('issueDate');
                        _pickIssueDate();
                      },
                      decoration: const InputDecoration(
                        labelText: 'تاريخ الإصدار *',
                        hintText: 'yyyy-MM-dd',
                        suffixIcon: Icon(Icons.calendar_today_outlined, size: 18),
                        border: OutlineInputBorder(),
                      ),
                      validator: _validation.wrap<String>(
                        'issueDate',
                        (v) => (v == null || v.trim().isEmpty)
                            ? 'تاريخ الإصدار مطلوب'
                            : null,
                      ),
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: TextFormField(
                      key: _validation.fieldKey<String>('expiryDate'),
                      controller: _expiryDateController,
                      readOnly: true,
                      enabled: !_isReadOnly,
                      onTap: () {
                        _validation.clearErrorOnTap('expiryDate');
                        _pickExpiryDate();
                      },
                      decoration: const InputDecoration(
                        labelText: 'تاريخ الانتهاء (+5 سنوات) *',
                        hintText: 'yyyy-MM-dd',
                        suffixIcon: Icon(Icons.event_outlined, size: 18),
                        border: OutlineInputBorder(),
                      ),
                      validator: _validation.wrap<String>(
                        'expiryDate',
                        (v) => (v == null || v.trim().isEmpty)
                            ? 'تاريخ الانتهاء مطلوب'
                            : null,
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 12),
              TextFormField(
                key: _validation.fieldKey<String>('issuingAuthority'),
                controller: _issuingAuthorityController,
                enabled: !_isReadOnly,
                onTap: () => _validation.clearErrorOnTap('issuingAuthority'),
                decoration: const InputDecoration(
                  labelText: 'جهة الإصدار *',
                  border: OutlineInputBorder(),
                ),
                validator: _validation.wrap<String>(
                  'issuingAuthority',
                  (v) => (v == null || v.trim().isEmpty)
                      ? 'جهة الإصدار مطلوبة'
                      : null,
                ),
              ),
            ],
          ),
          const SizedBox(height: 14),
          Text(
            'صور رخصة القيادة',
            style: AppTypography.cairo(
              fontSize: 15,
              fontWeight: FontWeight.w800,
              color: AppColors.navyDark,
            ),
          ),
          const SizedBox(height: 8),
          DocumentUploadCard(
            title: 'صورة رخصة القيادة (الوجه الأمامي)',
            allowedFormatsHint: 'صور JPG أو JPEG أو PNG فقط (حتى 15 ميجابايت)',
            document: frontDoc,
            pendingOperation: frontPending,
            isReadOnly: _isReadOnly,
            hasError: _highlightMissing && frontDoc == null,
            isBusy: _busyDocTypes
                .contains(DriverLicenseDocumentTypes.licenseFrontImage),
            localError: _docErrors[DriverLicenseDocumentTypes.licenseFrontImage],
            onUploadOrReplace: () => _uploadOrReplaceDocument(
                DriverLicenseDocumentTypes.licenseFrontImage),
            onDelete: frontDoc == null
                ? null
                : () => _deleteDocument(
                      DriverLicenseDocumentTypes.licenseFrontImage,
                      frontDoc,
                    ),
            onPreview: frontDoc == null
                ? null
                : () => _previewDocument('الوجه الأمامي للرخصة', frontDoc),
            onRefreshStatus: _loadDraft,
          ),
          DocumentUploadCard(
            title: 'صورة رخصة القيادة (الوجه الخلفي)',
            allowedFormatsHint: 'صور JPG أو JPEG أو PNG فقط (حتى 15 ميجابايت)',
            document: backDoc,
            pendingOperation: backPending,
            isReadOnly: _isReadOnly,
            hasError: _highlightMissing && backDoc == null,
            isBusy: _busyDocTypes
                .contains(DriverLicenseDocumentTypes.licenseBackImage),
            localError: _docErrors[DriverLicenseDocumentTypes.licenseBackImage],
            onUploadOrReplace: () => _uploadOrReplaceDocument(
                DriverLicenseDocumentTypes.licenseBackImage),
            onDelete: backDoc == null
                ? null
                : () => _deleteDocument(
                      DriverLicenseDocumentTypes.licenseBackImage,
                      backDoc,
                    ),
            onPreview: backDoc == null
                ? null
                : () => _previewDocument('الوجه الخلفي للرخصة', backDoc),
            onRefreshStatus: _loadDraft,
          ),
          const SizedBox(height: 16),
          _buildBottomActions(),
          const SizedBox(height: 24),
        ],
      ),
    );
  }

  Widget _buildSectionCard({
    required String title,
    required List<Widget> children,
  }) {
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: AppColors.borderLight),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            title,
            style: AppTypography.cairo(
              fontSize: 14.5,
              fontWeight: FontWeight.w800,
              color: AppColors.navyDark,
            ),
          ),
          const SizedBox(height: 12),
          ...children,
        ],
      ),
    );
  }

  Widget _buildBottomActions() {
    if (_isSubmittedOrUnderReview || _isApproved) {
      if (!widget.isolated && widget.onNext != null) {
        return SizedBox(
          width: double.infinity,
          height: 48,
          child: ElevatedButton(
            onPressed: widget.onNext,
            style: ElevatedButton.styleFrom(
              backgroundColor: AppColors.primaryGold,
              foregroundColor: AppColors.navyDark,
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(12),
              ),
            ),
            child: Text(
              'المتابعة إلى مركز المركبات',
              style: AppTypography.cairo(
                fontSize: 15,
                fontWeight: FontWeight.w800,
                color: AppColors.navyDark,
              ),
            ),
          ),
        );
      }
      return SizedBox(
        width: double.infinity,
        height: 46,
        child: OutlinedButton(
          onPressed: widget.onBack ?? () => Navigator.of(context).maybePop(),
          child: const Text('العودة'),
        ),
      );
    }

    if (_isFrozen) {
      return SizedBox(
        width: double.infinity,
        height: 46,
        child: OutlinedButton(
          onPressed: widget.onBack ?? () => Navigator.of(context).maybePop(),
          child: const Text('العودة'),
        ),
      );
    }

    return Column(
      children: [
        SizedBox(
          width: double.infinity,
          height: 48,
          child: ElevatedButton(
            onPressed: (_isSubmitting || _isSaving) ? null : _submitLicense,
            style: ElevatedButton.styleFrom(
              backgroundColor: AppColors.primaryGold,
              foregroundColor: AppColors.navyDark,
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(12),
              ),
            ),
            child: _isSubmitting
                ? const SizedBox(
                    width: 20,
                    height: 20,
                    child: CircularProgressIndicator(strokeWidth: 2),
                  )
                : Text(
                    (!widget.isolated && widget.onNext != null)
                        ? 'إرسال الرخصة والمتابعة للمركبات'
                        : 'إرسال رخصة القيادة للمراجعة',
                    style: AppTypography.cairo(
                      fontSize: 15,
                      fontWeight: FontWeight.w800,
                      color: AppColors.navyDark,
                    ),
                  ),
          ),
        ),
        if (widget.onSkip != null || widget.onBack != null) ...[
          const SizedBox(height: 10),
          SizedBox(
            width: double.infinity,
            height: 44,
            child: TextButton(
              onPressed: (_isSaving || _isSubmitting)
                  ? null
                  : () async {
                      await _saveDraft();
                      if (!mounted) return;
                      (widget.onSkip ?? widget.onBack)?.call();
                    },
              child: Text(
                'إكمال لاحقاً',
                style: AppTypography.cairo(
                  fontSize: 13.5,
                  fontWeight: FontWeight.w700,
                  color: AppColors.textMutedLight,
                ),
              ),
            ),
          ),
        ],
      ],
    );
  }
}
