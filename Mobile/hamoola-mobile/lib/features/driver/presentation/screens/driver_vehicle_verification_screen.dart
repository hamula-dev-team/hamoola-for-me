import 'package:flutter/services.dart';
import 'package:flutter_application/core/network/api_exceptions.dart';
import 'package:flutter_application/core/theme/app_colors.dart';
import 'package:flutter_application/core/theme/app_typography.dart';
import 'package:flutter_application/core/utils/error_localizer.dart';
import 'package:flutter_application/core/utils/safe_media_picker.dart';
import 'package:flutter_application/core/widgets/centered_error_overlay.dart';
import 'package:flutter_application/features/auth/data/models/profile_dtos.dart';
import 'package:flutter_application/features/driver/data/models/driver_verification_enums.dart';
import 'package:flutter_application/features/driver/data/models/vehicle_draft_dtos.dart';
import 'package:flutter_application/features/driver/data/repositories/driver_vehicle_repository.dart';
import 'package:flutter_application/features/driver/presentation/widgets/document_upload_card.dart';
import 'package:flutter_application/features/driver/presentation/widgets/draft_status_banner.dart';
import 'package:flutter_application/features/driver/presentation/widgets/protected_document_preview_sheet.dart';
import 'package:image_picker/image_picker.dart';
import 'package:material_ui/material_ui.dart';

class PickedVehicleFile {
  final String fileName;
  final Uint8List bytes;
  final String contentType;

  const PickedVehicleFile({
    required this.fileName,
    required this.bytes,
    required this.contentType,
  });
}

typedef VehicleFilePicker = Future<PickedVehicleFile?> Function({
  required bool allowPdf,
});

/// Vehicle Draft Editor & Verification Screen backed strictly by [DriverVehicleRepository].
/// Supports [DraftSubjectType.vehicleIntegrated], [DraftSubjectType.vehicleTractor],
/// and [DraftSubjectType.vehicleTrailer], all 7 required documents (including in-memory
/// PDF preview via `pdfx`), `ActionRequired`, `Frozen` (preview-only, NO resume),
/// and `Approved` (`409 DRAFT_APPROVED`).
class DriverVehicleVerificationScreen extends StatefulWidget {
  final String? draftId;
  final VehicleDraftViewDto? initialDraft;
  final DriverVehicleRepository? repository;
  final VehicleFilePicker? filePicker;
  final VoidCallback? onBack;
  final VoidCallback? onSubmitted;

  const DriverVehicleVerificationScreen({
    super.key,
    this.draftId,
    this.initialDraft,
    this.repository,
    this.filePicker,
    this.onBack,
    this.onSubmitted,
  });

  @override
  State<DriverVehicleVerificationScreen> createState() =>
      _DriverVehicleVerificationScreenState();
}

class _DriverVehicleVerificationScreenState
    extends State<DriverVehicleVerificationScreen> {
  static const int _maxFileSizeBytes = 15 * 1024 * 1024;
  static const List<String> _imageExtensions = ['jpg', 'jpeg', 'png'];
  static const List<String> _pdfCapableExtensions = ['jpg', 'jpeg', 'png', 'pdf'];

  final _formKey = GlobalKey<FormState>();
  final _makeController = TextEditingController();
  final _modelController = TextEditingController();
  final _yearController = TextEditingController();
  final _colorController = TextEditingController();
  final _plateController = TextEditingController();
  final _chassisController = TextEditingController();
  final _maxPayloadController = TextEditingController();
  final _volumeController = TextEditingController();
  final _regNumberController = TextEditingController();
  final _regAuthorityController = TextEditingController();
  final _regIssueDateController = TextEditingController();
  final _regExpiryDateController = TextEditingController();

  VehicleType? _vehicleType;
  TrailerType? _trailerType;
  VehicleBodyType? _bodyType;
  PayloadUnit? _payloadUnit;
  OwnershipProofType? _ownershipProofType;

  VehicleDraftViewDto? _draft;
  bool _isLoading = true;
  bool _isSaving = false;
  bool _isSubmitting = false;
  final Set<String> _busyDocTypes = <String>{};
  final Map<String, String?> _docErrors = <String, String?>{};
  String? _loadError;
  String? _validationError;
  String? _infoMessage;

  DriverVehicleRepository get _repo =>
      widget.repository ?? DriverVehicleRepository.instance;

  bool get _isTrailer =>
      _draft?.draftSubjectType == DraftSubjectType.vehicleTrailer;
  bool get _isFrozen => _draft?.isFrozen == true;
  bool get _isSubmittedOrUnderReview => _draft?.isSubmitted == true;
  bool get _isApproved => _draft?.isApproved == true;
  bool get _isReadOnly =>
      _isFrozen || _isSubmittedOrUnderReview || _isApproved;

  @override
  void initState() {
    super.initState();
    if (widget.initialDraft != null) {
      _applyDraft(widget.initialDraft!);
    } else {
      _loadDraft();
    }
  }

  @override
  void dispose() {
    _makeController.dispose();
    _modelController.dispose();
    _yearController.dispose();
    _colorController.dispose();
    _plateController.dispose();
    _chassisController.dispose();
    _maxPayloadController.dispose();
    _volumeController.dispose();
    _regNumberController.dispose();
    _regAuthorityController.dispose();
    _regIssueDateController.dispose();
    _regExpiryDateController.dispose();
    super.dispose();
  }

  Future<void> _loadDraft() async {
    setState(() {
      _isLoading = true;
      _loadError = null;
    });
    try {
      final drafts = await _repo.getDrafts();
      if (!mounted) return;
      final targetId = widget.draftId ?? _draft?.draftId;
      VehicleDraftViewDto? match;
      if (targetId != null && targetId.isNotEmpty) {
        for (final d in drafts) {
          if (d.draftId == targetId) {
            match = d;
            break;
          }
        }
      } else if (drafts.isNotEmpty) {
        match = drafts.first;
      }

      if (match == null) {
        setState(() {
          _isLoading = false;
          _loadError = 'لم يتم العثور على بيانات المركبة المطلوبة.';
        });
        return;
      }
      _applyDraft(match);
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _isLoading = false;
        _loadError = e is ApiException
            ? e.message
            : 'تعذر تحميل بيانات المركبة. تحقق من الاتصال وأعد المحاولة.';
      });
    }
  }

  void _applyDraft(VehicleDraftViewDto draft) {
    final p = draft.payload;
    _vehicleType = p?.vehicleType;
    _trailerType = p?.trailerType;
    _bodyType = p?.bodyType;
    _payloadUnit = p?.payloadUnit ?? PayloadUnit.ton;
    _ownershipProofType = p?.ownershipProofType;

    _makeController.text = p?.make ?? '';
    _modelController.text = p?.model ?? '';
    _yearController.text =
        p?.manufactureYear != null ? p!.manufactureYear.toString() : '';
    _colorController.text = p?.color ?? '';
    _plateController.text = p?.plateNumber ?? '';
    _chassisController.text = p?.chassisNumber ?? '';
    _maxPayloadController.text =
        p?.maxPayload != null ? p!.maxPayload.toString() : '';
    _volumeController.text = p?.volumeCapacityCubicMeters != null
        ? p!.volumeCapacityCubicMeters.toString()
        : '';
    _regNumberController.text = p?.registrationCardNumber ?? '';
    _regAuthorityController.text = p?.registrationIssuingAuthority ?? '';
    _regIssueDateController.text = p?.registrationIssueDate ?? '';
    _regExpiryDateController.text = p?.registrationExpiryDate ?? '';

    setState(() {
      _draft = draft;
      _isLoading = false;
      _loadError = null;
    });
  }

  VehicleDocumentDto? _findVehicleDoc(String docType) {
    final docs = _draft?.documents ?? const [];
    for (final d in docs) {
      if (d.documentType.toLowerCase() == docType.toLowerCase()) {
        return d;
      }
    }
    return null;
  }

  ProfileDocumentDto _toProfileDoc(VehicleDocumentDto d) => ProfileDocumentDto(
        id: d.documentId,
        type: d.documentType,
        fileName: d.fileName,
        contentType: d.mimeType,
        length: d.fileSizeBytes,
        uploadedAtUtc: d.updatedAtUtc,
        documentStatus: d.documentStatus,
        rejectionReason: d.rejectionReason,
      );

  Future<void> _pickDate(TextEditingController controller) async {
    if (_isReadOnly) return;
    final initial = DateTime.tryParse(controller.text.trim()) ?? DateTime.now();
    final picked = await showDatePicker(
      context: context,
      initialDate: initial,
      firstDate: DateTime(1990),
      lastDate: DateTime(2055),
    );
    if (picked == null || !mounted) return;
    setState(() {
      controller.text =
          '${picked.year.toString().padLeft(4, '0')}-'
          '${picked.month.toString().padLeft(2, '0')}-'
          '${picked.day.toString().padLeft(2, '0')}';
    });
  }

  VehicleDraftPayloadDto _buildPayload() => VehicleDraftPayloadDto(
        vehicleType: _isTrailer ? null : _vehicleType,
        make: _isTrailer ? null : _nullIfEmpty(_makeController.text),
        model: _isTrailer ? null : _nullIfEmpty(_modelController.text),
        manufactureYear: int.tryParse(_yearController.text.trim()),
        plateNumber: _nullIfEmpty(_plateController.text),
        chassisNumber: _nullIfEmpty(_chassisController.text),
        color: _isTrailer ? null : _nullIfEmpty(_colorController.text),
        trailerType: _isTrailer ? _trailerType : null,
        bodyType: _bodyType,
        maxPayload: double.tryParse(_maxPayloadController.text.trim()),
        payloadUnit: _payloadUnit,
        volumeCapacityCubicMeters:
            double.tryParse(_volumeController.text.trim()),
        registrationCardNumber: _nullIfEmpty(_regNumberController.text),
        registrationIssuingAuthority:
            _nullIfEmpty(_regAuthorityController.text),
        registrationIssueDate: _nullIfEmpty(_regIssueDateController.text),
        registrationExpiryDate: _nullIfEmpty(_regExpiryDateController.text),
        ownershipProofType: _ownershipProofType,
      );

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
        draftId: draft.draftId,
        request: UpdateVehicleDraftRequestDto(
          expectedEditVersion: draft.editVersion,
          payload: _buildPayload(),
        ),
      );
      if (!mounted) return false;
      _applyDraft(updated);
      setState(() {
        _isSaving = false;
        if (showMessage) {
          _infoMessage = 'تم حفظ بيانات المركبة بنجاح.';
        }
      });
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
        _validationError = 'تعذر حفظ بيانات المركبة. تحقق من الاتصال وأعد المحاولة.';
      });
      return false;
    }
  }

  Future<void> _uploadOrReplaceDocument(String docType) async {
    final draft = _draft;
    if (draft == null || _isReadOnly) return;

    final allowPdf = VehicleDocumentTypes.supportsPdf(docType);
    final picked = await _pickFile(allowPdf: allowPdf);
    if (picked == null || !mounted) return;

    final validationMsg =
        _validateFile(picked.fileName, picked.bytes, allowPdf: allowPdf);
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
      final existing = _findVehicleDoc(docType);
      final result = await _repo.uploadOrReplaceDocument(
        draftId: draft.draftId,
        documentType: docType,
        fileBytes: picked.bytes,
        fileName: picked.fileName,
        contentType: picked.contentType,
        expectedEditVersion: draft.editVersion,
        existingDocumentId: existing?.documentId,
      );
      if (!mounted) return;
      if (result.latestDraft != null) {
        _applyDraft(result.latestDraft!);
      } else {
        await _loadDraft();
      }
      if (!mounted) return;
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
        _docErrors[docType] = 'تعذر رفع الوثيقة. أعد المحاولة.';
      });
    }
  }

  Future<void> _deleteDocument(
    String docType,
    VehicleDocumentDto doc,
  ) async {
    final draft = _draft;
    if (draft == null || _isReadOnly) return;

    setState(() {
      _busyDocTypes.add(docType);
      _docErrors[docType] = null;
    });
    try {
      final refreshed = await _repo.deleteDocument(
        draftId: draft.draftId,
        documentId: doc.documentId,
        expectedEditVersion: draft.editVersion,
      );
      if (!mounted) return;
      if (refreshed != null) {
        _applyDraft(refreshed);
      } else {
        await _loadDraft();
      }
      if (!mounted) return;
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

  Future<void> _previewDocument(String title, VehicleDocumentDto doc) async {
    final draft = _draft;
    if (draft == null) return;
    await ProtectedDocumentPreviewSheet.show(
      context,
      title: title,
      fileName: doc.fileName,
      mimeType: doc.mimeType,
      fetchBytes: () async {
        final response = await _repo.streamDocument(
          draft.draftId,
          doc.documentId,
        );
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

  Future<PickedVehicleFile?> _pickFile({required bool allowPdf}) async {
    if (widget.filePicker != null) {
      return widget.filePicker!(allowPdf: allowPdf);
    }

    if (!allowPdf) {
      return _pickImageOnly();
    }

    final choice = await showModalBottomSheet<String>(
      context: context,
      builder: (ctx) => Directionality(
        textDirection: TextDirection.rtl,
        child: SafeArea(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              ListTile(
                leading: const Icon(Icons.picture_as_pdf_outlined),
                title: const Text('اختيار ملف PDF أو صورة'),
                onTap: () => Navigator.of(ctx).pop('file'),
              ),
              ListTile(
                leading: const Icon(Icons.photo_library_outlined),
                title: const Text('اختيار صورة من المعرض'),
                onTap: () => Navigator.of(ctx).pop('gallery'),
              ),
              ListTile(
                leading: const Icon(Icons.camera_alt_outlined),
                title: const Text('التقاط بالكاميرا'),
                onTap: () => Navigator.of(ctx).pop('camera'),
              ),
            ],
          ),
        ),
      ),
    );
    if (choice == null) return null;

    if (choice == 'file') {
      try {
        final picked = await SafeMediaPicker.pickFile(
          allowedExtensions: _pdfCapableExtensions,
          maxBytes: _maxFileSizeBytes,
        );
        if (picked == null) return null;
        return PickedVehicleFile(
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

    return _pickImageOnly(
      initialSource:
          choice == 'camera' ? ImageSource.camera : ImageSource.gallery,
    );
  }

  Future<PickedVehicleFile?> _pickImageOnly({
    ImageSource? initialSource,
  }) async {
    ImageSource? source = initialSource;
    source ??= await showModalBottomSheet<ImageSource>(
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
      final picked = await SafeMediaPicker.pickImage(
        source,
        maxBytes: _maxFileSizeBytes,
      );
      if (picked == null) return null;
      return PickedVehicleFile(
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

  String? _validateFile(
    String fileName,
    Uint8List bytes, {
    required bool allowPdf,
  }) {
    final ext =
        fileName.contains('.') ? fileName.split('.').last.toLowerCase() : '';
    final allowed = allowPdf ? _pdfCapableExtensions : _imageExtensions;
    if (!allowed.contains(ext)) {
      return allowPdf
          ? 'يُسمح بملفات JPG أو JPEG أو PNG أو PDF فقط لهذه الوثيقة.'
          : 'يُسمح بصور JPG أو JPEG أو PNG فقط لهذه الوثيقة.';
    }
    if (bytes.isEmpty) {
      return 'الملف المختار فارغ.';
    }
    if (bytes.lengthInBytes > _maxFileSizeBytes) {
      return 'حجم الملف يتجاوز الحد المسموح (15 ميجابايت).';
    }
    return null;
  }

  Future<void> _submitVehicle() async {
    final draft = _draft;
    if (draft == null || _isReadOnly) return;

    final formValid = _formKey.currentState?.validate() ?? false;
    if (!formValid ||
        (_isTrailer ? _trailerType == null : _vehicleType == null) ||
        _bodyType == null ||
        _payloadUnit == null ||
        _ownershipProofType == null) {
      setState(() => _highlightMissing = true);
      CenteredErrorOverlay.showMissingFields(context);
      return;
    }

    final saved = await _saveDraft();
    if (!saved || !mounted) return;

    setState(() {
      _isSubmitting = true;
      _validationError = null;
    });

    try {
      final readiness = await _repo.getReadiness(draft.draftId);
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
      await _repo.submitDraft(
        draftId: _draft!.draftId,
        expectedEditVersion: _draft!.editVersion,
      );
      if (!mounted) return;

      setState(() {
        _isSubmitting = false;
        _infoMessage = 'تم إرسال بيانات المركبة للمراجعة الإدارية بنجاح.';
      });
      widget.onSubmitted?.call();
      await _loadDraft();
    } on ApiException catch (e) {
      if (!mounted) return;
      _handleDraftApiError(e);
      setState(() => _isSubmitting = false);
      CenteredErrorOverlay.show(context, e.message, code: e.code);
    } catch (_) {
      if (!mounted) return;
      setState(() => _isSubmitting = false);
      CenteredErrorOverlay.show(context, 'تعذر إرسال بيانات المركبة. أعد المحاولة.');
    }
  }

  Future<bool?> _showConfirmSubmitDialog() {
    return showDialog<bool>(
      context: context,
      builder: (ctx) => Directionality(
        textDirection: TextDirection.rtl,
        child: AlertDialog(
          title: Text(
            'تأكيد إرسال المركبة للمراجعة',
            style: AppTypography.cairo(
              fontSize: 16,
              fontWeight: FontWeight.w800,
              color: AppColors.navyDark,
            ),
          ),
          content: Text(
            'سيتم إرسال بيانات المركبة والوثائق الـ 7 للمراجعة الإدارية، ولن تتمكن من تعديلها أثناء المراجعة.',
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

  bool _highlightMissing = false;

  String _formatReadinessErrors(VehicleReadinessDto readiness) {
    if (readiness.validationErrors.isNotEmpty) {
      return ErrorLocalizer.localize(readiness.validationErrors.first);
    }
    if (readiness.rejectedDocumentsToReplace.isNotEmpty) {
      final labels = readiness.rejectedDocumentsToReplace
          .map(ErrorLocalizer.labelFor)
          .join('، ');
      return 'يجب استبدال الوثائق المرفوضة: $labels';
    }
    if (readiness.missingFields.isNotEmpty ||
        readiness.missingDocuments.isNotEmpty) {
      return ErrorLocalizer.missingRequiredFieldsMessage;
    }
    return 'بيانات المركبة غير جاهزة للإرسال بعد.';
  }

  void _handleDraftApiError(ApiException e) {
    if (e.code == 'DRAFT_APPROVED') {
      _draft = VehicleDraftViewDto(
        draftId: _draft!.draftId,
        ownerUserProfileId: _draft!.ownerUserProfileId,
        draftSubjectType: _draft!.draftSubjectType,
        targetVehicleId: _draft!.targetVehicleId,
        targetCombinationId: _draft!.targetCombinationId,
        draftStatus: 'Approved',
        payload: _draft!.payload,
        editVersion: _draft!.editVersion,
        documents: _draft!.documents,
        rejectionReasonSummary: _draft!.rejectionReasonSummary,
      );
    } else if (e.code == 'DRAFT_FROZEN') {
      _draft = VehicleDraftViewDto(
        draftId: _draft!.draftId,
        ownerUserProfileId: _draft!.ownerUserProfileId,
        draftSubjectType: _draft!.draftSubjectType,
        targetVehicleId: _draft!.targetVehicleId,
        targetCombinationId: _draft!.targetCombinationId,
        draftStatus: 'Frozen',
        payload: _draft!.payload,
        editVersion: _draft!.editVersion,
        documents: _draft!.documents,
        rejectionReasonSummary: _draft!.rejectionReasonSummary,
      );
    }
    _validationError = e.message;
  }

  String? _nullIfEmpty(String value) {
    final t = value.trim();
    return t.isEmpty ? null : t;
  }

  @override
  Widget build(BuildContext context) {
    final title = _draft == null
        ? 'بيانات المركبة'
        : 'توثيق ${_draft!.draftSubjectType.arabicLabel}';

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
            title,
            style: AppTypography.cairo(
              fontSize: 17,
              fontWeight: FontWeight.w800,
              color: AppColors.navyDark,
            ),
          ),
          actions: [
            if (!_isLoading && _draft != null)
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
              Text(_loadError!, textAlign: TextAlign.center),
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
                color: AppColors.errorBg,
                borderRadius: BorderRadius.circular(12),
                border: Border.all(color: AppColors.errorBorder),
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
                color: AppColors.successBg,
                borderRadius: BorderRadius.circular(12),
                border: Border.all(color: AppColors.successBorder),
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
          _buildSpecsCard(),
          const SizedBox(height: 12),
          _buildRegistrationCard(),
          const SizedBox(height: 16),
          Text(
            'وثائق المركبة الإلزامية (7 وثائق)',
            style: AppTypography.cairo(
              fontSize: 15,
              fontWeight: FontWeight.w800,
              color: AppColors.navyDark,
            ),
          ),
          const SizedBox(height: 8),
          for (final docType in VehicleDocumentTypes.all) _buildDocCard(docType),
          const SizedBox(height: 16),
          _buildBottomActions(),
          const SizedBox(height: 24),
        ],
      ),
    );
  }

  Widget _buildDocCard(String docType) {
    final doc = _findVehicleDoc(docType);
    final allowPdf = VehicleDocumentTypes.supportsPdf(docType);
    final title = VehicleDocumentTypes.arabicTitle(docType);
    return DocumentUploadCard(
      title: title,
      allowedFormatsHint: allowPdf
          ? 'صور JPG/JPEG/PNG أو ملف PDF (حتى 15 ميجابايت)'
          : 'صور JPG أو JPEG أو PNG فقط (حتى 15 ميجابايت)',
      document: doc == null ? null : _toProfileDoc(doc),
      isReadOnly: _isReadOnly,
      hasError: _highlightMissing && doc == null,
      isBusy: _busyDocTypes.contains(docType),
      localError: _docErrors[docType],
      onUploadOrReplace: () => _uploadOrReplaceDocument(docType),
      onDelete: doc == null ? null : () => _deleteDocument(docType, doc),
      onPreview: doc == null ? null : () => _previewDocument(title, doc),
    );
  }

  Widget _buildSpecsCard() {
    return _SectionCard(
      title: _isTrailer ? 'مواصفات المقطورة' : 'مواصفات المركبة',
      children: [
        if (_isTrailer)
          DropdownButtonFormField<TrailerType>(
            initialValue: _trailerType,
            decoration: const InputDecoration(
              labelText: 'نوع المقطورة *',
              border: OutlineInputBorder(),
            ),
            items: TrailerType.values
                .map((t) => DropdownMenuItem(value: t, child: Text(t.arabicLabel)))
                .toList(),
            onChanged:
                _isReadOnly ? null : (v) => setState(() => _trailerType = v),
            validator: (v) => v == null ? 'نوع المقطورة مطلوب' : null,
          )
        else ...[
          DropdownButtonFormField<VehicleType>(
            initialValue: _vehicleType,
            decoration: const InputDecoration(
              labelText: 'نوع المركبة *',
              border: OutlineInputBorder(),
            ),
            items: VehicleType.values
                .map((t) => DropdownMenuItem(value: t, child: Text(t.arabicLabel)))
                .toList(),
            onChanged:
                _isReadOnly ? null : (v) => setState(() => _vehicleType = v),
            validator: (v) => v == null ? 'نوع المركبة مطلوب' : null,
          ),
          const SizedBox(height: 10),
          Row(
            children: [
              Expanded(
                child: TextFormField(
                  controller: _makeController,
                  enabled: !_isReadOnly,
                  decoration: const InputDecoration(
                    labelText: 'الشركة الصانعة *',
                    border: OutlineInputBorder(),
                  ),
                  validator: (v) =>
                      (v == null || v.trim().isEmpty) ? 'مطلوب' : null,
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: TextFormField(
                  controller: _modelController,
                  enabled: !_isReadOnly,
                  decoration: const InputDecoration(
                    labelText: 'الموديل *',
                    border: OutlineInputBorder(),
                  ),
                  validator: (v) =>
                      (v == null || v.trim().isEmpty) ? 'مطلوب' : null,
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),
          TextFormField(
            controller: _colorController,
            enabled: !_isReadOnly,
            decoration: const InputDecoration(
              labelText: 'اللون *',
              border: OutlineInputBorder(),
            ),
            validator: (v) => (v == null || v.trim().isEmpty) ? 'مطلوب' : null,
          ),
        ],
        const SizedBox(height: 10),
        Row(
          children: [
            Expanded(
              child: TextFormField(
                controller: _yearController,
                enabled: !_isReadOnly,
                keyboardType: TextInputType.number,
                decoration: const InputDecoration(
                  labelText: 'سنة الصنع *',
                  border: OutlineInputBorder(),
                ),
                validator: (v) =>
                    int.tryParse((v ?? '').trim()) == null ? 'سنة غير صالحة' : null,
              ),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: TextFormField(
                controller: _plateController,
                enabled: !_isReadOnly,
                decoration: const InputDecoration(
                  labelText: 'رقم اللوحة *',
                  border: OutlineInputBorder(),
                ),
                validator: (v) =>
                    (v == null || v.trim().isEmpty) ? 'مطلوب' : null,
              ),
            ),
          ],
        ),
        const SizedBox(height: 10),
        TextFormField(
          controller: _chassisController,
          enabled: !_isReadOnly,
          decoration: const InputDecoration(
            labelText: 'رقم الهيكل (الشاصيه) *',
            border: OutlineInputBorder(),
          ),
          validator: (v) => (v == null || v.trim().isEmpty) ? 'مطلوب' : null,
        ),
        const SizedBox(height: 10),
        DropdownButtonFormField<VehicleBodyType>(
          initialValue: _bodyType,
          decoration: const InputDecoration(
            labelText: 'نوع الصندوق / الهيكل *',
            border: OutlineInputBorder(),
          ),
          items: VehicleBodyType.values
              .map((t) => DropdownMenuItem(value: t, child: Text(t.arabicLabel)))
              .toList(),
          onChanged: _isReadOnly ? null : (v) => setState(() => _bodyType = v),
          validator: (v) => v == null ? 'مطلوب' : null,
        ),
        const SizedBox(height: 10),
        Row(
          children: [
            Expanded(
              child: TextFormField(
                controller: _maxPayloadController,
                enabled: !_isReadOnly,
                keyboardType:
                    const TextInputType.numberWithOptions(decimal: true),
                decoration: const InputDecoration(
                  labelText: 'الحمولة القصوى *',
                  border: OutlineInputBorder(),
                ),
                validator: (v) =>
                    double.tryParse((v ?? '').trim()) == null ? 'رقم غير صالح' : null,
              ),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: DropdownButtonFormField<PayloadUnit>(
                initialValue: _payloadUnit,
                decoration: const InputDecoration(
                  labelText: 'وحدة الحمولة *',
                  border: OutlineInputBorder(),
                ),
                items: PayloadUnit.values
                    .map((u) =>
                        DropdownMenuItem(value: u, child: Text(u.arabicLabel)))
                    .toList(),
                onChanged:
                    _isReadOnly ? null : (v) => setState(() => _payloadUnit = v),
              ),
            ),
          ],
        ),
        const SizedBox(height: 10),
        TextFormField(
          controller: _volumeController,
          enabled: !_isReadOnly,
          keyboardType: const TextInputType.numberWithOptions(decimal: true),
          decoration: const InputDecoration(
            labelText: 'السعة الحجمية (م³) *',
            border: OutlineInputBorder(),
          ),
          validator: (v) =>
              double.tryParse((v ?? '').trim()) == null ? 'رقم غير صالح' : null,
        ),
      ],
    );
  }

  Widget _buildRegistrationCard() {
    return _SectionCard(
      title: 'بيانات التسجيل والملكية',
      children: [
        TextFormField(
          controller: _regNumberController,
          enabled: !_isReadOnly,
          decoration: const InputDecoration(
            labelText: 'رقم بطاقة التسجيل *',
            border: OutlineInputBorder(),
          ),
          validator: (v) => (v == null || v.trim().isEmpty) ? 'مطلوب' : null,
        ),
        const SizedBox(height: 10),
        TextFormField(
          controller: _regAuthorityController,
          enabled: !_isReadOnly,
          decoration: const InputDecoration(
            labelText: 'جهة إصدار التسجيل *',
            border: OutlineInputBorder(),
          ),
          validator: (v) => (v == null || v.trim().isEmpty) ? 'مطلوب' : null,
        ),
        const SizedBox(height: 10),
        Row(
          children: [
            Expanded(
              child: TextFormField(
                controller: _regIssueDateController,
                readOnly: true,
                enabled: !_isReadOnly,
                onTap: () => _pickDate(_regIssueDateController),
                decoration: const InputDecoration(
                  labelText: 'تاريخ إصدار التسجيل *',
                  suffixIcon: Icon(Icons.calendar_today_outlined, size: 18),
                  border: OutlineInputBorder(),
                ),
                validator: (v) =>
                    (v == null || v.trim().isEmpty) ? 'مطلوب' : null,
              ),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: TextFormField(
                controller: _regExpiryDateController,
                readOnly: true,
                enabled: !_isReadOnly,
                onTap: () => _pickDate(_regExpiryDateController),
                decoration: const InputDecoration(
                  labelText: 'تاريخ انتهاء التسجيل (اختياري)',
                  suffixIcon: Icon(Icons.event_outlined, size: 18),
                  border: OutlineInputBorder(),
                ),
              ),
            ),
          ],
        ),
        const SizedBox(height: 10),
        DropdownButtonFormField<OwnershipProofType>(
          initialValue: _ownershipProofType,
          decoration: const InputDecoration(
            labelText: 'نوع إثبات الملكية *',
            border: OutlineInputBorder(),
          ),
          items: OwnershipProofType.values
              .map((t) => DropdownMenuItem(value: t, child: Text(t.arabicLabel)))
              .toList(),
          onChanged: _isReadOnly
              ? null
              : (v) => setState(() => _ownershipProofType = v),
          validator: (v) => v == null ? 'مطلوب' : null,
        ),
      ],
    );
  }

  Widget _buildBottomActions() {
    if (_isReadOnly) {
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
            onPressed: (_isSubmitting || _isSaving) ? null : _submitVehicle,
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
                    'إرسال المركبة للمراجعة',
                    style: AppTypography.cairo(
                      fontSize: 15,
                      fontWeight: FontWeight.w800,
                      color: AppColors.navyDark,
                    ),
                  ),
          ),
        ),
      ],
    );
  }
}

class _SectionCard extends StatelessWidget {
  final String title;
  final List<Widget> children;

  const _SectionCard({
    required this.title,
    required this.children,
  });

  @override
  Widget build(BuildContext context) {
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
}
